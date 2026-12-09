import type { Metadata } from 'next';
import { absoluteUrl, SITE_NAME } from '@/lib/site-url';

export const TITLE_SUFFIX = ` · ${SITE_NAME}`;

export type PageSeo = {
  /** Page part of the title; the suffix " · Matangi Industries" is added unless absoluteTitle. */
  title: string;
  description?: string;
  /** Route path, e.g. "/chemistry/peg/". */
  path: string;
  absoluteTitle?: boolean;
  noindex?: boolean;
  /** Site-relative image path for Open Graph; defaults to the generated /og/default.png. */
  image?: string | null;
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
};

export function fullTitle(seo: Pick<PageSeo, 'title' | 'absoluteTitle'>): string {
  return seo.absoluteTitle ? seo.title : `${seo.title}${TITLE_SUFFIX}`;
}

/**
 * Next.js Metadata for one page (plan/10 §1): title template, description, self-referencing
 * canonical with trailing slash, Open Graph, Twitter card, robots.
 */
export function buildMetadata(seo: PageSeo): Metadata {
  const canonical = absoluteUrl(seo.path);
  const title = fullTitle(seo);
  const image = absoluteUrl(seo.image || '/og/default.png');
  return {
    title: { absolute: title },
    ...(seo.description ? { description: seo.description } : {}),
    alternates: { canonical },
    robots: seo.noindex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: seo.type ?? 'website',
      title: seo.title,
      ...(seo.description ? { description: seo.description } : {}),
      url: canonical,
      siteName: SITE_NAME,
      locale: 'en_IN',
      images: [{ url: image, width: 1200, height: 630 }],
      ...(seo.type === 'article' && seo.publishedTime
        ? { publishedTime: seo.publishedTime, modifiedTime: seo.modifiedTime ?? seo.publishedTime }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.title,
      ...(seo.description ? { description: seo.description } : {}),
      images: [image],
    },
  };
}
