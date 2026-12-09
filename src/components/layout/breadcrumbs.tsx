import { AppLink } from '@/components/ui/app-link';
import styles from './breadcrumbs.module.css';

export type Crumb = { label: string; href: string };

/** Home › Hub › Page. The last item is the current page (not a link). */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  if (items.length < 2) return null;
  return (
    <nav aria-label="Breadcrumb" className={styles.nav} data-breadcrumbs>
      <div className="container">
        <ol className={styles.list}>
          {items.map((item, i) => {
            const last = i === items.length - 1;
            return (
              <li key={`${item.href}-${i}`} className={styles.item}>
                {last ? (
                  <span className={styles.current} aria-current="page">
                    {item.label}
                  </span>
                ) : (
                  <AppLink className={styles.link} href={item.href}>
                    {item.label}
                  </AppLink>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
