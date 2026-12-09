import type { ReactNode } from 'react';
import { TextLink } from '@/components/ui/text-link';
import { PlaceholderNote } from '@/components/ui/placeholder-note';
import { showPlaceholders } from '@/lib/content';
import type { PageSection, SectionItem } from '@/lib/content-schemas';
import styles from './templates.module.css';

/** PLACEHOLDER note of a content section (dev/preview only). */
export function SectionPlaceholder({ section }: { section?: PageSection }) {
  if (!section?.placeholder || !section.ownerAction) return null;
  return <PlaceholderNote id={section.placeholder} label={section.title} ownerAction={section.ownerAction} />;
}

/** True when a section must be left out of the public site until the owner supplies its content. */
export function isHidden(section?: PageSection): boolean {
  return !section || (Boolean(section.hideUntilSupplied) && !showPlaceholders());
}

/** Row of cross-links at the end of a page. */
export function LinkRow({ items, label = 'Related pages' }: { items?: SectionItem[]; label?: string }) {
  const links = (items ?? []).filter((i) => i.title && i.href);
  if (links.length === 0) return null;
  return (
    <nav aria-label={label}>
      <ul className={styles.linkRow}>
        {links.map((i) => (
          <li key={i.href}>
            <TextLink href={i.href!} arrow>
              {i.title}
            </TextLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Stack({ children, large = false }: { children: ReactNode; large?: boolean }) {
  return <div className={large ? styles.stackLarge : styles.stack}>{children}</div>;
}
