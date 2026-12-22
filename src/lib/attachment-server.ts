import 'server-only';
import { type NextRequest } from 'next/server';
import { authorizeAdmin } from './auth/admin';
import { anonymousClient, hashToken, validToken } from './client-link-server';
import { ATTACHMENT_LIMIT } from './attachments';
export async function attachmentAccess(request: NextRequest) {
  const token = request.headers.get('x-client-token');
  if (token !== null) {
    if (!validToken(token))
      return { ok: false as const, status: 404, message: 'Client link unavailable.' };
    return { ok: true as const, client: anonymousClient(hashToken(token)), isClient: true };
  }
  const auth = await authorizeAdmin();
  return auth.ok ? { ok: true as const, client: auth.client, isClient: false } : auth;
}
export async function attachmentForm(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin)
    throw new Error('Invalid request origin.');
  const limit = ATTACHMENT_LIMIT + 20000;
  if (Number(request.headers.get('content-length')) > limit)
    throw new Error('File exceeds the 3 MB limit.');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Choose a file.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error('File exceeds the 3 MB limit.');
    }
    chunks.push(value);
  }
  return new Response(Buffer.concat(chunks), {
    headers: { 'Content-Type': request.headers.get('content-type') || '' },
  }).formData();
}
