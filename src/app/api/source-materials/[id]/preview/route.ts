import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { authorizeAdmin } from '@/lib/auth/admin';
import { findSource } from '@/lib/source-materials';
import { reply } from '@/lib/client-request';
export const runtime = 'nodejs';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await authorizeAdmin();
  if (!access.ok) return reply({ error: access.message }, access.status);
  const source = findSource((await params).id);
  if (!source || !['jpeg', 'mp4'].includes(source.kind))
    return reply({ error: 'Preview unavailable.' }, 404);
  try {
    const video = source.kind === 'mp4';
    const file = video
      ? path.join(process.cwd(), 'source-materials', source.filename)
      : path.join(process.cwd(), 'source-materials', 'previews', source.id + '.webp');
    const data = await readFile(file);
    const headers: Record<string, string> = {
      'Content-Type': video ? 'video/mp4' : 'image/webp',
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    };
    const range = request.headers.get('range');
    if (video && range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!match)
        return new Response(null, {
          status: 416,
          headers: { ...headers, 'Content-Range': `bytes */${data.length}` },
        });
      const start = Number(match[1]),
        end = match[2] ? Math.min(Number(match[2]), data.length - 1) : data.length - 1;
      if (!Number.isSafeInteger(start) || start > end || start >= data.length)
        return new Response(null, {
          status: 416,
          headers: { ...headers, 'Content-Range': `bytes */${data.length}` },
        });
      return new Response(data.subarray(start, end + 1), {
        status: 206,
        headers: {
          ...headers,
          'Content-Range': `bytes ${start}-${end}/${data.length}`,
          'Content-Length': String(end - start + 1),
          'Accept-Ranges': 'bytes',
        },
      });
    }
    return new Response(data, {
      headers: {
        ...headers,
        'Content-Length': String(data.length),
        ...(video ? { 'Accept-Ranges': 'bytes' } : {}),
      },
    });
  } catch {
    return reply(
      {
        error:
          'Preview unavailable on this server. The original can be downloaded from the archive.',
      },
      404,
    );
  }
}
