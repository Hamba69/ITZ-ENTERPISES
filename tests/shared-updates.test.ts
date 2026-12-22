import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createStorageFixture } from './storage-fixture';
import { demoWorkspace, emptyWorkspace } from '../src/lib/business';
import { newLabDesign } from '../src/lib/client-lab';
import { readAll } from '../src/lib/read-all';

test('paged reads retain records beyond the API row limit and fail without partial results', async () => {
  const records = Array.from({ length: 2505 }, (_, id) => ({ id }));
  let reads = 0;
  const all = await readAll(async (from, to) => {
    reads++;
    return { data: records.slice(from, to + 1), error: null };
  });
  assert.deepEqual(all.data, records);
  assert.equal(reads, 3);
  const failed = await readAll(async (from, to) =>
    from === 0
      ? { data: records.slice(from, to + 1), error: null }
      : { data: null, error: { message: 'unavailable' } },
  );
  assert.equal(failed.data, null);
  assert.equal(failed.error?.message, 'unavailable');
});

test('both admins share complete records and only private change revisions are publishable', async () => {
  const db = new PGlite();
  const owner = '00000000-0000-4000-8000-000000000001',
    colleague = '00000000-0000-4000-8000-000000000002',
    outsider = '00000000-0000-4000-8000-000000000003';
  const asAdmin = async (user = owner, business = owner) => {
    await db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${user}'`);
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({
        app_metadata: { itz_workspace_access: 'shared_admin', itz_workspace_owner_id: business },
      }),
    ]);
  };
  const revision = async () =>
    (await db.query<{ version: number }>('select version from public.itz_workspace_changes'))
      .rows[0]?.version;
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
      insert into auth.users values('${owner}'),('${colleague}'),('${outsider}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      grant usage on schema auth to anon,authenticated;grant execute on function auth.uid(),auth.jwt() to anon,authenticated;
      alter default privileges in schema public grant all on tables to anon,authenticated;`);
    await createStorageFixture(db);
    for (const file of (await readdir(new URL('../supabase/migrations/', import.meta.url)))
      .filter((f) => f.endsWith('.sql'))
      .sort())
      await db.exec(
        (await readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8')).split(
          '-- STORAGE SECTION:',
        )[0],
      );
    await asAdmin();
    const w = demoWorkspace();
    await db.query('select public.itz_save_workspace($1,0)', [JSON.stringify(w)]);
    const first = await revision();
    assert.ok(first > 0);
    const doc = w.documents[0];
    const link = (
      await db.query<{ id: string }>('select public.itz_manage_client_link($1,$2,$3,$4) id', [
        doc.id,
        'create',
        'a'.repeat(64),
        'a'.repeat(43),
      ])
    ).rows[0].id;
    await db.query('select public.itz_reply_client($1,$2)', [link, 'Shared workshop reply']);
    const design = newLabDesign();
    const lab = (
      await db.query<{ id: string }>('select public.itz_manage_lab($1,null,null,$2) id', [
        'create',
        JSON.stringify({ recipient: 'Shared client', design }),
      ])
    ).rows[0].id;
    await db.query('select public.itz_manage_lab($1,$2,$3,$4)', ['publish', lab, 1, '{}']);
    await db.query('select public.itz_manage_lab($1,$2,$3,$4)', [
      'share',
      lab,
      2,
      JSON.stringify({
        token: 'b'.repeat(43),
        hash: 'b'.repeat(64),
        expires: new Date(Date.now() + 86400000).toISOString(),
      }),
    ]);
    const beforeSubmit = await revision();
    await db.exec('reset role;set role anon;');
    for (const table of [
      'itz_workspaces',
      'itz_client_links',
      'itz_client_comments',
      'itz_lab_designs',
      'itz_lab_revisions',
      'itz_lab_submissions',
      'itz_workspace_changes',
    ])
      await assert.rejects(() => db.query(`select * from public.${table}`), /permission denied/);
    await db.query('select public.itz_submit_lab($1,$2,1,$3,$4,$5,$6)', [
      'b'.repeat(64),
      crypto.randomUUID(),
      JSON.stringify(design.spec),
      'Visitor',
      'Option',
      'Add a vent',
    ]);
    await asAdmin(colleague);
    assert.ok((await revision()) > beforeSubmit);
    assert.deepEqual(
      (await db.query<{ data: unknown }>('select data from public.itz_workspaces')).rows[0].data,
      w,
    );
    assert.equal((await db.query('select * from public.itz_client_links')).rows.length, 1);
    assert.equal((await db.query('select * from public.itz_client_comments')).rows.length, 1);
    assert.equal((await db.query('select * from public.itz_lab_designs')).rows.length, 1);
    assert.equal((await db.query('select * from public.itz_lab_revisions')).rows.length, 1);
    assert.equal((await db.query('select * from public.itz_lab_submissions')).rows.length, 1);
    assert.deepEqual(
      (
        await db.query<{ column_name: string }>(
          "select column_name from information_schema.columns where table_schema='public' and table_name='itz_workspace_changes' order by ordinal_position",
        )
      ).rows.map((r) => r.column_name),
      ['owner_id', 'version', 'updated_at'],
    );
    for (const sql of [
      'truncate public.itz_workspace_changes',
      'delete from public.itz_workspace_changes',
      'update public.itz_workspace_changes set version=1',
    ])
      await assert.rejects(() => db.exec(sql), /permission denied/);
    const beforeSave = await revision();
    w.clients.push({
      id: 'another-client',
      name: 'Shared addition',
      email: '',
      phone: '',
      address: '',
      tin: '',
    });
    await db.query('select public.itz_save_workspace($1,1)', [JSON.stringify(w)]);
    assert.ok((await revision()) > beforeSave);
    await asAdmin();
    assert.equal(
      (
        await db.query<{ data: typeof w }>('select data from public.itz_workspaces')
      ).rows[0].data.clients.at(-1)?.name,
      'Shared addition',
    );
    await asAdmin(outsider, outsider);
    for (const table of [
      'itz_workspaces',
      'itz_client_links',
      'itz_client_comments',
      'itz_lab_designs',
      'itz_lab_revisions',
      'itz_lab_submissions',
      'itz_workspace_changes',
    ])
      assert.equal((await db.query(`select * from public.${table}`)).rows.length, 0, table);
    await db.query('select public.itz_save_workspace($1,0)', [JSON.stringify(emptyWorkspace())]);
    assert.equal((await db.query('select * from public.itz_workspace_changes')).rows.length, 1);
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({
        user_metadata: { itz_workspace_access: 'shared_admin', itz_workspace_owner_id: owner },
      }),
    ]);
    assert.equal((await db.query('select * from public.itz_workspace_changes')).rows.length, 0);
  } finally {
    await db.close();
  }
});
