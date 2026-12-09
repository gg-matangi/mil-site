import clsx from 'clsx';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import type { SectionAction } from '@/lib/content-schemas';
import { Paragraphs } from './paragraphs';
import styles from './page-intro.module.css';

/**
 * Top of every page except home: eyebrow, the page's only H1, optional subtitle, lead and actions.
 * The symbol chip (e.g. "Ag 01") is decorative.
 */
export function PageIntro({
  eyebrow,
  title,
  subtitle,
  lead,
  symbol,
  number,
  actions = [],
  aside,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  /** Plain text; blank lines separate paragraphs. */
  lead?: string;
  symbol?: string;
  number?: number | null;
  actions?: SectionAction[];
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={styles.intro}>
      <div className={clsx('container', styles.inner, aside && styles.withAside)}>
        <div className={styles.copy}>
          {eyebrow || symbol ? (
            <div className={styles.eyebrowRow}>
              {symbol ? (
                <span className={styles.chip} aria-hidden="true">
                  {symbol}
                  {number ? <small>{String(number).padStart(2, '0')}</small> : null}
                </span>
              ) : null}
              {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            </div>
          ) : null}
          <h1 className={styles.title}>{title}</h1>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          {lead ? (
            <div className={styles.lead}>
              <Paragraphs text={lead} />
            </div>
          ) : null}
          {children}
          {actions.length ? (
            <div className={styles.actions}>
              {actions.map((a) => (
                <ButtonLink key={a.href + a.label} href={a.href} variant={a.variant ?? 'primary'} icon={a.variant === 'secondary' ? undefined : 'arrow-right'}>
                  {a.label}
                </ButtonLink>
              ))}
            </div>
          ) : null}
        </div>
        {aside ? <div className={styles.aside}>{aside}</div> : null}
      </div>
    </div>
  );
}
