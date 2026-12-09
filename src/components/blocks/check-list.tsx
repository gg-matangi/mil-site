import clsx from 'clsx';
import { Icon } from '@/components/ui/icon';
import styles from './check-list.module.css';

export function CheckList({ items, columns = false }: { items: string[]; columns?: boolean }) {
  if (items.length === 0) return null;
  return (
    <ul className={clsx(styles.list, columns && styles.columns)}>
      {items.map((item) => (
        <li key={item} className={styles.item}>
          <Icon name="check" size={20} className={styles.icon} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
