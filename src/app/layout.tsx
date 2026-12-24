import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { PAINT_FIRST } from '@/lib/appearance';
import { Tooltips } from '@/components/ui/tooltip';
import './globals.css';

const geist = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

export const metadata: Metadata = { title: 'Atlas', description: 'Logistics and supply chain, end to end' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="glass" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PAINT_FIRST }} />
      </head>
      <body className={`${geist.variable} font-sans antialiased`}>{children}<Tooltips /></body>
    </html>
  );
}
