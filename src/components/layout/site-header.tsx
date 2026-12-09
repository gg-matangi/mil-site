import { TileBoard } from '@/components/board/tile-board';
import { Icon } from '@/components/ui/icon';
import { TextLink } from '@/components/ui/text-link';
import { getContacts, getFamilies, getNavigation, getTilesByKind } from '@/lib/content';
import { FAMILY_HUES, FAMILY_NAMES } from '@/lib/content-schemas';
import { hueColors } from '@/lib/hues';
import { getImage } from '@/lib/images';
import { AppLink } from '@/components/ui/app-link';
import { HeaderShell, type HeaderEntry } from './header-shell';
import { NavLink } from './nav-link';
import styles from './site-header.module.css';

function Logo() {
  const logo = getImage('brand/matangi-logo');
  if (!logo) return null;
  return (
    <AppLink href="/" className={styles.logo} aria-label="Matangi Industries — home">
      {/* Raster logo at <= 190 px until the owner supplies a vector (PH-17 / D-15). */}
      <picture>
        {logo.avif.length ? <source type="image/avif" srcSet={logo.avif.map((v) => `${v.src} ${v.width}w`).join(', ')} sizes="190px" /> : null}
        {logo.webp.length ? <source type="image/webp" srcSet={logo.webp.map((v) => `${v.src} ${v.width}w`).join(', ')} sizes="190px" /> : null}
        <img src={logo.fallback.src} width={logo.width} height={logo.height} alt="Matangi Industries" decoding="async" />
      </picture>
    </AppLink>
  );
}

function FamilyColumns({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? undefined : styles.families}>
      {getFamilies().map(({ slug, chemistries }) => (
        <div key={slug}>
          <p className={styles.familyTitle}>
            <span className={styles.swatch} style={{ background: hueColors(FAMILY_HUES[slug]).deep }} aria-hidden="true" />
            {FAMILY_NAMES[slug]}
          </p>
          <ul className={styles.linkList}>
            {chemistries.map((c) => (
              <li key={c.slug}>
                <NavLink href={`/chemistry/${c.slug}/`} className={styles.panelLink}>
                  {c.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * Site header: logo, main navigation with three disclosure panels (Markets tiles, Chemistries by
 * family, Company), the enquiry button, and the mobile menu. Content is rendered here on the
 * server; HeaderShell adds the open/close behaviour.
 */
export function SiteHeader() {
  const nav = getNavigation();
  const marketTiles = getTilesByKind('market');
  const phones = getContacts().phones.filter((p) => p.group === 'department');
  const [customSynthesis, insights] = nav.header.direct;

  const marketsPanel = (
    <>
      <TileBoard tiles={marketTiles} variant="mini" label="Markets" className={styles.marketsGrid} />
      <div className={styles.panelFooter}>
        <TextLink href="/market-application/" arrow>
          All markets
        </TextLink>
      </div>
    </>
  );
  const chemistriesPanel = (
    <>
      <FamilyColumns />
      <div className={styles.panelFooter}>
        <TextLink href="/chemistries/" arrow>
          All chemistries
        </TextLink>
      </div>
    </>
  );
  const companyPanel = (
    <ul className={styles.companyGrid}>
      {nav.header.company.map((link) => (
        <li key={link.href}>
          <NavLink href={link.href} className={styles.panelLink}>
            {link.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );

  const entries: HeaderEntry[] = [
    { type: 'panel', id: 'markets', label: 'Markets', content: marketsPanel },
    { type: 'panel', id: 'chemistries', label: 'Chemistries', content: chemistriesPanel },
    ...(customSynthesis ? [{ type: 'link' as const, ...customSynthesis }] : []),
    { type: 'panel', id: 'company', label: 'Company', content: companyPanel },
    ...(insights ? [{ type: 'link' as const, ...insights }] : []),
  ];

  const mobileMenu = (
    <>
      <details className={styles.accordion}>
        <summary>
          Markets
          <Icon name="chevron-down" className={styles.chevron} />
        </summary>
        <div className={styles.accordionBody}>
          <TileBoard tiles={marketTiles} variant="mini" label="Markets" />
          <TextLink href="/market-application/" arrow>
            All markets
          </TextLink>
        </div>
      </details>
      <details className={styles.accordion}>
        <summary>
          Chemistries
          <Icon name="chevron-down" className={styles.chevron} />
        </summary>
        <div className={styles.accordionBody}>
          <FamilyColumns compact />
          <TextLink href="/chemistries/" arrow>
            All chemistries
          </TextLink>
        </div>
      </details>
      <details className={styles.accordion}>
        <summary>
          Company
          <Icon name="chevron-down" className={styles.chevron} />
        </summary>
        <div className={styles.accordionBody}>
          <ul className={styles.sheetLinks}>
            {nav.header.company.map((link) => (
              <li key={link.href}>
                <NavLink href={link.href} className={styles.panelLink}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </details>
      {nav.header.direct.map((link) => (
        <NavLink key={link.href} href={link.href} className={styles.sheetLink}>
          {link.label}
        </NavLink>
      ))}
      <NavLink href={nav.hubs.contact?.href ?? '/contact/'} className={styles.sheetLink}>
        Contact
      </NavLink>
      <ul className={styles.phones} aria-label="Phone lines">
        {phones.map((p) => (
          <li key={p.id}>
            <a className={styles.phoneLink} href={`tel:${p.e164}`}>
              <span>{p.department}</span>
              <span>{p.display}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );

  return <HeaderShell logo={<Logo />} entries={entries} cta={nav.header.cta} compactCta={nav.header.compactCta} mobileMenu={mobileMenu} />;
}
