import { AppLink } from '@/components/ui/app-link';
import styles from './link-index.module.css';

export type LinkGroup = { title?: string; href?: string; links: { label: string; href: string }[] };

/** Text navigation that mirrors a board: every destination is reachable as a plain link. */
export function LinkIndex({ groups, headingLevel = 'h3' }: { groups: LinkGroup[]; headingLevel?: 'h3' | 'h4' }) {
  const Heading = headingLevel;
  if (groups.length === 1 && !groups[0]!.title) {
    return (
      <ul className={`${styles.list} ${styles.flat}`}>
        {groups[0]!.links.map((l) => (
          <li key={l.href}>
            <AppLink href={l.href}>{l.label}</AppLink>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className={styles.index}>
      {groups.map((group) => (
        <div key={group.title} className={styles.group}>
          {group.title ? (
            <Heading className={styles.title}>{group.href ? <AppLink href={group.href}>{group.title}</AppLink> : group.title}</Heading>
          ) : null}
          <ul className={styles.list}>
            {group.links.map((l) => (
              <li key={l.href}>
                <AppLink href={l.href}>{l.label}</AppLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
