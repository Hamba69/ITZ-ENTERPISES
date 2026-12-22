import 'server-only';
import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export function dataTag(data: unknown) {
  return `"${createHash('sha256').update(JSON.stringify(data)).digest('hex')}"`;
}
export function conditionalReply(request: NextRequest, body: unknown, tag = dataTag(body)) {
  const headers = {
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    ETag: tag,
  };
  return request.headers.get('if-none-match') === tag
    ? new NextResponse(null, { status: 304, headers })
    : NextResponse.json(body, { headers });
}
