import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import type { SectionAction } from '@/lib/content-schemas';
import styles from './home-hero.module.css';

/** Home hero. The H1 is plain text and is the page's LCP element; the stage is decoration beside it. */
export function HomeHero({
  eyebrow,
  title,
  lead,
  actions = [],
  stage,
}: {
  eyebrow?: string;
  title: string;
  lead?: string;
  actions?: SectionAction[];
  stage?: ReactNode;
}) {
  return (
    <div className={styles.hero}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.copy}>
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1 className={styles.title}>{title}</h1>
          {lead ? <p className="lead">{lead}</p> : null}
          {actions.length ? (
            <div className={styles.actions}>
              {actions.map((a) => (
                <ButtonLink key={a.href} href={a.href} variant={a.variant ?? 'primary'} icon={a.variant === 'secondary' ? undefined : 'arrow-right'}>
                  {a.label}
                </ButtonLink>
              ))}
            </div>
          ) : null}
        </div>
        {stage}
      </div>
    </div>
  );
}
