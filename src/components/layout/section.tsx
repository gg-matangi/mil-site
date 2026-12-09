import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Container } from './container';
import styles from './section.module.css';

/**
 * Page section. With a `title` it renders an H2 (with the brand rule) and labels the <section>.
 */
export function Section({
  id,
  title,
  intro,
  tone = 'paper',
  width = 'default',
  tight = false,
  headingId,
  className,
  children,
}: {
  id?: string;
  title?: string;
  intro?: ReactNode;
  tone?: 'paper' | 'surface' | 'band';
  width?: 'prose' | 'default' | 'wide';
  tight?: boolean;
  headingId?: string;
  className?: string;
  children: ReactNode;
}) {
  const hId = title ? (headingId ?? (id ? `${id}-title` : undefined)) : undefined;
  return (
    <section
      id={id}
      aria-labelledby={hId}
      className={clsx(styles.section, tight && styles.tight, tone === 'surface' && styles.surface, tone === 'band' && styles.band, className)}
    >
      <Container width={width}>
        {title ? (
          <div className={styles.header}>
            <h2 id={hId} className="rule-heading">
              {title}
            </h2>
            {intro ? <div className={styles.intro}>{intro}</div> : null}
          </div>
        ) : null}
        {children}
      </Container>
    </section>
  );
}
