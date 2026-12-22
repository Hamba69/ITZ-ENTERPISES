import type { Metadata } from 'next';
import { Studio } from '@/components/studio';
export const metadata: Metadata = {
  title: 'Business Studio | ITZ Engineering',
  robots: { index: false, follow: false },
};
export default function AdminPage() {
  return <Studio />;
}
