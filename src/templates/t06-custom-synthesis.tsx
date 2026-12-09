import { CapabilityChips } from '@/components/blocks/capability-chips';
import { CheckList } from '@/components/blocks/check-list';
import { InfoPanel } from '@/components/blocks/info-panel';
import { PageIntro } from '@/components/blocks/page-intro';
import { Paragraphs } from '@/components/blocks/paragraphs';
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

/** t06-custom-synthesis: attributes, business model, reaction capabilities, equipment and utilities. */
export function CustomSynthesisTemplate({ page }: { page: LoadedPage }) {
  const s = page.sections;
  return (
    <PageFrame breadcrumbs={breadcrumbs.top('Custom Synthesis', '/custom-synthesis/')}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead} actions={s.hero?.actions} />
      <Section id="attributes" title={s.attributes?.title} intro={s.attributes?.text ? <p>{s.attributes.text}</p> : null} tight>
        <CheckList items={s.attributes?.list ?? []} columns />
      </Section>
      {s.model ? (
        <Section id="business-model" title={s.model.title} tone="surface" tight>
          <div className={styles.stack}>
            {hasImage(s.model.image) && s.model.image ? (
              <figure className={styles.figure}>
                <ResponsiveImage id={s.model.image} alt={s.model.imageAlt ?? ''} sizes="(min-width: 900px) 810px, 100vw" />
              </figure>
            ) : null}
            <SectionPlaceholder section={s.model} />
          </div>
        </Section>
      ) : null}
      <Section id="reactions" title={s.reactions?.title} tight>
        <div className={styles.stack}>
          <CapabilityChips items={[...(s.reactions?.list ?? []), ...(s.reactions?.note ? [s.reactions.note] : [])]} label="Reaction capabilities" />
          {s.reactions?.action ? (
            <TextLink href={s.reactions.action.href} arrow>
              {s.reactions.action.label}
            </TextLink>
          ) : null}
        </div>
      </Section>
      <Section id="infrastructure" title={s.infrastructure?.title} intro={s.infrastructure?.text ? <p>{s.infrastructure.text}</p> : null} tone="surface" tight>
        <div className={styles.stack}>
          {(s.infrastructure?.tables ?? []).map((t) => (
            <SpecTable key={t.caption} caption={t.caption} columns={t.columns} rows={t.rows} numericColumns={[0, t.columns.length - 1]} note={s.infrastructure?.note} />
          ))}
          <SectionPlaceholder section={s.infrastructure} />
        </div>
      </Section>
      {s.rd ? (
        <Section id="rd-facility" title={s.rd.title} tight>
          <div className={styles.stack}>
            <div className={styles.prose}>
              {(s.rd.paragraphs ?? []).map((p) => (
                <Paragraphs key={p} text={p} />
              ))}
            </div>
            {s.rd.table ? <SpecTable caption={s.rd.table.caption} columns={s.rd.table.columns} rows={s.rd.table.rows} numericColumns={[0, 2]} /> : null}
            {s.rd.action ? (
              <TextLink href={s.rd.action.href} arrow>
                {s.rd.action.label}
              </TextLink>
            ) : null}
          </div>
        </Section>
      ) : null}
      <Section tone="surface" tight>
        <div className={styles.stack}>
          {s.nda?.title ? <InfoPanel title={s.nda.title} text={s.nda.text} action={s.nda.action} /> : null}
          <LinkRow items={s.links?.items} />
        </div>
      </Section>
    </PageFrame>
  );
}
