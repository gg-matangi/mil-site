import { FeatureGrid } from '@/components/blocks/feature-grid';
import { LocationList } from '@/components/blocks/location-list';
import { PageIntro } from '@/components/blocks/page-intro';
import { Quote } from '@/components/blocks/quote';
import { Timeline } from '@/components/blocks/timeline';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { TextLink } from '@/components/ui/text-link';
import { getContacts, type LoadedPage } from '@/lib/content';
import { breadcrumbs } from '@/lib/relations';
import { isHidden, LinkRow, SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/** t10-about: story as a timeline, mission, values, locations. Leadership stays hidden until supplied. */
export function AboutTemplate({ page }: { page: LoadedPage }) {
  const s = page.sections;
  return (
    <PageFrame breadcrumbs={breadcrumbs.company('About', '/about/')}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead} />
      <Section id="story" title={s.story?.title} tight>
        <div className={styles.stack}>
          <Timeline items={(s.story?.items ?? []).map((i) => ({ year: i.year ?? '', text: i.text ?? '' }))} />
          <SectionPlaceholder section={s.story} />
        </div>
      </Section>
      {s.mission?.text ? (
        <Section id="mission" title={s.mission.title} tone="surface" tight>
          <Quote text={s.mission.text} />
        </Section>
      ) : null}
      <Section id="values" title={s.values?.title} tight>
        <FeatureGrid items={s.values?.items ?? []} columns={5} imageSize="small" />
      </Section>
      {s.quality?.text ? (
        <Section id="quality" title={s.quality.title} tone="surface" tight>
          <div className={styles.stack}>
            <p className="prose-measure">{s.quality.text}</p>
            {s.quality.action ? (
              <TextLink href={s.quality.action.href} arrow>
                {s.quality.action.label}
              </TextLink>
            ) : null}
          </div>
        </Section>
      ) : null}
      {!isHidden(s.leadership) ? (
        <Section id="leadership" title={s.leadership?.title} tight>
          <SectionPlaceholder section={s.leadership} />
        </Section>
      ) : null}
      <Section id="locations" title={s.locations?.title} tight>
        <LocationList locations={getContacts().locations} />
      </Section>
      <Section tone="surface" tight>
        <LinkRow items={s.links?.items} />
      </Section>
    </PageFrame>
  );
}
