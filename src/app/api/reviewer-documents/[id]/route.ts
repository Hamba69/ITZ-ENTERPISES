import snapshot from '@/data/reviewer-snapshot.json';
import { buildReviewerPdf } from '@/lib/reviewer-pdf';
import type { ReviewerRecord } from '@/lib/reviewer-records';
export const runtime = 'nodejs';
// The published snapshot is immutable for this build. Cache only its finite allowlisted IDs.
const documents = new Map<string, ArrayBuffer>();
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const all = snapshot.records as ReviewerRecord[];
  const records = id === 'all' ? all : all.filter((d) => d.id === id);
  if (!records.length)
    return Response.json({ error: 'Reviewer document unavailable.' }, { status: 404 });
  let bytes = documents.get(id);
  if (!bytes) {
    bytes = buildReviewerPdf(records, snapshot.asOf).output('arraybuffer');
    documents.set(id, bytes);
  }
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="ITZ-reviewer-${id === 'all' ? 'document-pack' : id}.pdf"`,
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, noarchive',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
}
