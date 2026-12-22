import { NextRequest, NextResponse } from 'next/server';
import { authorizeAdmin } from '@/lib/auth/admin';
import { workspaceSchema } from '@/lib/business';
import { reconcileReceipts } from '@/lib/client-link-server';
import { createClient as createReceiptClient } from '@/lib/supabase/server';
import { conditionalReply } from '@/lib/conditional-response';
export const dynamic = 'force-dynamic';
function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
export async function GET(request: NextRequest) {
  const access = await authorizeAdmin();
  if (!access.ok) return reply({ error: access.message }, access.status);
  if (request.headers.has('if-none-match')) {
    const current = await access.client
      .from('itz_workspaces')
      .select('version')
      .eq('owner_id', access.workspaceOwnerId)
      .maybeSingle();
    if (current.error)
      return reply({ error: 'Cloud workspace unavailable. Check the database connection.' }, 503);
    const tag = `"workspace-${current.data?.version ?? 0}"`;
    if (request.headers.get('if-none-match') === tag) return conditionalReply(request, null, tag);
  }
  const { data, error } = await access.client
    .from('itz_workspaces')
    .select('data,version')
    .eq('owner_id', access.workspaceOwnerId)
    .maybeSingle();
  if (error)
    return reply(
      { error: 'Cloud workspace unavailable. Check the Supabase migration and Data API setup.' },
      503,
    );
  return conditionalReply(
    request,
    data || { data: null, version: 0 },
    `"workspace-${data?.version ?? 0}"`,
  );
}
export async function PUT(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== request.nextUrl.origin)
    return reply({ error: 'Invalid request origin.' }, 403);
  if (Number(request.headers.get('content-length')) > 5_000_000)
    return reply({ error: 'Workspace exceeds 5 MB. Export an archive first.' }, 413);
  const access = await authorizeAdmin();
  if (!access.ok) return reply({ error: access.message }, access.status);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 5_000_000) return reply({ error: 'Workspace exceeds 5 MB.' }, 413);
    body = JSON.parse(raw);
  } catch {
    return reply({ error: 'Invalid JSON.' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return reply({ error: 'Invalid workspace data.' }, 400);
  const parsed = workspaceSchema.safeParse(body.data);
  if (!parsed.success || !Number.isSafeInteger(body.version) || body.version < 0)
    return reply({ error: 'Invalid workspace data.' }, 400);
  const { data, error } = await access.client.rpc('itz_save_workspace', {
    payload: parsed.data,
    expected_version: body.version,
  });
  if (error)
    return reply(
      {
        error:
          error.code === '40001'
            ? 'This workspace changed in another tab. Export your backup, then reload before editing.'
            : 'Could not save to Supabase. Your changes have not been saved.',
      },
      error.code === '40001' ? 409 : 503,
    );
  let receiptWarning: string | undefined;
  try {
    await reconcileReceipts(await createReceiptClient());
  } catch {
    receiptWarning =
      'Workspace saved. Client receipts need synchronisation; use Retry receipt sync in Client link before sharing.';
  }
  return reply({ version: data, receiptWarning });
}
