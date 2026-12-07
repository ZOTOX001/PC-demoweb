import type { Metadata, Viewport } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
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

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-plus-jakarta',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
});

const siteUrl = getSiteUrl();
const rootTitle = 'GamingPcWala – Custom Gaming PCs in Delhi & Pan-India';
const rootDescription =
  'Build verified custom gaming PCs, buy components, or order prebuilt rigs from GamingPcWala in Nehru Place, New Delhi with insured pan-India delivery.';

export const viewport: Viewport = {
  themeColor: '#0B0B0D',
  colorScheme: 'dark',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: rootTitle,
    template: '%s | GamingPcWala',
  },
  description: rootDescription,
  applicationName: SITE_NAME,
  keywords: [
    'GamingPcWala',
    'custom gaming PC India',
    'custom PC builder Delhi',
    'Nehru Place gaming PC',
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
        alt: 'GamingPcWala flagship matte carbon custom gaming PC built in New Delhi',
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
    <html
      lang="en-IN"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable} dark`}
    >
      <body
        className="min-h-screen bg-[#0B0B0D] text-[#F1F3F5] font-sans antialiased"
        suppressHydrationWarning
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Providers>
          <SiteHeader />
          <div className="min-h-[calc(100vh-65px)]">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
