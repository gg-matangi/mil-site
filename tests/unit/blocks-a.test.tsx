import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ApplicationSection } from '@/components/blocks/application-section';
import { CheckList } from '@/components/blocks/check-list';
import { CtaInline } from '@/components/blocks/cta-inline';
import { FaqAccordion } from '@/components/blocks/faq-accordion';
import { InfoPanel } from '@/components/blocks/info-panel';
import { InPageNav } from '@/components/blocks/in-page-nav';
import { NumberedBenefits } from '@/components/blocks/numbered-benefits';
import { PageIntro } from '@/components/blocks/page-intro';
import { ProductNameList } from '@/components/blocks/product-name-list';
import { SpecTable } from '@/components/blocks/spec-table';
import { VariantList } from '@/components/blocks/variant-list';
import { WhyStrip } from '@/components/blocks/why-strip';

const count = (html: string, re: RegExp) => [...html.matchAll(re)].length;

describe('content blocks A', () => {
  it('PageIntro renders exactly one h1, a decorative symbol chip and paragraphs from blank lines', () => {
    const html = renderToStaticMarkup(<PageIntro eyebrow="Market" symbol="Ag" number={1} title="Agro Chemicals" lead={'First paragraph.\n\nSecond paragraph.'} />);
    expect(count(html, /<h1/g)).toBe(1);
    expect(html).toMatch(/aria-hidden="true"[^>]*>Ag<small>01<\/small>/);
    expect(count(html, /<p>/g)).toBe(2);
  });

  it('InPageNav is a labelled nav with anchor links', () => {
    const html = renderToStaticMarkup(<InPageNav items={[{ id: 'emulsifiers', label: 'Emulsifiers' }]} />);
    expect(html).toContain('<nav aria-label="On this page"');
    expect(html).toContain('href="#emulsifiers"');
  });

  it('ApplicationSection renders an h2, the section id and empty alias anchors for old slugs', () => {
    const html = renderToStaticMarkup(
      <ApplicationSection
        id="emulsifiers"
        aliasIds={['emulsifiers-agro-chemicals-and-surfactants']}
        title="Emulsifiers"
        intro="Intro text."
        products={['Matcrop CBS 736', 'Matcrop QZP 150']}
        ctaHref="/contact/?interest=market:agrochemicals:emulsifiers"
      />,
    );
    expect(html).toMatch(/^<section id="emulsifiers"/);
    expect(html).toMatch(/<span id="emulsifiers-agro-chemicals-and-surfactants"[^>]*><\/span>/);
    expect(html).toMatch(/<h2 id="emulsifiers-title"[^>]*>Emulsifiers<\/h2>/);
    expect(html).toContain('Matcrop CBS 736');
    expect(html).toContain('Enquire about Emulsifiers');
    expect(html).not.toContain('/products/');
  });

  it('ProductNameList is a plain list without links', () => {
    const html = renderToStaticMarkup(<ProductNameList names={['A 1', 'B 2']} />);
    expect(html).toMatch(/^<ul/);
    expect(count(html, /<li>/g)).toBe(2);
    expect(html).not.toContain('<a');
  });

  it('SpecTable has a caption, column and row header scopes and a focusable scroll region', () => {
    const html = renderToStaticMarkup(
      <SpecTable caption="Major equipment" columns={['Sr.', 'Equipment', 'Quantity']} rows={[['1', 'Reactors', '27']]} numericColumns={[0, 2]} />,
    );
    expect(html).toContain('<caption>Major equipment</caption>');
    expect(count(html, /<th scope="col">/g)).toBe(3);
    expect(html).toMatch(/<th scope="row"[^>]*>1<\/th>/);
    expect(html).toMatch(/role="region" aria-label="Major equipment" tabindex="0"/);
  });

  it('NumberedBenefits is an ordered list', () => {
    const html = renderToStaticMarkup(<NumberedBenefits items={[{ title: 'Efficient Emulsifier', text: 'Forms stable emulsions.' }]} />);
    expect(html).toMatch(/^<ol/);
    expect(html).toContain('<h3');
  });

  it('VariantList is a description list; CheckList hides its icons', () => {
    const variants = renderToStaticMarkup(<VariantList items={[{ name: 'Castor oil ethoxylate 38', description: 'A nonionic surfactant.' }, { name: 'No description', description: '' }]} />);
    expect(variants).toMatch(/^<dl/);
    expect(count(variants, /<dt/g)).toBe(2);
    expect(count(variants, /<dd/g)).toBe(1);
    const checks = renderToStaticMarkup(<CheckList items={['One', 'Two']} />);
    expect(count(checks, /aria-hidden="true"/g)).toBe(2);
  });

  it('FaqAccordion uses native details/summary with the question as summary text', () => {
    const html = renderToStaticMarkup(<FaqAccordion items={[{ q: 'What is PEG?', a: 'A polymer.' }]} />);
    expect(html).toContain('<details');
    expect(html).toMatch(/<summary[^>]*><span data-faq-question="true">What is PEG\?<\/span>/);
    expect(html).toContain('A polymer.');
  });

  it('CtaInline, InfoPanel and WhyStrip render their links', () => {
    expect(renderToStaticMarkup(<CtaInline text="Need a specific grade?" action={{ label: 'Enquire now', href: '/contact/' }} />)).toContain('Enquire now');
    const panel = renderToStaticMarkup(<InfoPanel title="Looking for a specific product?" text="Tell us." action={{ label: 'Send', href: '/contact/' }} />);
    expect(panel).toMatch(/^<aside/);
    const why = renderToStaticMarkup(<WhyStrip />);
    expect(count(why, /<a /g)).toBe(3);
    expect(why).toMatch(/href="\/custom-synthesis\/?"/);
  });
});
