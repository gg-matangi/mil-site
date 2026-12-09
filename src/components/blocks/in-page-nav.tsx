import styles from './in-page-nav.module.css';

/** "On this page" chips linking to section anchors. Scrolls sideways on small screens. */
export function InPageNav({ items, label = 'On this page' }: { items: { id: string; label: string }[]; label?: string }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={label} className={styles.nav}>
      <div className="container">
        <p className={`eyebrow ${styles.label}`}>{label}</p>
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id}>
              <a className={styles.link} href={`#${item.id}`}>
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
