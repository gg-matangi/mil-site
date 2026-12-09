// Structured data builders (plan/10 §2). Only facts found in the audit are used.
import type { Article, BreadcrumbList, FAQPage, Organization, WebSite, WithContext } from 'schema-dts';
import type { Company, Contacts } from '@/lib/content-schemas';
import { getImage } from '@/lib/images';
import { absoluteUrl, SITE_NAME, SITE_URL } from '@/lib/site-url';

export function organizationSchema(company: Company, contacts: Contacts): WithContext<Organization> {
  const office = contacts.locations.find((l) => l.id === 'corporate-office');
  const phone = (id: string) => contacts.phones.find((p) => p.id === id);
  const general = contacts.emails.find((e) => e.id === 'general');
  const salesDomestic = phone('sales-domestic');
  const points = [
    { p: phone('sales-domestic'), type: 'sales', area: 'IN' },
    { p: phone('sales-export'), type: 'sales', area: undefined },
    { p: phone('hr'), type: 'human resources', area: undefined },
  ].filter((x) => x.p);

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    // Trading name only. The legal name is published after the owner confirms it (D-06).
    name: company.legalName.confirmed && company.legalName.value ? company.legalName.value : company.tradingName,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}${getImage('brand/matangi-logo')?.fallback.src ?? '/og/default.png'}`,
    ...(general ? { email: general.address } : {}),
    ...(salesDomestic ? { telephone: salesDomestic.e164 } : {}),
    ...(company.founded.confirmed ? { foundingDate: String(company.founded.year) } : {}),
    ...(office
      ? {
          address: {
            '@type': 'PostalAddress',
            streetAddress: 'A-001, Navratna Corporate Park, Ambli-Bopal Road',
            addressLocality: office.locality,
            addressRegion: office.region,
            postalCode: office.postalCode,
            addressCountry: office.country,
          },
        }
      : {}),
    contactPoint: points.map(({ p, type, area }) => ({
      '@type': 'ContactPoint' as const,
      telephone: p!.e164,
      contactType: type,
      ...(area ? { areaServed: area } : {}),
    })),
    ...(company.sameAs.length ? { sameAs: company.sameAs } : {}),
  };
}

export function websiteSchema(): WithContext<WebSite> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}

export function breadcrumbSchema(items: { label: string; href: string }[]): WithContext<BreadcrumbList> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.label,
      item: absoluteUrl(item.href),
    })),
  };
}

export function faqSchema(faqs: { q: string; a: string }[]): WithContext<FAQPage> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function articleSchema(post: {
  title: string;
  slug: string;
  date: string;
  updated?: string;
  excerpt: string;
  image?: string | null;
}): WithContext<Article> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    mainEntityOfPage: absoluteUrl(`/blog/${post.slug}/`),
    image: post.image ? `${SITE_URL}${post.image}` : `${SITE_URL}/og/default.png`,
    author: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/` },
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}
