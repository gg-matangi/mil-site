import { CapabilityChips } from '@/components/blocks/capability-chips';
import { CertBadges } from '@/components/blocks/cert-badges';
import { CheckList } from '@/components/blocks/check-list';
import { CtaInline } from '@/components/blocks/cta-inline';
import { FeatureGrid } from '@/components/blocks/feature-grid';
import { Gallery } from '@/components/blocks/gallery';
import { PageIntro } from '@/components/blocks/page-intro';
import { Paragraphs } from '@/components/blocks/paragraphs';
import { ProcessSteps } from '@/components/blocks/process-steps';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { publishedCertBadges } from '@/components/layout/site-footer';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import { TextLink } from '@/components/ui/text-link';
import { getTilesByKind, type LoadedPage } from '@/lib/content';
import { hasImage } from '@/lib/images';
import { breadcrumbs } from '@/lib/relations';
import { SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/** t07-research-and-development. */
export function ResearchTemplate({ page }: { page: LoadedPage }) {
  const s = page.sections;
  const heroImage = s.hero?.image;
  return (
    <PageFrame breadcrumbs={breadcrumbs.company('Research & Development', '/research-and-development/')}>
      <PageIntro
        eyebrow={page.eyebrow}
        title={page.title}
        lead={page.lead}
        actions={s.hero?.actions}
        aside={hasImage(heroImage) && heroImage ? <ResponsiveImage id={heroImage} alt="" sizes="(min-width: 1024px) 40vw, 100vw" priority /> : undefined}
      />
      <Section id="overview" title={s.overview?.title} tight>
        <div className={styles.stack}>
          <div className={styles.prose}>
            {(s.overview?.paragraphs ?? []).map((p) => (
              <Paragraphs key={p} text={p} />
            ))}
          </div>
          <SectionPlaceholder section={s.overview} />
          <div className={styles.cards2}>
            <div className={styles.stack}>
              <h3>{s.strength?.title}</h3>
              <CheckList items={s.strength?.list ?? []} />
            </div>
            <div className={styles.stack}>
              <h3>{s.focus?.title}</h3>
              <CheckList items={s.focus?.list ?? []} />
            </div>
          </div>
        </div>
      </Section>
      <Section id="plant" title={s.plant?.title} intro={s.plant?.text ? <p>{s.plant.text}</p> : null} tone="surface" tight>
        <Gallery images={s.plant?.items ?? []} columns={4} />
      </Section>
      <Section id="technologies" title={s.technologies?.title} intro={s.technologies?.text ? <p>{s.technologies.text}</p> : null} tight className={styles.anchorSection}>
        <CapabilityChips items={s.technologies?.list ?? []} label="Core reaction technologies" />
      </Section>
      <Section id="scale-up" title={s.scaleup?.title} intro={s.scaleup?.text ? <p>{s.scaleup.text}</p> : null} tone="surface" tight>
        <div className={styles.stack}>
          <ProcessSteps steps={s.scaleup?.items ?? []} />
          {s.scaleup?.note ? <h3>{s.scaleup.note}</h3> : null}
          <CheckList items={s.scaleup?.list ?? []} />
          <SectionPlaceholder section={s.scaleup} />
        </div>
      </Section>
      <Section id="labs" title={s.labs?.title} intro={s.labs?.text ? <p>{s.labs.text}</p> : null} tight>
        <TileBoard tiles={getTilesByKind('market')} variant="mini" label="Application-focused labs by market" />
      </Section>
      <Section id="compliance" title={s.compliance?.title} intro={s.compliance?.text ? <p>{s.compliance.text}</p> : null} tone="surface" tight>
        <div className={styles.stack}>
          <CertBadges items={publishedCertBadges()} href="/certificate/" />
          {s.compliance?.action ? (
            <TextLink href={s.compliance.action.href} arrow>
              {s.compliance.action.label}
            </TextLink>
          ) : null}
          <SectionPlaceholder section={s.compliance} />
        </div>
      </Section>
      <Section id="why" title={s.why?.title} intro={s.why?.text ? <p>{s.why.text}</p> : null} tight>
        <FeatureGrid items={s.why?.items ?? []} columns={3} />
      </Section>
      {s.closing?.title && s.closing.action ? (
        <Section tight>
          <CtaInline text={s.closing.title} sub={(s.closing.paragraphs ?? []).join(' ')} action={s.closing.action} />
        </Section>
      ) : null}
    </PageFrame>
  );
}
