import { Nunito } from 'next/font/google';
import './globals.css';
import AppShell from '@/components/AppShell';

const nunito = Nunito({
  subsets: ['latin', 'latin-ext'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-nunito',
});

export const metadata = {
  title: 'CroatianBox — Croato & Serbo-Croato Parlato Senza Filtri',
  description:
    'App gamificata mobile-first per italiani: padroneggia il Croato (Ijekavica) e il Serbo-Croato (BCS) parlato da 0 a B2 con Voice Shadowing, Survival Simulator, AI Roleplay e Slang reale.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport = {
  themeColor: '#00A896',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="it" suppressHydrationWarning>
      <body className={`${nunito.variable} font-sans`}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
