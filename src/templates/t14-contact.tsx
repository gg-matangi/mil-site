import type { ReactNode } from 'react';
import { ContactCard } from '@/components/blocks/contact-card';
import { LocationList } from '@/components/blocks/location-list';
import { PageIntro } from '@/components/blocks/page-intro';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { getContacts, type LoadedPage } from '@/lib/content';
import { breadcrumbs } from '@/lib/relations';
import { isHidden, LinkRow, SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/**
 * t14-contact: enquiry form + department contacts + locations (Maps links, no embedded map).
 * Variant "thank-you" is the noindex confirmation page used when the form is posted without JS.
 */
export function ContactTemplate({ page, variant = 'contact', form }: { page: LoadedPage; variant?: 'contact' | 'thank-you'; form?: ReactNode }) {
  const s = page.sections;
  const contacts = getContacts();

  if (variant === 'thank-you') {
    return (
      <PageFrame breadcrumbs={breadcrumbs.contactChild('Thank you', '/contact/thank-you/')}>
        <PageIntro eyebrow={page.eyebrow} title={page.title} lead={s.next?.text}>
          <SectionPlaceholder section={s.next} />
        </PageIntro>
        <Section title={s.links?.title} tight>
          <LinkRow items={s.links?.items} label="Continue browsing" />
        </Section>
      </PageFrame>
    );
  }

  const general = contacts.emails.find((e) => e.id === 'general');
  return (
    <PageFrame breadcrumbs={breadcrumbs.top('Contact', '/contact/')}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead} />
      <Section tight>
        <div className={styles.twoCol}>
          <div className={styles.stack}>
            <h2 className="rule-heading">{s.form?.title ?? 'Send your requirement'}</h2>
            {form}
            {s.next?.text ? (
              <div className={styles.stack}>
                <h3>{s.next.title}</h3>
                <p className="muted">{s.next.text}</p>
                <SectionPlaceholder section={s.next} />
              </div>
            ) : null}
          </div>
          <div className={styles.stack}>
            <h2 className="rule-heading">{s.details?.title ?? 'Contact details'}</h2>
            {s.details?.text ? <p className="muted">{s.details.text}</p> : null}
            <div className={styles.contactList}>
              {contacts.phones
                .filter((p) => p.group === 'department')
                .map((p) => (
                  <ContactCard key={p.id} label={p.department} phone={{ e164: p.e164, display: p.display }} />
                ))}
              {general ? <ContactCard label={general.label} email={general.address} /> : null}
            </div>
            {!isHidden(s.hours) ? <SectionPlaceholder section={s.hours} /> : null}
            {!isHidden(s.whatsapp) ? <SectionPlaceholder section={s.whatsapp} /> : null}
          </div>
        </div>
      </Section>
      <Section id="locations" title={s.locations?.title} tone="surface" tight>
        <LocationList locations={contacts.locations} />
      </Section>
    </PageFrame>
  );
}
