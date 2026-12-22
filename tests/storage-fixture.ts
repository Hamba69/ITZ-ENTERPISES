import type { PGlite } from '@electric-sql/pglite';
// Minimal SQL surface for migrations. Real Storage HTTP behaviour is tested separately.
export async function createStorageFixture(db: PGlite) {
  await db.exec(`create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb,unique(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated;
    grant select,insert,update on storage.objects to anon,authenticated;`);
}
