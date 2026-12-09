import { CheckList } from '@/components/blocks/check-list';
import { CtaInline } from '@/components/blocks/cta-inline';
import { FaqAccordion } from '@/components/blocks/faq-accordion';
import { NumberedBenefits } from '@/components/blocks/numbered-benefits';
import { PageIntro } from '@/components/blocks/page-intro';
import { PostCards } from '@/components/blocks/post-cards';
import { VariantList } from '@/components/blocks/variant-list';
import { WhyStrip } from '@/components/blocks/why-strip';
import { PageAccent } from '@/components/board/accent-sync';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { JsonLd } from '@/components/seo/json-ld';
import { faqSchema } from '@/components/seo/schema';
import { PlaceholderNote } from '@/components/ui/placeholder-note';
import { getTile } from '@/lib/content';
import { FAMILY_HUES, FAMILY_NAMES, type Chemistry } from '@/lib/content-schemas';
import { hueColors } from '@/lib/hues';
import { breadcrumbs, marketTilesForChemistry, postsRelatedTo, siblingChemistries } from '@/lib/relations';

/** t05-chemistry: benefits, variants, markets, FAQs (with FAQPage JSON-LD) of one chemistry. */
export function ChemistryTemplate({ chemistry }: { chemistry: Chemistry }) {
  const { deep, tint } = hueColors(FAMILY_HUES[chemistry.family]);
  const marketTiles = marketTilesForChemistry(chemistry);
  const siblings = siblingChemistries(chemistry).map((c) => getTile(`chemistry:${c.slug}`));
  const posts = postsRelatedTo(chemistry.slug);
  const quote = `/contact/?interest=chemistry:${chemistry.slug}`;

  return (
    <PageFrame breadcrumbs={breadcrumbs.chemistry(chemistry)} accent={{ accent: deep, tint }}>
      <PageAccent accent={deep} tint={tint} />
      <PageIntro
        eyebrow={FAMILY_NAMES[chemistry.family]}
        symbol={chemistry.symbol}
        number={chemistry.number}
        title={chemistry.title}
        subtitle={chemistry.subtitle}
        lead={chemistry.intro}
        actions={[{ label: 'Get a quote', href: quote, variant: 'primary' }]}
      >
        {chemistry.placeholders.includes('PH-14') ? (
          <PlaceholderNote id="PH-14" label="Name" ownerAction="Confirm the published name 'Card Phenol Ethoxylate' (is 'Cardanol ethoxylate' meant?). The published name is kept." />
        ) : null}
      </PageIntro>
      {chemistry.benefits.length ? (
        <Section id="benefits" title={chemistry.benefitsTitle ?? `Key benefits of our ${chemistry.title}`} tight>
          <NumberedBenefits items={chemistry.benefits} />
        </Section>
      ) : null}
      {chemistry.variants.length ? (
        <Section id="variants" title={chemistry.variantsTitle ?? `Our ${chemistry.title} variants`} tone="surface" tight>
          <VariantList items={chemistry.variants} />
        </Section>
      ) : null}
      {marketTiles.length ? (
        <Section id="markets" title="Applications across industries" tight>
          <TileBoard tiles={marketTiles} variant="mini" label={`Markets that use ${chemistry.title}`} />
        </Section>
      ) : null}
      <Section tight>
        <CtaInline
          text={chemistry.cta || `Need a specific ${chemistry.title}? We will help you find the right one.`}
          sub="TDS, SDS, COA, and regulatory papers are available on request."
          action={{ label: 'Enquire now', href: quote }}
        />
      </Section>
      {chemistry.whyChoose.length ? (
        <Section id="why" title={chemistry.whyChooseTitle ?? `Why choose our ${chemistry.title}`} tone="surface" tight>
          <CheckList items={chemistry.whyChoose} />
        </Section>
      ) : null}
      {chemistry.faqs.length ? (
        <Section id="faqs" title="Frequently asked questions" tight>
          <FaqAccordion items={chemistry.faqs} />
          <JsonLd data={faqSchema(chemistry.faqs)} />
        </Section>
      ) : null}
      {siblings.length ? (
        <Section id="related" title="Related chemistries" tone="surface" tight>
          <TileBoard tiles={siblings} variant="mini" label={`Other ${FAMILY_NAMES[chemistry.family]}`} />
        </Section>
      ) : null}
      {posts.length ? (
        <Section id="insights" title="Related insights" tight>
          <PostCards posts={posts} limit={3} />
        </Section>
      ) : null}
      <Section title="Why Matangi" tight>
        <WhyStrip />
      </Section>
    </PageFrame>
  );
}
