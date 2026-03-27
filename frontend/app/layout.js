import './globals.css';
import { Inter, Satisfy } from 'next/font/google';
import AppShell from '@/components/AppShell';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const satisfy = Satisfy({ weight: '400', subsets: ['latin'], variable: '--font-satisfy' });

export const metadata = {
  title: 'Welasih POS — Sistem Kasir Modern',
  description: 'Sistem kasir modern untuk Welasih Cafe',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          (function(){
            try {
              var t = localStorage.getItem('welasih_theme') || 'light';
              document.documentElement.setAttribute('data-theme', t);
            } catch(e){}
          })();
        `}} />
      </head>
      <body className={`${inter.variable} ${satisfy.variable} ${inter.className}`}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
