import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { authorizeAdmin } from '@/lib/auth/admin';
import { findSource } from '@/lib/source-materials';
import { reply } from '@/lib/client-request';
export const runtime = 'nodejs';
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeAdmin();
  if (!auth.ok) return reply({ error: auth.message }, auth.status);
  const source = findSource((await params).id);
  if (!source) return reply({ error: 'Source unavailable.' }, 404);
  try {
    const data = await readFile(path.join(process.cwd(), 'source-materials', source.filename));
    return new Response(data, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(source.filename)}`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'",
        'Referrer-Policy': 'no-referrer',
      },
    });
  } catch {
    return reply(
      {
        error:
          'This original is not provisioned on this server. The source catalogue is retained; contact the administrator.',
      },
      404,
    );
  }
}
