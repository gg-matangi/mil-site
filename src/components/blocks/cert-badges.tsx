import clsx from 'clsx';
import { AppLink } from '@/components/ui/app-link';
import styles from './cert-badges.module.css';

export type CertBadge = { label: string; validity?: string | null };

/**
 * Certifications as text badges (no third-party certifier logos by default: plan/08 §6).
 * With `href` every badge links to the certificates page.
 */
export function CertBadges({
  items,
  variant = 'strip',
  href,
  onBand = false,
  label = 'Certifications',
}: {
  items: CertBadge[];
  variant?: 'strip' | 'list';
  href?: string;
  onBand?: boolean;
  label?: string;
}) {
  if (items.length === 0) return null;
  return (
    <ul aria-label={label} className={clsx(styles.list, variant === 'list' && styles.listVariant, onBand && styles.onBand)}>
      {items.map((item) => {
        const inner = (
          <>
            <span>{item.label}</span>
            {item.validity ? (
              <span className={styles.validity}>
                <span className="visually-hidden">valid </span>
                {item.validity}
              </span>
            ) : null}
          </>
        );
        return (
          <li key={item.label}>
            {href ? (
              <AppLink href={href} className={styles.badge}>
                {inner}
              </AppLink>
            ) : (
              <span className={styles.badge}>{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
