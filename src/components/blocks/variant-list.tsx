import clsx from 'clsx';
import styles from './variant-list.module.css';

/** Product variants of a chemistry: name + one-line description, as a description list. */
export function VariantList({ items }: { items: { name: string; description: string }[] }) {
  if (items.length === 0) return null;
  return (
    <dl className={clsx(styles.list, items.length > 12 && styles.dense)}>
      {items.map((item, i) => (
        <div key={`${item.name}-${i}`} className={styles.row}>
          <dt className={styles.name}>{item.name}</dt>
          {item.description ? <dd className={styles.desc}>{item.description}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
