import styles from './product-name-list.module.css';

/** Product names as plain text in columns (no product pages in phase 1). */
export function ProductNameList({ names, label }: { names: string[]; label?: string }) {
  if (names.length === 0) return null;
  return (
    <ul className={styles.list} aria-label={label}>
      {names.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  );
}
