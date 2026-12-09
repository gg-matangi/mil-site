import { FAMILY_HUES, FAMILY_NAMES, type FAMILY_SLUGS } from '@/lib/content-schemas';
import { hueColors } from '@/lib/hues';
import styles from './family-legend.module.css';

type FamilySlug = (typeof FAMILY_SLUGS)[number];

/** Periodic-table style key: one in-page link per chemistry family, with its colour and count. */
export function FamilyLegend({ families }: { families: { slug: FamilySlug; count: number }[] }) {
  return (
    <nav aria-label="Chemistry families">
      <ul className={styles.legend}>
        {families.map((f) => (
          <li key={f.slug}>
            <a className={styles.link} href={`#${f.slug}`}>
              <span className={styles.swatch} style={{ background: hueColors(FAMILY_HUES[f.slug]).deep }} aria-hidden="true" />
              {FAMILY_NAMES[f.slug]}
              <span className={styles.count}>
                {f.count}
                <span className="visually-hidden"> chemistries</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
