import styles from './numbered-benefits.module.css';

/** Benefits as an ordered list; the 01–05 numbers come from CSS counters. */
export function NumberedBenefits({ items }: { items: { title: string; text: string }[] }) {
  if (items.length === 0) return null;
  return (
    <ol className={styles.list}>
      {items.map((item) => (
        <li key={item.title} className={styles.item}>
          <h3 className={styles.title}>{item.title}</h3>
          <p className={styles.text}>{item.text}</p>
        </li>
      ))}
    </ol>
  );
}
