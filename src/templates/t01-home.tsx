import { HomeHero } from '@/components/blocks/home-hero';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { JsonLd } from '@/components/seo/json-ld';
import { websiteSchema } from '@/components/seo/schema';
import { CharacterPoster } from '@/components/three/character-poster';
import { CharacterStage } from '@/components/three/character-stage';
import { TextLink } from '@/components/ui/text-link';
import { getTile, getTilesByKind, type LoadedPage } from '@/lib/content';
import styles from './templates.module.css';

/** t01-home: hero (H1 = LCP) + reaction board + company sections (plan/05). */
export function HomeTemplate({ page }: { page: LoadedPage }) {
  const { hero, board } = page.sections;
  // DOM order = reading order: Custom Synthesis, the eight markets, Chemistries.
  const tiles = [getTile('service:custom-synthesis'), ...getTilesByKind('market'), getTile('service:chemistries')];

  return (
    <PageFrame>
      <HomeHero
        eyebrow={hero?.eyebrow}
        title={hero?.title ?? page.title}
        lead={hero?.text}
        actions={hero?.actions}
        stage={
          <CharacterStage size="hero" caption={hero?.note}>
            <CharacterPoster />
          </CharacterStage>
        }
      />
      <Section id="board" title={board?.title ?? 'Find your market'} intro={board?.text ? <p>{board.text}</p> : null} tight>
        <TileBoard tiles={tiles} variant="home" label="Markets and services" />
        <ul className={styles.linkRow}>
          <li>
            <TextLink href="/market-application/" arrow>
              All markets
            </TextLink>
          </li>
          <li>
            <TextLink href="/chemistries/" arrow>
              All 28 chemistries
            </TextLink>
          </li>
          <li>
            <TextLink href="/product/" arrow>
              Products overview
            </TextLink>
          </li>
        </ul>
      </Section>
      <JsonLd data={websiteSchema()} />
    </PageFrame>
  );
}
