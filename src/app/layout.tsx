import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { AccentSync } from '@/components/board/accent-sync';
import { ConsentBanner, CookieSettingsButton } from '@/components/layout/consent-banner';
import { CtaBand } from '@/components/layout/cta-band';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { SkipLink } from '@/components/layout/skip-link';
import { JsonLd } from '@/components/seo/json-ld';
import { organizationSchema } from '@/components/seo/schema';
import { getCompany, getContacts } from '@/lib/content';
import { IS_VERCEL_PRODUCTION, SITE_NAME, SITE_URL } from '@/lib/site-url';
import { activeConsentTools } from '@/lib/tracking';
import '@/styles/tokens.css';
import '@/styles/base.css';
import '@/styles/utilities.css';

// IBM Plex, self-hosted and unmodified (SIL OFL 1.1, see LICENSES.md). The variable Sans file is
// preloaded; Mono (tile symbols, numbers) is not. The size-adjusted fallback faces ("Plex Sans
// Fallback", regular and bold) are declared in src/styles/base.css so that text keeps its line
// breaks when the web font replaces the fallback.
const ibmPlexSans = localFont({
  src: '../assets/fonts/ibm-plex-sans-latin-wght-normal.woff2',
  variable: '--font-plex-sans',
  weight: '100 700',
  style: 'normal',
  display: 'swap',
  preload: true,
  fallback: ['Plex Sans Fallback', 'system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
  adjustFontFallback: false,
});

const ibmPlexMono = localFont({
  src: '../assets/fonts/ibm-plex-mono-latin-500-normal.woff2',
  variable: '--font-plex-mono',
  weight: '500',
  style: 'normal',
  display: 'swap',
  preload: false,
  fallback: ['ui-monospace', 'Cascadia Mono', 'Consolas', 'monospace'],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  applicationName: SITE_NAME,
  formatDetection: { telephone: false, email: false, address: false },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-32.png', type: 'image/png', sizes: '32x32' },
      { url: '/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFFFFF',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Tools that need consent exist only when the owner has configured them (D-09): none by default.
  const consentTools = activeConsentTools();
  return (
    <html lang="en" className={`${ibmPlexSans.variable} ${ibmPlexMono.variable}`}>
      <body>
        <SkipLink />
        <SiteHeader />
        {children}
        <CtaBand />
        <SiteFooter cookieSettings={consentTools.length ? <CookieSettingsButton /> : undefined} />
        <AccentSync />
        {consentTools.length ? <ConsentBanner tools={consentTools} /> : null}
        {/* Vercel Web Analytics: cookieless, production deployment only (never in dev, tests or previews). */}
        {IS_VERCEL_PRODUCTION ? <Analytics /> : null}
        <JsonLd data={organizationSchema(getCompany(), getContacts())} />
      </body>
    </html>
  );
}
