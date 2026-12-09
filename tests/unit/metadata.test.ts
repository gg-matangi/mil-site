import { describe, expect, it } from 'vitest';
import { buildMetadata, fullTitle } from '@/components/seo/build-metadata';
import { breadcrumbSchema, faqSchema, organizationSchema } from '@/components/seo/schema';
import { companySchema, contactsSchema } from '@/lib/content-schemas';
import { absoluteUrl, withTrailingSlash } from '@/lib/site-url';
import company from '../../content/site/company.json';
import contacts from '../../content/site/contacts.json';

describe('buildMetadata', () => {
  it('applies the title template " · Matangi Industries"', () => {
    const m = buildMetadata({ title: 'About Us', description: 'd', path: '/about/' });
    expect(m.title).toEqual({ absolute: 'About Us · Matangi Industries' });
    expect(fullTitle({ title: 'Careers' })).toBe('Careers · Matangi Industries');
  });

  it('keeps an absolute title untouched (home)', () => {
    const m = buildMetadata({ title: 'Matangi Industries · Specialty & Performance Chemicals', absoluteTitle: true, path: '/' });
    expect(m.title).toEqual({ absolute: 'Matangi Industries · Specialty & Performance Chemicals' });
  });

  it('writes a self-referencing canonical with a trailing slash', () => {
    expect(buildMetadata({ title: 't', path: '/chemistry/peg' }).alternates?.canonical).toBe('https://www.matangiindustries.com/chemistry/peg/');
    expect(buildMetadata({ title: 't', path: '/' }).alternates?.canonical).toBe('https://www.matangiindustries.com/');
    expect(withTrailingSlash('/industry/textile#emulsifiers')).toBe('/industry/textile/#emulsifiers');
    expect(absoluteUrl('/og/default.png')).toBe('https://www.matangiindustries.com/og/default.png');
  });

  it('sets robots noindex,follow only when the flag is set', () => {
    expect(buildMetadata({ title: 't', path: '/contact/thank-you/', noindex: true }).robots).toEqual({ index: false, follow: true });
    expect(buildMetadata({ title: 't', path: '/contact/' }).robots).toEqual({ index: true, follow: true });
  });

  it('fills Open Graph and Twitter with the page title (no suffix), en_IN locale and the default image', () => {
    const m = buildMetadata({ title: 'Careers', description: 'Work with us', path: '/careers/' });
    expect(m.openGraph).toMatchObject({ title: 'Careers', url: 'https://www.matangiindustries.com/careers/', siteName: 'Matangi Industries', locale: 'en_IN' });
    expect(JSON.stringify(m.openGraph)).toContain('https://www.matangiindustries.com/og/default.png');
    expect(m.twitter).toMatchObject({ card: 'summary_large_image', title: 'Careers' });
  });
});

describe('structured data', () => {
  const org = organizationSchema(companySchema.parse(company), contactsSchema.parse(contacts));

  it('Organization uses the trading name only and hides unconfirmed facts (D-06)', () => {
    const json = JSON.stringify(org);
    expect((org as unknown as { name: string }).name).toBe('Matangi Industries');
    expect(json).not.toContain('Private Limited');
    expect(json).not.toContain('LLP');
    expect(json).not.toContain('foundingDate');
    expect(json).not.toContain('sameAs');
    expect(json).toContain('"postalCode":"380058"');
    expect(json).toContain('+916357863181');
  });

  it('BreadcrumbList positions start at 1 with absolute URLs', () => {
    const b = breadcrumbSchema([
      { label: 'Home', href: '/' },
      { label: 'Chemistries', href: '/chemistries/' },
    ]);
    expect(JSON.stringify(b)).toContain('"position":2');
    expect(JSON.stringify(b)).toContain('https://www.matangiindustries.com/chemistries/');
  });

  it('FAQPage mirrors the questions and answers', () => {
    const f = faqSchema([{ q: 'What is PEG?', a: 'A polymer.' }]);
    expect(JSON.stringify(f)).toContain('"name":"What is PEG?"');
    expect(JSON.stringify(f)).toContain('"text":"A polymer."');
  });
});
