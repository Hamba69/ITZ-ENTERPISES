import { notFound } from 'next/navigation';
import { LabClient } from '@/components/lab-client';
import { newLabDesign } from '@/lib/client-lab';
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };
export default function Fixture() {
  if (
    process.env.ITZ_CLIENT_FIXTURES !== '1' ||
    process.env.VERCEL ||
    process.env.ITZ_DEPLOYMENT === 'production'
  )
    notFound();
  const design = newLabDesign();
  design.title = 'Living room sliding window';
  design.brief =
    'A starting point for your 5 × 4 ft window. Explore the finish, glass and grille, then tell us what you would like to add.';
  return (
    <LabClient
      token={'f'.repeat(43)}
      initial={{
        id: '00000000-0000-4000-8000-000000000010',
        recipient_name: 'Sample client',
        design,
        revision: 1,
        expires_at: '2099-12-31T12:00:00Z',
        updated_at: '2026-12-18T10:00:00Z',
      }}
    />
  );
}
