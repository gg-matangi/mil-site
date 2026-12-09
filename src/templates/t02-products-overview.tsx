import { FeatureGrid } from '@/components/blocks/feature-grid';
import { InfoPanel } from '@/components/blocks/info-panel';
import { PageIntro } from '@/components/blocks/page-intro';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { getTilesByKind, type LoadedPage } from '@/lib/content';
import { breadcrumbs } from '@/lib/relations';
import { SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/** t02-products-overview: the two business lines, then markets and chemistry families as boards. */
export function ProductsOverviewTemplate({ page }: { page: LoadedPage }) {
  const s = page.sections;
  return (
    <PageFrame breadcrumbs={breadcrumbs.products()}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead} />
      <Section id="offerings" title={s.offerings?.title} tight>
        <div className={styles.stack}>
          <FeatureGrid items={s.offerings?.items ?? []} columns={2} />
          <SectionPlaceholder section={s.offerings} />
        </div>
      </Section>
      <Section id="markets" title={s.markets?.title} intro={s.markets?.text ? <p>{s.markets.text}</p> : null} tone="surface" tight>
        <TileBoard tiles={getTilesByKind('market')} variant="compact" label="Markets" />
      </Section>
      <Section id="families" title={s.families?.title} intro={s.families?.text ? <p>{s.families.text}</p> : null} tight>
        <TileBoard tiles={getTilesByKind('family')} variant="compact" label="Chemistry families" />
      </Section>
      <Section tight>
        <div className={styles.panels}>
          {s.documents?.title ? <InfoPanel title={s.documents.title} text={s.documents.text} action={s.documents.action} tone="surface" /> : null}
          {s.finder?.title ? <InfoPanel title={s.finder.title} text={s.finder.text} action={s.finder.action} tone="surface" /> : null}
        </div>
      </Section>
    </PageFrame>
  );
}
