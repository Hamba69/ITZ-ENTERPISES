import { randomBytes } from 'node:crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { authorizeAdmin } from '@/lib/auth/admin';
import { labDesignSchema } from '@/lib/client-lab';
import { hashToken } from '@/lib/client-link-server';
import { readClientRequest, reply } from '@/lib/client-request';
import { readAll } from '@/lib/read-all';
import { conditionalReply } from '@/lib/conditional-response';
export const dynamic = 'force-dynamic';
const columns =
  'id,recipient_name,draft,published,version,revision,raw_token,expires_at,revoked_at,archived_at,internal_notes,created_at,updated_at';
export async function GET(request: NextRequest) {
  const access = await authorizeAdmin();
  if (!access.ok) return reply({ error: access.message }, access.status);
  const id = request.nextUrl.searchParams.get('id');
  if (id && !z.uuid().safeParse(id).success) return reply({ error: 'Invalid design.' }, 400);
  const labs = await readAll((from, to) => {
    let query = access.client
      .from('itz_lab_designs')
      .select(columns)
      .order('updated_at', { ascending: false })
      .order('id')
      .range(from, to);
    if (request.nextUrl.searchParams.get('archived') !== '1') query = query.is('archived_at', null);
    return query;
  });
  const selected = id
    ? await access.client.from('itz_lab_designs').select(columns).eq('id', id).maybeSingle()
    : { data: null, error: null };
  const submissions = id
    ? await access.client
        .from('itz_lab_submissions')
        .select(
          'id,lab_id,revision,baseline,spec,name,option_name,message,status,review_note,created_at',
        )
        .eq('lab_id', id)
        .order('created_at', { ascending: false })
        .limit(500)
    : { data: [], error: null };
  const revisions = id
    ? await access.client
        .from('itz_lab_revisions')
        .select('lab_id,revision,design,created_at')
        .eq('lab_id', id)
        .order('revision', { ascending: false })
        .limit(1000)
    : { data: [], error: null };
  if (labs.error || selected.error || submissions.error || revisions.error)
    return reply(
      {
        error:
          'Client Lab is unavailable. Apply the Client Lab database migration, then try again.',
      },
      503,
    );
  return conditionalReply(request, {
    labs: labs.data,
    selected: selected.data,
    submissions: submissions.data,
    revisions: revisions.data,
  });
}
const target = { id: z.uuid(), version: z.number().int().positive() };
const input = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('create'),
      recipient: z.string().trim().min(1).max(120),
      design: labDesignSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal('save'),
      ...target,
      design: labDesignSchema,
      notes: z.string().max(3000),
    })
    .strict(),
  z.object({ action: z.literal('publish'), ...target }).strict(),
  z
    .object({
      action: z.literal('share'),
      ...target,
      days: z.union([z.literal(7), z.literal(30), z.literal(90)]),
    })
    .strict(),
  z.object({ action: z.enum(['revoke', 'archive']), ...target }).strict(),
  z
    .object({
      action: z.literal('review'),
      ...target,
      submission: z.uuid(),
      status: z.enum(['new', 'reviewed', 'shortlisted']),
      note: z.string().max(3000),
    })
    .strict(),
]);
export async function POST(request: NextRequest) {
  const access = await authorizeAdmin();
  if (!access.ok) return reply({ error: access.message }, access.status);
  try {
    const body = input.parse(await readClientRequest(request, 24000));
    let data: Record<string, unknown> = {};
    if (body.action === 'create') data = { recipient: body.recipient, design: body.design };
    if (body.action === 'save') data = { design: body.design, notes: body.notes };
    if (body.action === 'review')
      data = { submission: body.submission, status: body.status, note: body.note };
    if (body.action === 'share') {
      const token = randomBytes(32).toString('base64url');
      data = {
        token,
        hash: hashToken(token),
        expires: new Date(Date.now() + body.days * 86400000).toISOString(),
      };
    }
    const result = await access.client.rpc('itz_manage_lab', {
      p_action: body.action,
      p_id: 'id' in body ? body.id : null,
      p_version: 'version' in body ? body.version : null,
      p_data: data,
    });
    if (result.error) {
      if (result.error.code === '40001')
        return reply(
          {
            error:
              'This design changed on another device. Your draft is still here. Reload the saved version before trying again.',
          },
          409,
        );
      return reply(
        {
          error:
            result.error.code === 'P0002'
              ? 'This design is unavailable.'
              : 'Could not save this Lab action. Check the design, limits and database setup, then try again.',
        },
        400,
      );
    }
    return reply({ id: result.data });
  } catch {
    return reply({ error: 'Check the fields and dimension limits, then try again.' }, 400);
  }
}
