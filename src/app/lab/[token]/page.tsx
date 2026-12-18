import { LabClient } from '@/components/lab-client';
import { getPublicLab } from '@/lib/client-lab-server';
export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Client Lab | ITZ Engineering',
  robots: { index: false, follow: false },
};
export default async function LabPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const lab = await getPublicLab(token);
  if (!lab)
    return (
      <main className="lab-public">
        <div className="lab-unavailable">
          <span className="eyebrow">ITZ ENGINEERING · CLIENT LAB</span>
          <h1>This design link is unavailable</h1>
          <p>
            Ask the workshop for a current link. The design may be unpublished, expired or
            withdrawn.
          </p>
        </div>
      </main>
    );
  return <LabClient initial={lab} token={token} />;
}
