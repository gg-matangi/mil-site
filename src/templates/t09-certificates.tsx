import { CertBadges } from '@/components/blocks/cert-badges';
import { CertificateCard } from '@/components/blocks/certificate-card';
import { CheckList } from '@/components/blocks/check-list';
import { PageIntro } from '@/components/blocks/page-intro';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { getCertifications, type LoadedPage } from '@/lib/content';
import { breadcrumbs } from '@/lib/relations';
import { isHidden, LinkRow, SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/** t09-certificates: published certificates as download cards. Unconfirmed ones are not listed. */
export function CertificatesTemplate({ page }: { page: LoadedPage }) {
  const s = page.sections;
  const data = getCertifications();
  const published = data.certificates.filter((c) => c.publish);
  const memberships = data.memberships.filter((m) => m.publish);
  return (
    <PageFrame breadcrumbs={breadcrumbs.company('Quality & Certifications', '/certificate/')}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead}>
        <SectionPlaceholder section={s.intro} />
      </PageIntro>
      <Section id="certificates" title={s.certificates?.title} intro={s.certificates?.text ? <p>{s.certificates.text}</p> : null} tight>
        <div className={styles.stack}>
          <ul className={`${styles.cards2} ${styles.plainList}`}>
            {published.map((c) => (
              <li key={c.id}>
                <CertificateCard name={c.name} standard={c.standard} issuer={c.issuer} validity={c.validity} file={c.file} sizeKb={c.sizeKb} />
              </li>
            ))}
          </ul>
          {s.archive?.text ? <p className="small muted">{s.archive.text}</p> : null}
        </div>
      </Section>
      <Section id="quality" title={s.quality?.title} tone="surface" tight>
        <CheckList items={s.quality?.list ?? []} />
      </Section>
      {memberships.length || !isHidden(s.memberships) ? (
        <Section id="memberships" title={s.memberships?.title} tight>
          <div className={styles.stack}>
            <CertBadges items={memberships.map((m) => ({ label: m.name }))} variant="list" label="Memberships and ratings" />
            <SectionPlaceholder section={s.memberships} />
          </div>
        </Section>
      ) : null}
      <Section tight>
        <LinkRow items={s.links?.items} />
      </Section>
    </PageFrame>
  );
}
