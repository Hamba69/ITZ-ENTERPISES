import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { demoWorkspace } from '../src/lib/business';
import { fileMime, attachmentName } from '../src/lib/attachments';

test('attachment signatures and names reject active uploads and path segments', () => {
  assert.equal(fileMime(Buffer.from('<html>malicious content</html>')), null);
  assert.equal(fileMime(Buffer.from('%PDF-1.7\ncontent')), 'application/pdf');
  assert.equal(fileMime(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])), 'image/png');
  assert.equal(attachmentName('../../receipt.html', 'application/pdf'), 'receipt.pdf');
  assert.equal(attachmentName('C:\\fakepath\\proof.jpg', 'image/jpeg'), 'proof.jpg');
});

test('private attachment storage isolates clients, reviews, finalisation, revocation and reassignment', async () => {
  const db = new PGlite();
  const owner = '00000000-0000-4000-8000-000000000001';
  const other = '00000000-0000-4000-8000-000000000002';
  const w = demoWorkspace();
  const a = w.documents[0],
    b = w.documents[1];
  const hashA = 'a'.repeat(64),
    hashB = 'b'.repeat(64);
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
   insert into auth.users values('${owner}'),('${other}');
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
   grant usage on schema auth to anon,authenticated; grant execute on function auth.uid(),auth.jwt() to anon,authenticated;
   create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb,unique(bucket_id,name));
   alter table storage.objects enable row level security;grant usage on schema storage to anon,authenticated;grant select,insert,update on storage.objects to anon,authenticated;`);
    for (const file of [
      '20261101160933_itz_business_workspace.sql',
      '20261103100000_itz_shared_link_workspaces.sql',
      '20261118031149_itz_client_links.sql',
      '20261118035044_itz_client_isolation.sql',
      '20261118071120_itz_shared_workspace_owner_isolation.sql',
      '20261118091714_itz_cloud_only.sql',
      '20261222095945_itz_document_attachments.sql',
    ]) {
      let sql = await readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8');
      if (file === '20261118031149_itz_client_links.sql') sql = sql.split('-- STORAGE SECTION:')[0];
      await db.exec(sql);
    }
    async function admin(id = owner) {
      await db.exec('reset role;set role authenticated;');
      await db.query(
        "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false),set_config('request.headers','{}',false)",
        [
          id,
          JSON.stringify({
            app_metadata: { itz_workspace_access: 'shared_admin', itz_workspace_owner_id: id },
          }),
        ],
      );
    }
    async function client(hash: string) {
      await db.exec('reset role;set role anon;');
      await db.query(
        "select set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claims','{}',false),set_config('request.headers',$1,false)",
        [JSON.stringify({ 'x-client-link-hash': hash })],
      );
    }
    async function reserve(doc: string, visibility = 'client') {
      return (
        await db.query<{ value: { id: string; path: string } }>(
          'select public.itz_reserve_attachment($1,$2,$3,20,$4,$5) value',
          [doc, 'receipt.pdf', 'application/pdf', 'payment_proof', visibility],
        )
      ).rows[0].value;
    }
    async function list(doc: string) {
      return (
        await db.query<{ value: { id: string }[] }>(
          'select public.itz_list_attachments($1) value',
          [doc],
        )
      ).rows[0].value;
    }
    async function access(path: string, write = false) {
      return (
        await db.query<{ value: boolean }>('select public.itz_attachment_access($1,$2) value', [
          path,
          write,
        ])
      ).rows[0].value;
    }
    async function put(path: string, size = 20) {
      await db.query(
        "insert into storage.objects(bucket_id,name,metadata) values('itz-document-attachments',$1,$2)",
        [path, JSON.stringify({ size, mimetype: 'application/pdf' })],
      );
    }
    await admin();
    await db.query('select public.itz_save_workspace($1,0)', [JSON.stringify(w)]);
    for (const [doc, hash] of [
      [a.id, hashA],
      [b.id, hashB],
    ])
      await db.query("select public.itz_manage_client_link($1,'create',$2,$3)", [
        doc,
        hash,
        hash[0].repeat(43),
      ]);
    const internal = await reserve(a.id, 'internal');
    await put(internal.path);
    await db.query('select public.itz_finish_attachment($1)', [internal.id]);
    await client(hashA);
    assert.equal((await list(a.id)).length, 0);
    assert.equal(await access(internal.path), false);
    await assert.rejects(() => reserve(b.id), /unavailable/);
    const proof = await reserve(a.id);
    assert.equal(await access(proof.path, true), true);
    assert.equal(await access(proof.path), false);
    await client(hashB);
    assert.equal(await access(proof.path, true), false);
    await assert.rejects(() => put(proof.path), /row-level security/);
    await assert.rejects(
      () => db.query('select public.itz_finish_attachment($1)', [proof.id]),
      /unavailable/,
    );
    await client(hashA);
    await put(proof.path);
    await db.query('select public.itz_finish_attachment($1)', [proof.id]);
    assert.equal((await list(a.id)).length, 1);
    assert.equal(await access(proof.path, true), false);
    await assert.rejects(() => put(proof.path), /row-level security|duplicate/);
    assert.equal(
      (
        await db.query(
          'update storage.objects set metadata=metadata where name=$1 returning name',
          [proof.path],
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      () => db.query("select public.itz_review_attachment($1,'reviewed','')", [proof.id]),
      /permission denied/,
    );
    await assert.rejects(
      () => db.query('select * from public.itz_document_attachments'),
      /permission denied/,
    );
    const wrong = await reserve(a.id);
    await put(wrong.path, 19);
    await assert.rejects(
      () => db.query('select public.itz_finish_attachment($1)', [wrong.id]),
      /verification/,
    );
    await admin(other);
    assert.equal((await list(a.id)).length, 0);
    await assert.rejects(
      () => db.query("select public.itz_review_attachment($1,'reviewed','')", [proof.id]),
      /unavailable/,
    );
    await admin();
    await db.query(
      "select public.itz_review_attachment($1,'reviewed','Checked against payment entry')",
      [proof.id],
    );
    assert.equal((await list(a.id)).length, 2);
    assert.deepEqual(
      (await db.query<{ data: unknown }>('select data from public.itz_workspaces')).rows[0].data,
      w,
    );
    await db.query("select public.itz_manage_client_link($1,'revoke')", [a.id]);
    await client(hashA);
    assert.equal(await access(proof.path), false);
    assert.equal((await list(a.id)).length, 0);
    await admin();
    await db.query("select public.itz_manage_client_link($1,'regenerate',$2,$3)", [
      a.id,
      'c'.repeat(64),
      'c'.repeat(43),
    ]);
    await client('c'.repeat(64));
    assert.equal((await list(a.id)).length, 1);
    await admin();
    const changed = structuredClone(w);
    changed.documents[0].client = { ...b.client };
    await db.query('select public.itz_save_workspace($1,1)', [JSON.stringify(changed)]);
    await client('c'.repeat(64));
    assert.equal(await access(proof.path), false);
    await admin();
    await db.query('select public.itz_save_workspace($1,2)', [JSON.stringify(w)]);
    await client('c'.repeat(64));
    assert.equal(await access(proof.path), false);
  } finally {
    await db.close();
  }
});
