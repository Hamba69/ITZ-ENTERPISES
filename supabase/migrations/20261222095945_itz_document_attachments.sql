-- Private supporting documents. Uploaded evidence never changes invoice payments.
begin;
create table public.itz_document_attachments (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id), document_id text not null,
 recipient_snapshot jsonb not null, filename text not null check(length(filename) between 1 and 180),
 mime text not null check(mime in ('application/pdf','image/jpeg','image/png','image/webp')),
 bytes integer not null check(bytes between 1 and 3145728), path text not null unique,
 kind text not null check(kind in ('payment_proof','external_document')),
 visibility text not null check(visibility in ('internal','client')),
 uploaded_by text not null check(uploaded_by in ('admin','client')), uploaded_user uuid,
 ready boolean not null default false,
 status text not null default 'pending' check(status in ('pending','reviewed','rejected')),
 review_note text not null default '' check(length(review_note)<=500),
 reviewed_by uuid, reviewed_at timestamptz,
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '15 minutes'
);
create index itz_attachments_document on public.itz_document_attachments(owner_id,document_id,created_at);
alter table public.itz_document_attachments enable row level security;
revoke all on public.itz_document_attachments from public,anon,authenticated;
grant select on public.itz_document_attachments to authenticated;
create policy attachments_admin_read on public.itz_document_attachments for select to authenticated
 using(owner_id=(select public.itz_workspace_owner_id()));

-- The same predicate protects reservation completion, Storage and metadata access.
create function public.itz_attachment_access(p_path text,p_write boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.itz_document_attachments a where a.path=p_path
 and (not p_write or (not a.ready and a.expires_at>now()))
 and (p_write or a.ready)
 and (a.owner_id=public.itz_workspace_owner_id() or (
   a.visibility='client' and (not p_write or a.uploaded_by='client') and exists(
    select 1 from public.itz_client_links l where l.owner_id=a.owner_id and l.document_id=a.document_id
    and l.recipient_snapshot=a.recipient_snapshot
    and l.token_hash=(nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-link-hash')
    and l.revoked_at is null and (l.expires_at is null or l.expires_at>now())
    and public.itz_bound_document(l)->>'status'='issued'
   )
 )));
$$;
revoke all on function public.itz_attachment_access(text,boolean) from public,anon,authenticated;
grant execute on function public.itz_attachment_access(text,boolean) to anon,authenticated;

create function public.itz_reserve_attachment(p_document text,p_filename text,p_mime text,p_bytes integer,p_kind text,p_visibility text default 'internal')
returns jsonb language plpgsql security definer set search_path='' as $$
declare o uuid:=public.itz_workspace_owner_id(); d jsonb; l public.itz_client_links; a public.itz_document_attachments;
 uploader text:='admin'; ext text; begin
 if p_mime is null or p_mime not in ('application/pdf','image/jpeg','image/png','image/webp') or p_bytes is null or p_bytes not between 1 and 3145728
 or p_filename is null or length(p_filename) not between 1 and 180 or p_kind is null or p_kind not in ('payment_proof','external_document')
 or p_visibility is null or p_visibility not in ('internal','client') then raise exception 'Invalid attachment'; end if;
 if o is null then
  uploader:='client';
  select * into l from public.itz_client_links where token_hash=(nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-link-hash')
   and document_id=p_document and revoked_at is null and (expires_at is null or expires_at>now());
  if l.id is null then raise exception 'Document unavailable'; end if;
  o:=l.owner_id;
 end if;
 -- Same ordering as workspace/link mutations; also serialises capacity checks.
 perform 1 from public.itz_workspaces where owner_id=o for update;
 if uploader='client' then
  select * into l from public.itz_client_links where id=l.id and revoked_at is null and (expires_at is null or expires_at>now()) for update;
  d:=public.itz_bound_document(l);
  if d is null or d->>'status'<>'issued' then raise exception 'Document unavailable'; end if;
  p_visibility:='client';
 else
  select x into d from public.itz_workspaces w,lateral jsonb_array_elements(w.data->'documents') x where w.owner_id=o and x->>'id'=p_document;
  if d is null or d->>'status'='void' then raise exception 'Document unavailable'; end if;
 end if;
 if (select count(*) from public.itz_document_attachments where owner_id=o and document_id=p_document and created_at>now()-interval '1 hour')>=20
 or (select count(*) from public.itz_document_attachments where owner_id=o and document_id=p_document and (ready or expires_at>now()))>=100
 then raise exception 'Attachment capacity reached; try later'; end if;
 ext:=case p_mime when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' else 'webp' end;
 a.id:=gen_random_uuid();
 insert into public.itz_document_attachments(id,owner_id,document_id,recipient_snapshot,filename,mime,bytes,path,kind,visibility,uploaded_by,uploaded_user)
 values(a.id,o,p_document,d->'client',p_filename,p_mime,p_bytes,o::text||'/'||a.id::text||'.'||ext,p_kind,p_visibility,uploader,case when uploader='admin' then auth.uid() else null end)
 returning * into a;
 return jsonb_build_object('id',a.id,'path',a.path);
end $$;

create function public.itz_finish_attachment(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare a public.itz_document_attachments; meta jsonb; begin
 select * into a from public.itz_document_attachments where id=p_id for update;
 if a.id is null or not public.itz_attachment_access(a.path,true) then raise exception 'Attachment unavailable'; end if;
 select metadata into meta from storage.objects where bucket_id='itz-document-attachments' and name=a.path;
 if meta is null or (meta->>'size')::bigint is distinct from a.bytes::bigint or meta->>'mimetype' is distinct from a.mime
 then raise exception 'Upload verification failed'; end if;
 update public.itz_document_attachments set ready=true where id=p_id;
end $$;

create function public.itz_list_attachments(p_document text) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'filename',a.filename,'mime',a.mime,'bytes',a.bytes,'kind',a.kind,'visibility',a.visibility,'uploaded_by',a.uploaded_by,'status',a.status,'review_note',a.review_note,'created_at',a.created_at,'reviewed_at',a.reviewed_at) order by a.created_at desc),'[]')
 from public.itz_document_attachments a where a.document_id=p_document and public.itz_attachment_access(a.path,false);
$$;
create function public.itz_get_attachment(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('path',a.path,'filename',a.filename,'mime',a.mime) from public.itz_document_attachments a
 where a.id=p_id and public.itz_attachment_access(a.path,false);
$$;
create function public.itz_review_attachment(p_id uuid,p_status text,p_note text default '') returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_status is null or p_status not in ('pending','reviewed','rejected') or p_note is null or length(p_note)>500 then raise exception 'Invalid review'; end if;
 update public.itz_document_attachments set status=p_status,review_note=p_note,reviewed_by=auth.uid(),reviewed_at=now()
 where id=p_id and ready and owner_id=public.itz_workspace_owner_id();
 if not found then raise exception 'Attachment unavailable'; end if;
end $$;
revoke all on function public.itz_reserve_attachment(text,text,text,integer,text,text),public.itz_finish_attachment(uuid),public.itz_list_attachments(text),public.itz_get_attachment(uuid),public.itz_review_attachment(uuid,text,text) from public,anon,authenticated;
grant execute on function public.itz_reserve_attachment(text,text,text,integer,text,text),public.itz_finish_attachment(uuid),public.itz_list_attachments(text),public.itz_get_attachment(uuid) to anon,authenticated;
grant execute on function public.itz_review_attachment(uuid,text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('itz-document-attachments','itz-document-attachments',false,3145728,array['application/pdf','image/jpeg','image/png','image/webp']);
create policy itz_attachment_insert on storage.objects for insert to anon,authenticated
 with check(bucket_id='itz-document-attachments' and public.itz_attachment_access(name,true));
create policy itz_attachment_download on storage.objects for select to anon,authenticated
 using(bucket_id='itz-document-attachments' and public.itz_attachment_access(name,false));
-- No UPDATE, upsert, public bucket or service-role bypass is used.
notify pgrst,'reload schema';
commit;
