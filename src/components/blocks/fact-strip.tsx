import clsx from 'clsx';
import { showPlaceholders } from '@/lib/content';
import styles from './fact-strip.module.css';

export type FactItem = { id?: string; value: string; label: string; confirmed: boolean; note?: string };

/**
 * Key facts as a description list. Only facts marked `confirmed: true` are published. Unconfirmed
 * ones (contradictory numbers on the old site, owner decision D-06) are left out of production HTML
 * and shown with a PLACEHOLDER flag when SHOW_PLACEHOLDERS=true.
 */
export function FactStrip({ facts }: { facts: FactItem[] }) {
  const preview = showPlaceholders();
  const visible = facts.filter((f) => f.confirmed || (preview && f.value !== 'unconfirmed'));
  if (visible.length === 0) return null;
  return (
    <dl className={styles.strip}>
      {visible.map((fact) => (
        <div key={fact.id ?? fact.label} className={clsx(styles.fact, !fact.confirmed && styles.unconfirmed)}>
          <dt className={styles.label}>
            {fact.label}
            {!fact.confirmed ? <span className={styles.flag}> · PLACEHOLDER PH-01: owner to confirm</span> : null}
          </dt>
          <dd className={styles.value}>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
