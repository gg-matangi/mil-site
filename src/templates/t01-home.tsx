import { CertBadges } from '@/components/blocks/cert-badges';
import { FactStrip } from '@/components/blocks/fact-strip';
import { FeatureGrid } from '@/components/blocks/feature-grid';
import { HomeHero } from '@/components/blocks/home-hero';
import { Paragraphs } from '@/components/blocks/paragraphs';
import { PostCards } from '@/components/blocks/post-cards';
import { SplitFeature } from '@/components/blocks/split-feature';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { publishedCertBadges } from '@/components/layout/site-footer';
import { JsonLd } from '@/components/seo/json-ld';
import { websiteSchema } from '@/components/seo/schema';
import { CharacterPoster } from '@/components/three/character-poster';
import { CharacterStage } from '@/components/three/character-stage';
import { TextLink } from '@/components/ui/text-link';
import { getCompany, getPosts, getTile, getTilesByKind, type LoadedPage } from '@/lib/content';
import { SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/** t01-home: hero (H1 = LCP) + reaction board + company sections (plan/05). */
export function HomeTemplate({ page }: { page: LoadedPage }) {
  const s = page.sections;
  const { hero, board } = s;
  // DOM order = reading order: Custom Synthesis, the eight markets, Chemistries.
  const tiles = [getTile('service:custom-synthesis'), ...getTilesByKind('market'), getTile('service:chemistries')];
  const posts = getPosts();
  const facts = getCompany().facts;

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
      {s.glance ? (
        <Section id="at-a-glance" title={s.glance.title} tone="surface" tight>
          <div className={styles.stack}>
            <div className={styles.prose}>
              {(s.glance.paragraphs ?? []).map((p) => (
                <Paragraphs key={p} text={p} />
              ))}
            </div>
            <FactStrip facts={facts} />
            <SectionPlaceholder section={s.glance} />
          </div>
        </Section>
      ) : null}
      {s.lines?.items ? (
        <Section id="offerings" title={s.lines.title} tight>
          <FeatureGrid items={s.lines.items} columns={2} />
        </Section>
      ) : null}
      {s.why?.items ? (
        <Section id="why" title={s.why.title} tone="surface" tight>
          <FeatureGrid items={s.why.items} columns={4} />
        </Section>
      ) : null}
      {s.certifications ? (
        <Section id="certifications" title={s.certifications.title} intro={s.certifications.text ? <p>{s.certifications.text}</p> : null} tight>
          <div className={styles.stack}>
            <CertBadges items={publishedCertBadges()} href="/certificate/" />
            {s.certifications.action ? (
              <TextLink href={s.certifications.action.href} arrow>
                {s.certifications.action.label}
              </TextLink>
            ) : null}
          </div>
        </Section>
      ) : null}
      {posts.length && s.insights ? (
        <Section id="insights" title={s.insights.title} tone="surface" tight>
          <div className={styles.stack}>
            <PostCards posts={posts} limit={3} />
            {s.insights.action ? (
              <TextLink href={s.insights.action.href} arrow>
                {s.insights.action.label}
              </TextLink>
            ) : null}
          </div>
        </Section>
      ) : null}
      {s.life?.title ? (
        <Section id="life" tight>
          <div className={styles.stack}>
            <SplitFeature eyebrow={s.life.eyebrow} title={s.life.title} text={s.life.text} image={s.life.image} action={s.life.action} headingLevel="h2" />
            <SectionPlaceholder section={s.life} />
          </div>
        </Section>
      ) : null}
      <JsonLd data={websiteSchema()} />
    </PageFrame>
  );
}
