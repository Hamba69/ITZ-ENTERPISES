-- Client Lab is separate from the financial workspace and its public document links.
-- All writes go through narrow RPCs. The token hash is also a bearer credential.
create schema if not exists itz_lab_private;
revoke all on schema itz_lab_private from public, anon, authenticated;

create function itz_lab_private.valid_spec(s jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text;
begin
  if jsonb_typeof(s) <> 'object' or not s ?& array['width','height','depth','panels','material','finish','glazing','pattern','grille','mesh']
    or s - array['width','height','depth','panels','material','finish','glazing','pattern','grille','mesh'] <> '{}'::jsonb then return false; end if;
  foreach k in array array['width','height','depth','panels'] loop
    if jsonb_typeof(s->k) <> 'number' or (s->>k)::numeric <> trunc((s->>k)::numeric) then return false; end if;
  end loop;
  return coalesce((s->>'width')::numeric between 200 and 12000 and (s->>'height')::numeric between 200 and 6000
    and (s->>'depth')::numeric between 20 and 500 and (s->>'panels')::numeric between 1 and 6
    and s->>'material' in ('steel','aluminium') and s->>'finish' in ('charcoal','white','bronze','silver')
    and s->>'glazing' in ('clear','frosted','tinted','none') and s->>'pattern' in ('plain','vertical','horizontal','grid')
    and jsonb_typeof(s->'grille') = 'boolean' and jsonb_typeof(s->'mesh') = 'boolean', false);
exception when others then return false;
end $$;

create function itz_lab_private.valid_design(d jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare r jsonb; k text;
begin
  r := d->'rules';
  if jsonb_typeof(d) <> 'object' or not d ?& array['title','brief','template','spec','rules']
    or d - array['title','brief','template','spec','rules'] <> '{}'::jsonb
    or octet_length(d::text) > 16000 or not itz_lab_private.valid_spec(d->'spec')
    or jsonb_typeof(d->'title') <> 'string' or length(btrim(d->>'title')) not between 1 and 120
    or jsonb_typeof(d->'brief') <> 'string' or length(d->>'brief') > 3000
    or jsonb_typeof(d->'template') <> 'string' or d->>'template' not in ('sliding-window','casement-window','hinged-door','double-gate','sliding-gate','screen')
    or jsonb_typeof(r) <> 'object' or not r ?& array['editable','minWidth','maxWidth','minHeight','maxHeight']
    or r - array['editable','minWidth','maxWidth','minHeight','maxHeight'] <> '{}'::jsonb
    or jsonb_typeof(r->'editable') <> 'array' then return false; end if;
  if jsonb_array_length(r->'editable') > 10 or exists(select 1 from jsonb_array_elements(r->'editable') e where jsonb_typeof(e) <> 'string'
    or e #>> '{}' not in ('width','height','depth','panels','material','finish','glazing','pattern','grille','mesh'))
    or (select count(distinct e) from jsonb_array_elements(r->'editable') e) <> jsonb_array_length(r->'editable') then return false; end if;
  foreach k in array array['minWidth','maxWidth','minHeight','maxHeight'] loop
    if jsonb_typeof(r->k) <> 'number' or (r->>k)::numeric <> trunc((r->>k)::numeric) then return false; end if;
  end loop;
  return coalesce((r->>'minWidth')::numeric >= 200 and (r->>'maxWidth')::numeric <= 12000
    and (r->>'minHeight')::numeric >= 200 and (r->>'maxHeight')::numeric <= 6000
    and (d->'spec'->>'width')::numeric between (r->>'minWidth')::numeric and (r->>'maxWidth')::numeric
    and (d->'spec'->>'height')::numeric between (r->>'minHeight')::numeric and (r->>'maxHeight')::numeric, false);
exception when others then return false;
end $$;

create table public.itz_lab_designs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  recipient_name text not null check(length(btrim(recipient_name)) between 1 and 120),
  draft jsonb not null check(itz_lab_private.valid_design(draft)),
  published jsonb check(published is null or itz_lab_private.valid_design(published)),
  internal_notes text not null default '' check(length(internal_notes) <= 3000),
  version integer not null default 1 check(version > 0),
  revision integer not null default 0 check(revision >= 0),
  raw_token text check(raw_token ~ '^[A-Za-z0-9_-]{43}$'),
  token_hash text unique check(token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz,
  revoked_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check((raw_token is null) = (token_hash is null))
);
create index itz_lab_designs_owner_updated on public.itz_lab_designs(owner_id,updated_at desc);
create table public.itz_lab_submissions (
  id uuid primary key default gen_random_uuid(),
  lab_id uuid not null references public.itz_lab_designs(id) on delete cascade,
  request_id uuid not null,
  revision integer not null check(revision > 0),
  baseline jsonb not null check(itz_lab_private.valid_design(baseline)),
  spec jsonb not null check(itz_lab_private.valid_spec(spec)),
  name text not null check(length(btrim(name)) between 1 and 80),
  option_name text not null check(length(btrim(option_name)) between 1 and 100),
  message text not null check(length(message) <= 3000),
  status text not null default 'new' check(status in ('new','reviewed','shortlisted')),
  review_note text not null default '' check(length(review_note) <= 3000),
  created_at timestamptz not null default now(),
  unique(lab_id,request_id)
);
create index itz_lab_submissions_lab_created on public.itz_lab_submissions(lab_id,created_at desc);
create table public.itz_lab_revisions (
  lab_id uuid not null references public.itz_lab_designs(id) on delete cascade,
  revision integer not null check(revision>0),
  design jsonb not null check(itz_lab_private.valid_design(design)),
  published_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key(lab_id,revision)
);
alter table public.itz_lab_designs enable row level security;
alter table public.itz_lab_submissions enable row level security;
alter table public.itz_lab_revisions enable row level security;
revoke all on public.itz_lab_designs, public.itz_lab_submissions, public.itz_lab_revisions from public,anon,authenticated;
grant select on public.itz_lab_designs, public.itz_lab_submissions, public.itz_lab_revisions to authenticated;
create policy lab_owner_read on public.itz_lab_designs for select to authenticated
  using(owner_id = (select public.itz_workspace_owner_id()));
create policy lab_submission_owner_read on public.itz_lab_submissions for select to authenticated
  using(exists(select 1 from public.itz_lab_designs l where l.id = lab_id and l.owner_id = (select public.itz_workspace_owner_id())));
create policy lab_revision_owner_read on public.itz_lab_revisions for select to authenticated
  using(exists(select 1 from public.itz_lab_designs l where l.id = lab_id and l.owner_id = (select public.itz_workspace_owner_id())));

-- Definer access is required for atomic, guarded writes to otherwise read-only tables.
create function public.itz_manage_lab(p_action text, p_id uuid default null, p_version integer default null, p_data jsonb default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare o uuid := public.itz_workspace_owner_id(); l public.itz_lab_designs; result uuid; expiry timestamptz;
begin
  if o is null then raise exception 'Not authorised' using errcode='42501'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 24000 then raise exception 'Invalid Lab request'; end if;
  if p_action = 'create' then
    perform 1 from auth.users where id = o for update;
    if (select count(*) from public.itz_lab_designs where owner_id=o and archived_at is null) >= 200 then raise exception 'Lab capacity reached'; end if;
    if not coalesce(itz_lab_private.valid_design(p_data->'design'),false)
      or jsonb_typeof(p_data->'recipient') is distinct from 'string' or length(btrim(p_data->>'recipient')) not between 1 and 120 then raise exception 'Invalid design or recipient'; end if;
    insert into public.itz_lab_designs(owner_id,recipient_name,draft) values(o,btrim(p_data->>'recipient'),p_data->'design') returning id into result;
    return result;
  end if;
  select * into l from public.itz_lab_designs where id=p_id and owner_id=o for update;
  if not found then raise exception 'Design unavailable' using errcode='P0002'; end if;
  if p_version is distinct from l.version then raise exception 'Lab conflict' using errcode='40001'; end if;
  if l.archived_at is not null and p_action <> 'review' then raise exception 'Design archived'; end if;
  if p_action='save' then
    if not coalesce(itz_lab_private.valid_design(p_data->'design'),false) or jsonb_typeof(p_data->'notes') is distinct from 'string'
      or length(p_data->>'notes') > 3000 then raise exception 'Invalid draft'; end if;
    update public.itz_lab_designs set draft=p_data->'design',internal_notes=p_data->>'notes' where id=l.id;
  elsif p_action='publish' then
    if l.revision>=1000 then raise exception 'Revision capacity reached'; end if;
    insert into public.itz_lab_revisions(lab_id,revision,design,published_by) values(l.id,l.revision+1,l.draft,auth.uid());
    update public.itz_lab_designs set published=draft,revision=revision+1 where id=l.id;
  elsif p_action='share' then
    if l.published is null then raise exception 'Publish a revision first'; end if;
    expiry := (p_data->>'expires')::timestamptz;
    if expiry is null or expiry <= now() or expiry > now()+interval '366 days'
      or not coalesce(p_data->>'token' ~ '^[A-Za-z0-9_-]{43}$',false)
      or not coalesce(p_data->>'hash' ~ '^[0-9a-f]{64}$',false) then raise exception 'Invalid link settings'; end if;
    update public.itz_lab_designs set raw_token=p_data->>'token',token_hash=p_data->>'hash',expires_at=expiry,revoked_at=null where id=l.id;
  elsif p_action='revoke' then
    update public.itz_lab_designs set revoked_at=now() where id=l.id;
  elsif p_action='archive' then
    update public.itz_lab_designs set archived_at=now(),revoked_at=now() where id=l.id;
  elsif p_action='review' then
    if p_data->>'status' not in ('new','reviewed','shortlisted') or jsonb_typeof(p_data->'note') is distinct from 'string' or length(p_data->>'note') > 3000 then raise exception 'Invalid review'; end if;
    update public.itz_lab_submissions set status=p_data->>'status',review_note=p_data->>'note' where id=(p_data->>'submission')::uuid and lab_id=l.id;
    if not found then raise exception 'Submission unavailable'; end if;
  else raise exception 'Unknown Lab action'; end if;
  update public.itz_lab_designs set version=version+1,updated_at=now() where id=l.id;
  return l.id;
end $$;
revoke all on function public.itz_manage_lab(text,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.itz_manage_lab(text,uuid,integer,jsonb) to authenticated;

-- These token-scoped wrappers never expose table rows, internal notes, tokens or client submissions.
create function public.itz_get_lab(p_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.itz_lab_designs;
begin
  if not coalesce(p_hash ~ '^[0-9a-f]{64}$',false) then return null; end if;
  select * into l from public.itz_lab_designs where token_hash=p_hash and published is not null
    and archived_at is null and revoked_at is null and expires_at > now();
  if not found then return null; end if;
  -- valid_design recursively rejects all fields outside this public data contract.
  return jsonb_build_object('id',l.id,'recipient_name',l.recipient_name,'revision',l.revision,
    'expires_at',l.expires_at,'updated_at',l.updated_at,'design',jsonb_build_object(
      'title',l.published->'title','brief',l.published->'brief','template',l.published->'template',
      'spec',l.published->'spec','rules',l.published->'rules'));
end $$;
revoke all on function public.itz_get_lab(text) from public,anon,authenticated;
grant execute on function public.itz_get_lab(text) to anon,authenticated;

create function public.itz_submit_lab(p_hash text,p_request uuid,p_revision integer,p_spec jsonb,p_name text,p_option text,p_message text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l public.itz_lab_designs; s public.itz_lab_submissions; k text;
begin
  select * into l from public.itz_lab_designs where token_hash=p_hash and published is not null
    and archived_at is null and revoked_at is null and expires_at > now() for update;
  if not found then raise exception 'Design unavailable' using errcode='P0002'; end if;
  -- A retry returns only its receipt, even if the baseline changed in the meantime.
  select * into s from public.itz_lab_submissions where lab_id=l.id and request_id=p_request;
  if found then return jsonb_build_object('id',s.id,'revision',s.revision,'created_at',s.created_at); end if;
  if p_revision is distinct from l.revision then raise exception 'Lab revision changed' using errcode='40001'; end if;
  if not coalesce(itz_lab_private.valid_spec(p_spec),false) or p_request is null
    or p_name is null or length(btrim(p_name)) not between 1 and 80 or p_option is null or length(btrim(p_option)) not between 1 and 100
    or p_message is null or length(p_message)>3000 then raise exception 'Invalid submission'; end if;
  if (p_spec->>'width')::integer not between (l.published->'rules'->>'minWidth')::integer and (l.published->'rules'->>'maxWidth')::integer
    or (p_spec->>'height')::integer not between (l.published->'rules'->>'minHeight')::integer and (l.published->'rules'->>'maxHeight')::integer then raise exception 'Dimensions outside workshop limits'; end if;
  foreach k in array array['width','height','depth','panels','material','finish','glazing','pattern','grille','mesh'] loop
    if not (l.published->'rules'->'editable' ? k) and p_spec->k is distinct from l.published->'spec'->k then raise exception 'Option fixed by workshop'; end if;
  end loop;
  if (select count(*) from public.itz_lab_submissions where lab_id=l.id) >= 500 then raise exception 'Submission capacity reached' using errcode='54000'; end if;
  if exists(select 1 from public.itz_lab_submissions where lab_id=l.id and created_at > clock_timestamp()-interval '15 seconds') then raise exception 'Please wait before sending another option' using errcode='54000'; end if;
  insert into public.itz_lab_submissions(lab_id,request_id,revision,baseline,spec,name,option_name,message)
    values(l.id,p_request,l.revision,l.published,p_spec,btrim(p_name),btrim(p_option),p_message) returning * into s;
  return jsonb_build_object('id',s.id,'revision',s.revision,'created_at',s.created_at);
end $$;
revoke all on function public.itz_submit_lab(text,uuid,integer,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.itz_submit_lab(text,uuid,integer,jsonb,text,text,text) to anon,authenticated;
revoke all on all functions in schema itz_lab_private from public,anon,authenticated;
notify pgrst,'reload schema';
