import type { ReactNode } from 'react';
import { CertBadges } from '@/components/blocks/cert-badges';
import { AppLink } from '@/components/ui/app-link';
import { PlaceholderNote } from '@/components/ui/placeholder-note';
import { getCertifications, getContacts, getMarkets, getNavigation } from '@/lib/content';
import { FAMILY_NAMES } from '@/lib/content-schemas';
import { getImage } from '@/lib/images';
import styles from './site-footer.module.css';

/** Badges for the certificates the owner has cleared for publication (D-14 defaults). */
export function publishedCertBadges() {
  return getCertifications()
    .certificates.filter((c) => c.publish)
    .flatMap((c) => c.badges.map((label) => ({ label, validity: c.validity })));
}

export function SiteFooter({ cookieSettings }: { cookieSettings?: ReactNode }) {
  const nav = getNavigation();
  const contacts = getContacts();
  const markets = getMarkets();
  const logo = getImage('brand/matangi-logo');
  const departmentPhones = contacts.phones.filter((p) => p.group === 'department');
  const general = contacts.emails.find((e) => e.id === 'general');

  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.top}>
          <div className={styles.columns}>
            <nav aria-label="Markets">
              <h2 className={styles.heading}>Markets</h2>
              <ul className={styles.links}>
                {markets.map((m) => (
                  <li key={m.slug}>
                    <AppLink href={`/industry/${m.slug}/`}>{m.title}</AppLink>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Chemistries">
              <h2 className={styles.heading}>Chemistries</h2>
              <ul className={styles.links}>
                <li>
                  <AppLink href="/chemistries/">All chemistries</AppLink>
                </li>
                {nav.footer.chemistryFamilies.map((slug) => (
                  <li key={slug}>
                    <AppLink href={`/chemistries/#${slug}`}>{FAMILY_NAMES[slug as keyof typeof FAMILY_NAMES] ?? slug}</AppLink>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Company">
              <h2 className={styles.heading}>Company</h2>
              <ul className={styles.links}>
                {nav.footer.company.map((link) => (
                  <li key={link.href}>
                    <AppLink href={link.href}>{link.label}</AppLink>
                  </li>
                ))}
              </ul>
            </nav>
            <div className={styles.contact}>
              <div>
                <h2 className={styles.heading}>Contact</h2>
                <ul className={styles.addresses}>
                  {contacts.locations.map((loc) => (
                    <li key={loc.id}>
                      <address>
                        <span className={styles.addressLabel}>{loc.label}</span>
                        {loc.addressLines.map((line) => (
                          <span key={line}>
                            {line}
                            <br />
                          </span>
                        ))}
                      </address>
                    </li>
                  ))}
                </ul>
              </div>
              <ul className={styles.phones} aria-label="Phone lines by department">
                {departmentPhones.map((p) => (
                  <li key={p.id}>
                    <a href={`tel:${p.e164}`} data-phone={p.id}>
                      <span className={styles.dept}>{p.department}:</span> <span className={styles.number}>{p.display}</span>
                    </a>
                  </li>
                ))}
                {general ? (
                  <li>
                    <a href={`mailto:${general.address}`}>
                      <span className={styles.dept}>E-mail:</span> <span className={styles.number}>{general.address}</span>
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
          </div>
        </div>
        <div className={styles.certRow}>
          <h2 className={styles.heading}>Certifications</h2>
          <CertBadges items={publishedCertBadges()} href="/certificate/" onBand />
        </div>
        <div className={styles.legal}>
          {logo ? (
            <span className={styles.logoChip}>
              <img src={logo.fallback.src} width={logo.width} height={logo.height} alt="Matangi Industries" loading="lazy" decoding="async" />
            </span>
          ) : null}
          <span>© {new Date().getFullYear()} Matangi Industries</span>
          <ul>
            {nav.footer.legal.map((link) => (
              <li key={link.href}>
                <AppLink href={link.href}>{link.label}</AppLink>
              </li>
            ))}
            {cookieSettings ? <li>{cookieSettings}</li> : null}
          </ul>
        </div>
        <PlaceholderNote id="PH-01" label="Legal name" ownerAction="Confirm the official legal name (LLP or Private Limited) to show after the © line." />
        <PlaceholderNote id="PH-16" label="Social profiles" ownerAction="Supply the LinkedIn company page URL to add a link here and in the Organization schema." />
      </div>
    </footer>
  );
}
