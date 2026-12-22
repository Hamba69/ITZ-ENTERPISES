import { NextRequest } from 'next/server';
import { z } from 'zod';
import { attachmentAccess } from '@/lib/attachment-server';
import { reply } from '@/lib/client-request';
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await attachmentAccess(request);
  if (!access.ok) return reply({ error: access.message }, access.status);
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return reply({ error: 'File unavailable.' }, 404);
  const { data: record, error } = await access.client.rpc('itz_get_attachment', { p_id: id.data });
  if (error || !record) return reply({ error: 'File unavailable.' }, 404);
  const { data: blob, error: storageError } = await access.client.storage
    .from('itz-document-attachments')
    .download(record.path);
  if (storageError || !blob) return reply({ error: 'File unavailable.' }, 404);
  return new Response(blob, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(record.filename)}`,
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
    },
  });
}
