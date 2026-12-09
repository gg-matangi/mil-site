import { InfoPanel } from '@/components/blocks/info-panel';
import { LinkIndex } from '@/components/blocks/link-index';
import { PageIntro } from '@/components/blocks/page-intro';
import { FamilyLegend } from '@/components/board/family-legend';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { getChemistries, getFamilies, getMarkets, getTile, getTilesByKind, type LoadedPage } from '@/lib/content';
import { FAMILY_NAMES } from '@/lib/content-schemas';
import { breadcrumbs } from '@/lib/relations';
import styles from './templates.module.css';

/** t03-board-hub: markets hub (8 large tiles + applications index) or chemistries hub (28 tiles in 8 families + A–Z). */
export function BoardHubTemplate({ page, kind }: { page: LoadedPage; kind: 'markets' | 'chemistries' }) {
  const s = page.sections;
  const custom = s.custom;

  if (kind === 'markets') {
    const markets = getMarkets();
    return (
      <PageFrame breadcrumbs={breadcrumbs.marketsHub()}>
        <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead} />
        <Section id="board" title={s.board?.title} tight>
          <TileBoard tiles={getTilesByKind('market')} variant="large" label="Markets" />
        </Section>
        <Section id="applications" title={s.index?.title} intro={s.index?.text ? <p>{s.index.text}</p> : null} tone="surface" tight>
          <LinkIndex
            groups={markets.map((m) => ({
              title: m.title,
              href: `/industry/${m.slug}/`,
              links: m.applications.map((a) => ({ label: a.title, href: `/industry/${m.slug}/#${a.id}` })),
            }))}
          />
        </Section>
        {custom?.title ? (
          <Section tight>
            <InfoPanel title={custom.title} text={custom.text} action={custom.action} />
          </Section>
        ) : null}
      </PageFrame>
    );
  }

  const families = getFamilies();
  const all = [...getChemistries()].sort((a, b) => a.title.localeCompare(b.title));
  return (
    <PageFrame breadcrumbs={breadcrumbs.chemistriesHub()}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead}>
        <div className={styles.legend}>
          <FamilyLegend families={families.map((f) => ({ slug: f.slug, count: f.chemistries.length }))} />
          {s.legend?.text ? <p className="small muted">{s.legend.text}</p> : null}
        </div>
      </PageIntro>
      {families.map((f, i) => (
        <Section key={f.slug} id={f.slug} title={FAMILY_NAMES[f.slug]} tone={i % 2 ? 'surface' : 'paper'} tight className={styles.anchorSection}>
          <TileBoard tiles={f.chemistries.map((c) => getTile(`chemistry:${c.slug}`))} variant="compact" label={FAMILY_NAMES[f.slug]} />
        </Section>
      ))}
      <Section id="a-z" title={s.index?.title} tight>
        <LinkIndex groups={[{ links: all.map((c) => ({ label: c.title, href: `/chemistry/${c.slug}/` })) }]} />
      </Section>
      {custom?.title ? (
        <Section tone="surface" tight>
          <InfoPanel title={custom.title} text={custom.text} action={custom.action} />
        </Section>
      ) : null}
    </PageFrame>
  );
}
