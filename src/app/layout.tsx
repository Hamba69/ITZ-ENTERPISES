import type { Metadata } from 'next';
import '@fontsource/work-sans/400.css';
import '@fontsource/work-sans/500.css';
import '@fontsource/work-sans/600.css';
import '@fontsource/work-sans/700.css';
import './globals.css';
import './brand-system.css';
import './fabricated-light.css';
export const metadata: Metadata = {
  manifest: '/brand/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/brand/logo/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/logo/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/brand/logo/icon-180.png',
  },
  title: 'ITZ Engineering | Metalwork, Made Personal',
  description:
    'Custom gates, windows, doors, canopies and metal fabrication from I.T.Z Metal Works Ltd in Bwaise, Kampala.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
