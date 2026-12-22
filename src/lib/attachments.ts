export const ATTACHMENT_LIMIT = 3 * 1024 * 1024;
export type Attachment = {
  id: string;
  filename: string;
  mime: string;
  bytes: number;
  kind: 'payment_proof' | 'external_document';
  visibility: 'internal' | 'client';
  uploaded_by: 'admin' | 'client';
  status: 'pending' | 'reviewed' | 'rejected';
  review_note: string;
  created_at: string;
  reviewed_at: string | null;
};
export function fileMime(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  const text = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (text(0, 5) === '%PDF-') return 'application/pdf';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return 'image/png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  return null;
}
export function attachmentName(name: string, mime: string) {
  const base =
    name
      .split(/[\\/]/)
      .pop()!
      .replace(/[\x00-\x1f\x7f]/g, '')
      .replace(/\.[^.]*$/, '')
      .slice(0, 155)
      .trim() || 'document';
  const extension: Record<string, string> = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  return `${base}.${extension[mime] || 'bin'}`;
}
