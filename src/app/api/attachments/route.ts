import { NextRequest } from 'next/server';
import { z } from 'zod';
import { attachmentAccess, attachmentForm } from '@/lib/attachment-server';
import { ATTACHMENT_LIMIT, attachmentName, fileMime } from '@/lib/attachments';
import { readClientRequest, reply } from '@/lib/client-request';
const documentId = z.string().min(1).max(200);
export async function GET(request: NextRequest) {
  const access = await attachmentAccess(request);
  if (!access.ok) return reply({ error: access.message }, access.status);
  const id = documentId.safeParse(request.nextUrl.searchParams.get('document'));
  if (!id.success) return reply({ error: 'Select a document.' }, 400);
  const { data, error } = await access.client.rpc('itz_list_attachments', { p_document: id.data });
  if (error)
    return reply(
      {
        error:
          'Attachments are unavailable. Ask the administrator to check the document upload setup.',
      },
      503,
    );
  return reply({ attachments: data });
}
export async function POST(request: NextRequest) {
  try {
    const access = await attachmentAccess(request);
    if (!access.ok) return reply({ error: access.message }, access.status);
    const form = await attachmentForm(request),
      document = documentId.parse(form.get('document'));
    const file = form.get('file');
    if (!(file instanceof File) || !file.size || file.size > ATTACHMENT_LIMIT)
      return reply({ error: 'Choose a PDF, JPG, PNG or WebP file up to 3 MB.' }, 400);
    const bytes = new Uint8Array(await file.arrayBuffer()),
      mime = fileMime(bytes);
    if (!mime)
      return reply(
        { error: 'This file is not a supported PDF or image. Choose PDF, JPG, PNG or WebP.' },
        400,
      );
    const kind = z.enum(['payment_proof', 'external_document']).parse(form.get('kind'));
    const visibility = access.isClient
      ? 'client'
      : z.enum(['internal', 'client']).parse(form.get('visibility') || 'internal');
    const { data: reserved, error } = await access.client.rpc('itz_reserve_attachment', {
      p_document: document,
      p_filename: attachmentName(file.name, mime),
      p_mime: mime,
      p_bytes: file.size,
      p_kind: kind,
      p_visibility: visibility,
    });
    if (error || !reserved)
      return reply(
        {
          error:
            'Upload could not start. The link may be unavailable, the document may have reached its upload limit, or storage setup may be incomplete.',
        },
        409,
      );
    const { error: uploadError } = await access.client.storage
      .from('itz-document-attachments')
      .upload(reserved.path, bytes, { contentType: mime, upsert: false });
    if (uploadError)
      return reply(
        { error: 'The file was not saved. Check your connection and storage setup, then retry.' },
        503,
      );
    const { error: finishError } = await access.client.rpc('itz_finish_attachment', {
      p_id: reserved.id,
    });
    if (finishError)
      return reply(
        {
          error:
            'The file could not be verified and has not been published. Retry or contact the administrator.',
        },
        503,
      );
    return reply({ ok: true, id: reserved.id }, 201);
  } catch {
    return reply(
      { error: 'Upload failed. Use a PDF, JPG, PNG or WebP up to 3 MB and try again.' },
      400,
    );
  }
}
export async function PATCH(request: NextRequest) {
  try {
    const access = await attachmentAccess(request);
    if (!access.ok) return reply({ error: access.message }, access.status);
    if (access.isClient) return reply({ error: 'Administrator review required.' }, 403);
    const b = z
      .object({
        id: z.uuid(),
        status: z.enum(['pending', 'reviewed', 'rejected']),
        note: z.string().max(500).default(''),
      })
      .parse(await readClientRequest(request));
    const { error } = await access.client.rpc('itz_review_attachment', {
      p_id: b.id,
      p_status: b.status,
      p_note: b.note,
    });
    if (error) return reply({ error: 'Review could not be saved. Please retry.' }, 409);
    return reply({ ok: true });
  } catch {
    return reply({ error: 'Invalid review request.' }, 400);
  }
}
