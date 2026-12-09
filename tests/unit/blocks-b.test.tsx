import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CapabilityChips } from '@/components/blocks/capability-chips';
import { CertBadges } from '@/components/blocks/cert-badges';
import { CertificateCard } from '@/components/blocks/certificate-card';
import { ContactCard } from '@/components/blocks/contact-card';
import { DocumentLink, formatSize } from '@/components/blocks/document-link';
import { FactStrip } from '@/components/blocks/fact-strip';
import { FeatureGrid } from '@/components/blocks/feature-grid';
import { LinkIndex } from '@/components/blocks/link-index';
import { LocationList, mapsUrl } from '@/components/blocks/location-list';
import { PostCards } from '@/components/blocks/post-cards';
import { ProcessSteps } from '@/components/blocks/process-steps';
import { Quote } from '@/components/blocks/quote';
import { Timeline } from '@/components/blocks/timeline';
import { TopicFilter } from '@/components/blocks/topic-filter';
import { FamilyLegend } from '@/components/board/family-legend';

const count = (html: string, re: RegExp) => [...html.matchAll(re)].length;
const facts = [
  { id: 'founded', value: '1993', label: 'Founded in Ahmedabad', confirmed: true },
  { id: 'countries', value: '40+', label: 'Countries', confirmed: false },
  { id: 'capacity', value: 'unconfirmed', label: 'Installed capacity', confirmed: false },
];
const posts = [
  { slug: 'post-a', title: 'Post A', date: '2025-01-15', excerpt: 'Excerpt A', categories: ['Emulsifiers'], image: null },
  { slug: 'post-b', title: 'Post B', date: '2024-11-25', excerpt: 'Excerpt B', categories: ['Agrochemicals'], image: null },
];

afterEach(() => vi.unstubAllEnvs());

describe('content blocks B', () => {
  it('FactStrip publishes only confirmed facts when SHOW_PLACEHOLDERS=false', () => {
    vi.stubEnv('SHOW_PLACEHOLDERS', 'false');
    const html = renderToStaticMarkup(<FactStrip facts={facts} />);
    expect(html).toMatch(/^<dl/);
    expect(html).toContain('1993');
    expect(html).not.toContain('40+');
    expect(html).not.toContain('Countries');
    expect(html).not.toContain('PLACEHOLDER');
  });

  it('FactStrip shows unconfirmed facts flagged as PLACEHOLDER in preview, never a fact without a value', () => {
    vi.stubEnv('SHOW_PLACEHOLDERS', 'true');
    const html = renderToStaticMarkup(<FactStrip facts={facts} />);
    expect(html).toContain('40+');
    expect(html).toContain('PLACEHOLDER PH-01');
    expect(html).not.toContain('Installed capacity');
  });

  it('LocationList uses <address> and a Google Maps search link with an encoded query (no iframe)', () => {
    const query = 'Matangi Industries, Plot no. 28, Phase-I, GIDC, Vatva, Ahmedabad 382445, India';
    const html = renderToStaticMarkup(<LocationList locations={[{ id: 'unit-1', label: 'Unit-1', addressLines: ['Plot no. 28, Phase-I, GIDC, Vatva', 'Ahmedabad – 382445, India'], mapsQuery: query }]} />);
    expect(html).toContain('<address');
    expect(mapsUrl(query)).toBe(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
    expect(html).toContain('https://www.google.com/maps/search/?api=1&amp;query=Matangi%20Industries%2C%20Plot%20no.%2028');
    expect(html).toContain('rel="noopener"');
    expect(html).toContain('(opens external site)');
    expect(html).not.toContain('<iframe');
  });

  it('TopicFilter shows every post without JavaScript (server render has no filter chips, nothing hidden)', () => {
    const html = renderToStaticMarkup(
      <TopicFilter topics={['Agrochemicals', 'Emulsifiers']} total={posts.length}>
        <PostCards posts={posts} />
      </TopicFilter>,
    );
    expect(count(html, /data-post="true"/g)).toBe(2);
    expect(html).not.toContain('hidden');
    expect(html).not.toContain('aria-pressed');
    expect(html).toContain('Post A');
    expect(html).toContain('Post B');
  });

  it('PostCards: one link per card (the heading), date in a <time>', () => {
    const html = renderToStaticMarkup(<PostCards posts={posts} limit={1} />);
    expect(count(html, /<a /g)).toBe(1);
    expect(html).toContain('<time dateTime="2025-01-15">15 January 2025</time>');
  });

  it('FeatureGrid cards link through the title only', () => {
    const html = renderToStaticMarkup(<FeatureGrid items={[{ title: 'Quality at Center', text: 'Text', href: '/certificate/', linkLabel: 'More' }, { title: 'No link', text: 'Text' }]} />);
    expect(count(html, /<a /g)).toBe(1);
    expect(count(html, /<h3/g)).toBe(2);
  });

  it('CertBadges are text badges; CertificateCard names the file type and size', () => {
    const badges = renderToStaticMarkup(<CertBadges items={[{ label: 'ISO 9001:2015' }, { label: 'Halal', validity: '2023–2026' }]} href="/certificate/" />);
    expect(count(badges, /<a /g)).toBe(2);
    expect(badges).not.toContain('<img');
    vi.stubEnv('SHOW_PLACEHOLDERS', 'false');
    const card = renderToStaticMarkup(<CertificateCard name="Halal certificate" validity="2023–2026" file="/documents/certificates/halal-certificate-2023-2026.pdf" sizeKb={2389} />);
    expect(card).toContain('(PDF, 2.3 MB)');
    expect(card).toContain('download=""');
    expect(card).not.toContain('PLACEHOLDER');
    expect(formatSize(216)).toBe('216 KB');
  });

  it('DocumentLink, ContactCard, Timeline, Quote, ProcessSteps, CapabilityChips, LinkIndex, FamilyLegend render semantic markup', () => {
    expect(renderToStaticMarkup(<DocumentLink label="Download" file="/a.pdf" sizeKb={100} />)).toContain('(PDF, 100 KB)');
    const contact = renderToStaticMarkup(<ContactCard label="HR Department" phone={{ e164: '+917940372041', display: '079-40372041' }} email="careers@matangiindustries.com" />);
    expect(contact).toContain('href="tel:+917940372041"');
    expect(contact).toContain('href="mailto:careers@matangiindustries.com"');
    expect(renderToStaticMarkup(<Timeline items={[{ year: '1993', text: 'Founded.' }]} />)).toMatch(/^<ol/);
    expect(renderToStaticMarkup(<Quote text="Mission" />)).toMatch(/^<blockquote/);
    expect(renderToStaticMarkup(<ProcessSteps steps={[{ title: 'Research', text: 'Pre-formulation studies' }]} />)).toMatch(/^<ol/);
    const chips = renderToStaticMarkup(<CapabilityChips items={['Ethoxylation']} />);
    expect(chips).toMatch(/^<ul/);
    expect(chips).not.toContain('<button');
    const index = renderToStaticMarkup(<LinkIndex groups={[{ title: 'Textile', href: '/industry/textile/', links: [{ label: 'Emulsifiers', href: '/industry/textile/#emulsifiers' }] }]} />);
    expect(index).toMatch(/href="\/industry\/textile\/?#emulsifiers"/);
    const legend = renderToStaticMarkup(<FamilyLegend families={[{ slug: 'esters', count: 5 }]} />);
    expect(legend).toContain('href="#esters"');
    expect(legend).toContain('Esters &amp; polysorbates');
  });
});
