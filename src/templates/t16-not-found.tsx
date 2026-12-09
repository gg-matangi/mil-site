import { PageIntro } from '@/components/blocks/page-intro';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { getTilesByKind, type LoadedPage } from '@/lib/content';
import { LinkRow } from './parts';

/** t16-not-found: help text, the eight markets and a few direct links. Served with status 404, noindex. */
export function NotFoundTemplate({ page }: { page: LoadedPage }) {
  return (
    <PageFrame>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead} />
      <Section title="Markets" tight>
        <TileBoard tiles={getTilesByKind('market')} variant="compact" label="Markets" />
        <LinkRow items={page.sections.links?.items} label="Other pages" />
      </Section>
    </PageFrame>
  );
}
