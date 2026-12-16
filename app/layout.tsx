import { readDb, withBusinessWhatsApp } from '@/lib/db';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Providers } from '@/components/Providers';
import { SiteHeader } from '@/components/SiteHeader';
import {
  buildAbsoluteUrl,
  buildRootJsonLd,
  DEFAULT_OG_IMAGE,
  getSiteUrl,
  SITE_NAME,
} from '@/lib/seo';
import './globals.css';
import './storefront.css';
import './retail.css';

const dmSans = localFont({
  src: './fonts/dm-sans.woff2',
  weight: '100 1000',
  variable: '--font-dm-sans',
});
const jetbrainsMono = localFont({
  src: './fonts/jetbrains-mono.woff2',
  weight: '100 800',
  variable: '--font-jetbrains-mono',
});
const siteUrl = getSiteUrl();
const rootTitle = 'Brand Name – Custom Gaming PCs with Pan-India Delivery';
const rootDescription =
  'Build verified custom gaming PCs, buy components, or order prebuilt rigs from the store with insured pan-India delivery.';

export const viewport: Viewport = {
  themeColor: '#0B0B0D',
  colorScheme: 'dark',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: rootTitle,
  description: rootDescription,
  applicationName: SITE_NAME,
  keywords: [
    'Brand Name',
    'custom gaming PC India',
    'custom PC builder',
    'custom gaming PC',
    'prebuilt gaming PC India',
    'PC components online India',
    'RTX gaming PC India',
    'pan India PC delivery',
  ],
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: siteUrl,
    siteName: SITE_NAME,
    title: rootTitle,
    description: rootDescription,
    images: [
      {
        url: buildAbsoluteUrl(DEFAULT_OG_IMAGE),
        width: 1600,
        height: 900,
        alt: 'Gaming desk with a desktop PC and illuminated peripherals',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: rootTitle,
    description: rootDescription,
    images: [buildAbsoluteUrl(DEFAULT_OG_IMAGE)],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = buildRootJsonLd();
  return (
    <html lang="en-IN" className={`${dmSans.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen font-sans antialiased" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Providers stores={readDb().stores.map(withBusinessWhatsApp)}>
          <SiteHeader />
          <div className="min-h-[calc(100vh-65px)]">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
