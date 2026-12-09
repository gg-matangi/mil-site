import clsx from 'clsx';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { Paragraphs } from './paragraphs';
import styles from './info-panel.module.css';

export function InfoPanel({
  title,
  text,
  action,
  tone = 'paper',
  headingLevel = 'h2',
  children,
}: {
  title: string;
  text?: string;
  action?: { label: string; href: string };
  tone?: 'paper' | 'surface';
  headingLevel?: 'h2' | 'h3';
  children?: ReactNode;
}) {
  const Heading = headingLevel;
  return (
    <aside className={clsx(styles.panel, tone === 'surface' && styles.surface)}>
      <Heading className={styles.title}>{title}</Heading>
      {text ? (
        <div className={styles.text}>
          <Paragraphs text={text} />
        </div>
      ) : null}
      {children}
      {action ? (
        <ButtonLink href={action.href} variant="secondary" icon="arrow-right">
          {action.label}
        </ButtonLink>
      ) : null}
    </aside>
  );
}
