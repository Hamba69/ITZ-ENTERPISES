-- Small, private invalidations for all persisted ITZ business operations.
-- Keep business records, comments, drafts and bearer tokens out of Realtime payloads.
create table public.itz_workspace_changes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  version bigint not null default 1 check(version>0),
  updated_at timestamptz not null default clock_timestamp()
);
alter table public.itz_workspace_changes enable row level security;
revoke all on public.itz_workspace_changes from public,anon,authenticated;
grant select on public.itz_workspace_changes to authenticated;
create policy shared_admin_change_read on public.itz_workspace_changes for select to authenticated
using(owner_id = (select public.itz_workspace_owner_id()));

create schema if not exists itz_sync_private;
revoke all on schema itz_sync_private from public,anon,authenticated;
create function itz_sync_private.record_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare before_row jsonb; after_row jsonb; old_owner uuid; new_owner uuid; owner uuid;
begin
  if tg_table_schema <> 'public' then raise exception 'Invalid change source'; end if;
  if tg_op <> 'INSERT' then before_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then after_row := to_jsonb(new); end if;
  if tg_table_name in ('itz_lab_submissions','itz_lab_revisions') then
    select owner_id into old_owner from public.itz_lab_designs where id=(before_row->>'lab_id')::uuid;
    select owner_id into new_owner from public.itz_lab_designs where id=(after_row->>'lab_id')::uuid;
  elsif tg_table_name in ('itz_workspaces','itz_client_links','itz_client_comments','itz_receipts','itz_galleries','itz_gallery_media','itz_lab_designs') then
    old_owner := (before_row->>'owner_id')::uuid; new_owner := (after_row->>'owner_id')::uuid;
  else raise exception 'Invalid change source'; end if;
  for owner in select distinct x from unnest(array[old_owner,new_owner]) x where x is not null loop
    -- Do not recreate a revision during an account's ON DELETE CASCADE.
    if exists(select 1 from auth.users where id=owner) then
      insert into public.itz_workspace_changes(owner_id) values(owner)
      on conflict(owner_id) do update set version=public.itz_workspace_changes.version+1,updated_at=clock_timestamp();
    end if;
  end loop;
  return null;
end $$;
revoke all on function itz_sync_private.record_change() from public,anon,authenticated;
do $$
declare table_name text;
begin
  foreach table_name in array array['itz_workspaces','itz_client_links','itz_client_comments','itz_receipts','itz_galleries','itz_gallery_media','itz_lab_designs','itz_lab_submissions','itz_lab_revisions'] loop
    execute format('create trigger shared_change after insert or update or delete on public.%I for each row execute function itz_sync_private.record_change()',table_name);
  end loop;
end $$;
insert into public.itz_workspace_changes(owner_id) select owner_id from public.itz_workspaces on conflict do nothing;
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='itz_workspace_changes') then
    alter publication supabase_realtime add table public.itz_workspace_changes;
  end if;
end $$;
notify pgrst,'reload schema';
