import type { ReactNode } from 'react';
import styles from './timeline.module.css';

export function Timeline({ items }: { items: { year: string; text: string; extra?: ReactNode }[] }) {
  if (items.length === 0) return null;
  return (
    <ol className={styles.list}>
      {items.map((item, i) => (
        <li key={`${item.year}-${i}`} className={styles.item}>
          <span className={styles.year}>{item.year}</span>
          <div className={styles.text}>
            <p>{item.text}</p>
            {item.extra}
          </div>
        </li>
      ))}
    </ol>
  );
}
