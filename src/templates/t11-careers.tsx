import { ContactCard } from '@/components/blocks/contact-card';
import { CtaInline } from '@/components/blocks/cta-inline';
import { FeatureGrid } from '@/components/blocks/feature-grid';
import { PageIntro } from '@/components/blocks/page-intro';
import { SplitFeature } from '@/components/blocks/split-feature';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { getContacts, type LoadedPage } from '@/lib/content';
import { breadcrumbs } from '@/lib/relations';
import { SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/** t11-careers: benefits, link to the external openings page, CV contact. */
export function CareersTemplate({ page }: { page: LoadedPage }) {
  const s = page.sections;
  const contacts = getContacts();
  const hr = contacts.phones.find((p) => p.id === 'hr');
  const careers = contacts.emails.find((e) => e.id === 'careers');
  return (
    <PageFrame breadcrumbs={breadcrumbs.company('Careers', '/careers/')}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead} />
      <Section id="benefits" title={s.benefits?.title} tight>
        <FeatureGrid items={s.benefits?.items ?? []} columns={5} />
      </Section>
      {s.openings?.action ? (
        <Section id="openings" tone="surface" tight>
          <div className={styles.stack}>
            <CtaInline text={s.openings.title ?? 'Current openings'} sub={s.openings.text} action={s.openings.action} icon="external-link" />
            <SectionPlaceholder section={s.openings} />
          </div>
        </Section>
      ) : null}
      <Section id="cv" title={s.cv?.title} intro={s.cv?.text ? <p>{s.cv.text}</p> : null} tight>
        <div className={styles.cards2}>
          {careers ? <ContactCard label="Careers e-mail" email={careers.address} /> : null}
          {hr ? <ContactCard label={hr.department} phone={{ e164: hr.e164, display: hr.display }} /> : null}
        </div>
      </Section>
      {s.life?.title ? (
        <Section tone="surface" tight>
          <SplitFeature eyebrow={s.life.eyebrow} title={s.life.title} text={s.life.text} image={s.life.image} headingLevel="h2" />
        </Section>
      ) : null}
    </PageFrame>
  );
}
