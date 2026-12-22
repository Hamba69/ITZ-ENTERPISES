import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createStorageFixture } from './storage-fixture';
import {
  labDesignSchema,
  labSubmissionSchema,
  newLabDesign,
  specChanges,
  validateLabVariant,
} from '../src/lib/client-lab';

test('Lab starters are valid and variants respect locked fields and dimensions', () => {
  for (const template of [
    'sliding-window',
    'casement-window',
    'hinged-door',
    'double-gate',
    'sliding-gate',
    'screen',
  ] as const) {
    const d = newLabDesign(template);
    assert.equal(labDesignSchema.safeParse(d).success, true, template);
    assert.equal(validateLabVariant(d, d.spec), null);
    assert.match(validateLabVariant(d, { ...d.spec, depth: 200 })!, /fixed/);
    assert.match(validateLabVariant(d, { ...d.spec, width: d.rules.maxWidth + 1 })!, /limits/);
  }
  const d = newLabDesign();
  assert.deepEqual(specChanges(d.spec, { ...d.spec, finish: 'bronze' }), [
    { field: 'finish', label: 'Frame finish', before: 'Charcoal black', after: 'Bronze' },
  ]);
});
test('Lab validation rejects unknown fields, non-finite values and invalid rule sets', () => {
  const d = newLabDesign();
  for (const bad of [
    { ...d, secret: 'internal' },
    { ...d, spec: { ...d.spec, privateNotes: 'private' } },
    { ...d, spec: { ...d.spec, width: Infinity } },
    { ...d, rules: { ...d.rules, minWidth: 4000 } },
    { ...d, rules: { ...d.rules, editable: ['finish', 'finish'] } },
  ])
    assert.equal(labDesignSchema.safeParse(bad).success, false);
  assert.equal(
    labSubmissionSchema.safeParse({
      requestId: crypto.randomUUID(),
      revision: 1,
      spec: d.spec,
      name: 'Visitor',
      optionName: 'First',
      message: '',
      website: 'spam',
    }).success,
    false,
  );
});

test('Lab database enforces shared ownership, safe publication, immutable proposals and link lifecycle', async () => {
  const db = new PGlite();
  const owner = '00000000-0000-4000-8000-000000000001',
    colleague = '00000000-0000-4000-8000-000000000002',
    outsider = '00000000-0000-4000-8000-000000000003';
  const hash = 'a'.repeat(64),
    otherHash = 'b'.repeat(64),
    rotatedHash = 'c'.repeat(64);
  const d = newLabDesign();
  const asAdmin = async (user = owner, business = owner) => {
    await db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${user}'`);
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({
        app_metadata: { itz_workspace_access: 'shared_admin', itz_workspace_owner_id: business },
      }),
    ]);
  };
  const asAnon = () => db.exec('reset role;set role anon;');
  const manage = async (
    action: string,
    id: string | null,
    version: number | null,
    data: unknown = {},
  ) =>
    (
      await db.query<{ id: string }>('select public.itz_manage_lab($1,$2,$3,$4) id', [
        action,
        id,
        version,
        JSON.stringify(data),
      ])
    ).rows[0].id;
  const get = async (h = hash) =>
    (await db.query<{ data: unknown }>('select public.itz_get_lab($1) data', [h])).rows[0].data;
  const submit = async (spec = d.spec, revision = 1, request = crypto.randomUUID(), h = hash) =>
    (
      await db.query<{ receipt: { id: string; revision: number } }>(
        'select public.itz_submit_lab($1,$2,$3,$4,$5,$6,$7) receipt',
        [
          h,
          request,
          revision,
          JSON.stringify(spec),
          'Visitor',
          'My option',
          'Please include a vent.',
        ],
      )
    ).rows[0].receipt;
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
      insert into auth.users values('${owner}'),('${colleague}'),('${outsider}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      grant usage on schema auth to anon,authenticated;grant execute on function auth.uid(),auth.jwt() to anon,authenticated;
      alter default privileges in schema public grant all on tables to anon,authenticated;`);
    await createStorageFixture(db);
    const migrations = (await readdir(new URL('../supabase/migrations/', import.meta.url)))
      .filter((f) => f.endsWith('.sql'))
      .sort();
    for (const file of migrations)
      await db.exec(
        (await readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8')).split(
          '-- STORAGE SECTION:',
        )[0],
      );
    await asAdmin();
    for (const invalid of [
      { ...d, template: null },
      { ...d, title: null },
      { ...d, brief: 22 },
      { ...d, rules: { ...d.rules, editable: ['finish', 'finish'] } },
      { ...d, spec: { ...d.spec, grille: null } },
      { ...d, rules: { ...d.rules, internalNotes: 'NEVER PUBLIC' } },
    ])
      await assert.rejects(
        () => manage('create', null, null, { recipient: 'Invalid', design: invalid }),
        /Invalid/,
      );
    const id = await manage('create', null, null, { recipient: 'ALICE ONLY', design: d });
    assert.equal((await db.query('select * from public.itz_lab_designs')).rows.length, 1);
    for (const query of [
      'truncate public.itz_lab_designs',
      'delete from public.itz_lab_designs',
      `update public.itz_lab_designs set recipient_name='BOB'`,
      `insert into public.itz_lab_designs(owner_id,recipient_name,draft) values('${owner}','BOB','{}')`,
    ])
      await assert.rejects(() => db.exec(query), /permission denied/);
    await assert.rejects(
      () =>
        manage('share', id, 1, {
          token: 'a'.repeat(43),
          hash,
          expires: new Date(Date.now() + 86400000).toISOString(),
        }),
      /Publish/,
    );
    await manage('save', id, 1, {
      design: { ...d, title: 'Alice window' },
      notes: 'INTERNAL SECRET',
    });
    await assert.rejects(() => manage('publish', id, 1), /Lab conflict/);
    await manage('publish', id, 2);
    await manage('share', id, 3, {
      token: 'a'.repeat(43),
      hash,
      expires: new Date(Date.now() + 86400000).toISOString(),
    });
    await asAdmin(colleague);
    assert.equal(
      (
        await db.query<{ recipient_name: string }>(
          'select recipient_name from public.itz_lab_designs',
        )
      ).rows[0].recipient_name,
      'ALICE ONLY',
    );
    await manage('save', id, 4, {
      design: { ...d, title: 'Private draft' },
      notes: 'COLLEAGUE SECRET',
    });
    const secondId = await manage('create', null, null, {
      recipient: 'BOB ONLY',
      design: { ...d, title: 'BOB DESIGN' },
    });
    await manage('publish', secondId, 1);
    await manage('share', secondId, 2, {
      token: 'b'.repeat(43),
      hash: otherHash,
      expires: new Date(Date.now() + 86400000).toISOString(),
    });
    await asAdmin(outsider, outsider);
    assert.equal((await db.query('select * from public.itz_lab_designs')).rows.length, 0);
    await assert.rejects(() => manage('publish', id, 5), /unavailable/);
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({
        user_metadata: { itz_workspace_access: 'shared_admin', itz_workspace_owner_id: owner },
      }),
    ]);
    await assert.rejects(
      () => manage('create', null, null, { recipient: 'Spoofed', design: d }),
      /Not authorised/,
    );
    await asAnon();
    for (const table of ['itz_lab_designs', 'itz_lab_submissions', 'itz_lab_revisions'])
      await assert.rejects(() => db.query(`select * from public.${table}`), /permission denied/);
    await assert.rejects(
      () => manage('create', null, null, { recipient: 'Spoofed', design: d }),
      /permission denied/,
    );
    await assert.rejects(
      () => db.query('select itz_lab_private.valid_design($1)', [JSON.stringify(d)]),
      /permission denied/,
    );
    const pub = get() as Promise<{ design: { title: string }; recipient_name: string }>;
    const publicData = await pub;
    assert.equal(publicData.design.title, 'Alice window');
    assert.equal(publicData.recipient_name, 'ALICE ONLY');
    assert.deepEqual(Object.keys(publicData).sort(), [
      'design',
      'expires_at',
      'id',
      'recipient_name',
      'revision',
      'updated_at',
    ]);
    for (const secret of [
      'SECRET',
      'Private draft',
      'BOB',
      'raw_token',
      'owner_id',
      'token_hash',
      'submissions',
    ])
      assert.equal(JSON.stringify(publicData).includes(secret), false, secret);
    assert.equal(await get('d'.repeat(64)), null);
    await assert.rejects(() => submit({ ...d.spec, depth: 200 }), /fixed/);
    await assert.rejects(() => submit({ ...d.spec, width: 4000 }), /limits/);
    await assert.rejects(() => submit({ ...d.spec, finish: 'not-a-finish' } as never), /Invalid/);
    await assert.rejects(() => submit({ ...d.spec, privateNotes: 'LEAK' } as never), /Invalid/);
    await assert.rejects(() => submit(d.spec, 2), /revision changed/);
    const request = crypto.randomUUID();
    const receipt = await submit({ ...d.spec, finish: 'bronze' }, 1, request);
    assert.deepEqual(await submit(d.spec, 1, request), receipt);
    await assert.rejects(() => submit(), /Please wait/);
    await asAdmin();
    assert.equal(
      (await db.query('select * from public.itz_lab_revisions where lab_id=$1', [id])).rows.length,
      1,
    );
    const saved = (
      await db.query<{ baseline: { title: string }; spec: { finish: string } }>(
        'select baseline,spec from public.itz_lab_submissions where lab_id=$1',
        [id],
      )
    ).rows[0];
    assert.equal(saved.baseline.title, 'Alice window');
    assert.equal(saved.spec.finish, 'bronze');
    await assert.rejects(
      () => db.exec("update public.itz_lab_submissions set message='rewritten'"),
      /permission denied/,
    );
    await manage('review', id, 5, {
      submission: receipt.id,
      status: 'shortlisted',
      note: 'INTERNAL REVIEW',
    });
    await manage('publish', id, 6);
    assert.equal(
      (await db.query('select * from public.itz_lab_revisions where lab_id=$1', [id])).rows.length,
      2,
    );
    await asAnon();
    assert.deepEqual(await submit(d.spec, 1, request), receipt);
    await assert.rejects(() => submit(d.spec, 1), /revision changed/);
    assert.equal(JSON.stringify(await get()).includes('INTERNAL REVIEW'), false);
    assert.equal(JSON.stringify(await get(otherHash)).includes('ALICE'), false);
    await asAdmin();
    await manage('revoke', id, 7);
    await asAnon();
    assert.equal(await get(), null);
    await assert.rejects(() => submit(d.spec, 2, request), /unavailable/);
    await asAdmin();
    await manage('share', id, 8, {
      token: 'c'.repeat(43),
      hash: rotatedHash,
      expires: new Date(Date.now() + 86400000).toISOString(),
    });
    await asAnon();
    assert.equal(await get(), null);
    assert.ok(await get(rotatedHash));
    await db.exec('reset role');
    await db.query(
      "update public.itz_lab_designs set expires_at=now()-interval '1 second' where id=$1",
      [id],
    );
    await asAnon();
    assert.equal(await get(rotatedHash), null);
    await assert.rejects(() => submit(d.spec, 2, crypto.randomUUID(), rotatedHash), /unavailable/);
    await asAdmin();
    await manage('share', id, 9, {
      token: 'c'.repeat(43),
      hash: rotatedHash,
      expires: new Date(Date.now() + 86400000).toISOString(),
    });
    await manage('archive', id, 10);
    await asAnon();
    assert.equal(await get(rotatedHash), null);
    await asAdmin();
    assert.equal(
      (await db.query('select * from public.itz_lab_submissions where lab_id=$1', [id])).rows
        .length,
      1,
    );
    await assert.rejects(() => manage('share', id, 11, {}), /archived/);
  } finally {
    await db.close();
  }
});
