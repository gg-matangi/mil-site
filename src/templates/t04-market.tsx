import { ApplicationSection } from '@/components/blocks/application-section';
import { InPageNav } from '@/components/blocks/in-page-nav';
import { PageIntro } from '@/components/blocks/page-intro';
import { PostCards } from '@/components/blocks/post-cards';
import { ProductNameList } from '@/components/blocks/product-name-list';
import { SpecTable } from '@/components/blocks/spec-table';
import { WhyStrip } from '@/components/blocks/why-strip';
import { DocumentLink } from '@/components/blocks/document-link';
import { PageAccent } from '@/components/board/accent-sync';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { PlaceholderNote } from '@/components/ui/placeholder-note';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import type { Market } from '@/lib/content-schemas';
import { hueColors } from '@/lib/hues';
import { hasImage } from '@/lib/images';
import { breadcrumbs, chemistryTilesForMarket, postsRelatedTo } from '@/lib/relations';
import styles from './templates.module.css';

/** t04-market: a market page with its application sub-pages folded in as sections. */
export function MarketTemplate({ market }: { market: Market }) {
  const { deep, tint } = hueColors(market.hue);
  const chemistryTiles = chemistryTilesForMarket(market.slug);
  const posts = postsRelatedTo(market.slug);
  const image = `markets/${market.slug}`;
  const nav = [
    ...market.applications.map((a) => ({ id: a.id, label: a.title })),
    ...(market.otherProducts.length ? [{ id: 'other-products', label: 'More products' }] : []),
    ...(market.formulationTables.length ? [{ id: 'formulation-guide', label: 'Formulation guide' }] : []),
    ...(chemistryTiles.length ? [{ id: 'chemistries', label: 'Chemistries used' }] : []),
  ];

  return (
    <PageFrame breadcrumbs={breadcrumbs.market(market)} accent={{ accent: deep, tint }}>
      <PageAccent accent={deep} tint={tint} />
      <PageIntro
        eyebrow="Market"
        symbol={market.symbol}
        number={market.number}
        title={market.title}
        lead={market.intro}
        actions={[{ label: `Enquire about ${market.title}`, href: `/contact/?interest=market:${market.slug}`, variant: 'primary' }]}
        aside={hasImage(image) ? <ResponsiveImage id={image} alt="" sizes="(min-width: 1024px) 40vw, 100vw" priority /> : undefined}
      />
      <InPageNav items={nav} />
      <div className="container">
        {market.applications.map((a) => (
          <ApplicationSection
            key={a.id}
            id={a.id}
            aliasIds={a.aliasIds}
            title={a.title}
            intro={a.intro}
            products={a.products}
            ctaHref={`/contact/?interest=market:${market.slug}:${a.id}`}
          />
        ))}
      </div>
      {market.otherProducts.length ? (
        <Section id="other-products" title={`More ${market.title} products`} tone="surface" tight className={styles.anchorSection}>
          <ProductNameList names={market.otherProducts} label={`More ${market.title} products`} />
        </Section>
      ) : null}
      {market.formulationTables.length ? (
        <Section
          id="formulation-guide"
          title="Formulation guide"
          intro={market.formulationIntro ? <p>{market.formulationIntro}</p> : null}
          tight
          className={styles.anchorSection}
        >
          <div className={styles.stack}>
            {market.formulationTables.map((t) => (
              <div key={t.id} id={`formulation-${t.id}`} className={styles.anchorSection}>
                <SpecTable caption={t.title} columns={t.columns} rows={t.rows} note={t.note} />
              </div>
            ))}
          </div>
        </Section>
      ) : null}
      {chemistryTiles.length ? (
        <Section id="chemistries" title={`Chemistries used in ${market.title}`} tone="surface" tight className={styles.anchorSection}>
          <TileBoard tiles={chemistryTiles} variant="mini" label={`Chemistries used in ${market.title}`} />
        </Section>
      ) : null}
      {market.brochure ? (
        <Section tight>
          <DocumentLink label={`Download the ${market.title} brochure`} file={market.brochure.file} sizeKb={market.brochure.sizeKb} />
        </Section>
      ) : (
        <div className="container">
          <PlaceholderNote id="PH-13" label="Brochure" ownerAction={`Supply the ${market.title} brochure as a PDF. The old site showed a brochure image without a file, so no download is offered.`} />
        </div>
      )}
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
