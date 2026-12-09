import { CapabilityChips } from '@/components/blocks/capability-chips';
import { CheckList } from '@/components/blocks/check-list';
import { FactStrip } from '@/components/blocks/fact-strip';
import { Gallery } from '@/components/blocks/gallery';
import { PageIntro } from '@/components/blocks/page-intro';
import { ProcessSteps } from '@/components/blocks/process-steps';
import { SpecTable } from '@/components/blocks/spec-table';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import { TextLink } from '@/components/ui/text-link';
import type { LoadedPage } from '@/lib/content';
import { hasImage } from '@/lib/images';
import { breadcrumbs } from '@/lib/relations';
import { LinkRow, SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/** t08-infrastructure: shared by /capability/ and /environment/; each block renders only when the page has it. */
export function InfrastructureTemplate({ page, path, crumb }: { page: LoadedPage; path: string; crumb: string }) {
  const s = page.sections;
  const heroImage = s.hero?.image;
  const facts = (s.facts?.items ?? []).map((i, n) => ({ id: `fact-${n}`, value: i.value ?? '', label: i.text ? `${i.label}: ${i.text}` : (i.label ?? ''), confirmed: true }));
  return (
    <PageFrame breadcrumbs={breadcrumbs.company(crumb, path)}>
      <PageIntro
        eyebrow={page.eyebrow}
        title={page.title}
        lead={page.lead}
        aside={hasImage(heroImage) && heroImage ? <ResponsiveImage id={heroImage} alt="" sizes="(min-width: 1024px) 40vw, 100vw" priority /> : undefined}
      />
      {s.infrastructure?.title ? (
        <Section id="infrastructure" title={s.infrastructure.title} tight>
          <p className="prose-measure">{s.infrastructure.text}</p>
        </Section>
      ) : null}
      {facts.length ? (
        <Section id="facts" title={s.facts?.title} tone="surface" tight>
          <div className={styles.stack}>
            <FactStrip facts={facts} />
            <SectionPlaceholder section={s.facts} />
          </div>
        </Section>
      ) : null}
      {s.quality?.list ? (
        <Section id="quality" title={s.quality.title} tight>
          <div className={styles.stack}>
            <CheckList items={s.quality.list} />
            {s.quality.action ? (
              <TextLink href={s.quality.action.href} arrow>
                {s.quality.action.label}
              </TextLink>
            ) : null}
          </div>
        </Section>
      ) : null}
      {s.reactions?.list ? (
        <Section id="reactions" title={s.reactions.title} tone="surface" tight>
          <CapabilityChips items={s.reactions.list} label="Reaction capabilities" />
        </Section>
      ) : null}
      {s.equipment?.table ? (
        <Section id="equipment" title={s.equipment.title} tight>
          <div className={styles.stack}>
            <SpecTable caption={s.equipment.table.caption} columns={s.equipment.table.columns} rows={s.equipment.table.rows} numericColumns={[0, 4]} note={s.equipment.note} />
            <SectionPlaceholder section={s.equipment} />
          </div>
        </Section>
      ) : null}
      {s.gallery?.items ? (
        <Section id="gallery" title={s.gallery.title} tight>
          <div className={styles.stack}>
            <Gallery images={s.gallery.items} columns={4} native />
            <SectionPlaceholder section={s.gallery} />
          </div>
        </Section>
      ) : null}
      {s.etp?.items ? (
        <Section id="etp" title={s.etp.title} tone="surface" tight>
          <ProcessSteps steps={s.etp.items} />
        </Section>
      ) : null}
      <Section tight>
        <LinkRow items={s.links?.items} />
      </Section>
    </PageFrame>
  );
}
