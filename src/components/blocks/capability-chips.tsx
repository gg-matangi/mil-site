import styles from './capability-chips.module.css';

/** A list of capabilities shown as chips. They are text, not buttons. */
export function CapabilityChips({ items, label }: { items: string[]; label?: string }) {
  if (items.length === 0) return null;
  return (
    <ul className={styles.list} aria-label={label}>
      {items.map((item) => (
        <li key={item} className={styles.chip}>
          {item}
        </li>
      ))}
    </ul>
  );
}
