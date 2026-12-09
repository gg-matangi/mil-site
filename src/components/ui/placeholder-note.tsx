import { showPlaceholders } from '@/lib/content';
import styles from './placeholder-note.module.css';

/**
 * Visible "PLACEHOLDER" box for content the owner still has to supply (plan/08 §7).
 * Shown in dev/preview; omitted from production HTML unless SHOW_PLACEHOLDERS=true.
 */
export function PlaceholderNote({ id, label, ownerAction }: { id: string; label?: string; ownerAction: string }) {
  if (!showPlaceholders()) return null;
  return (
    <aside className={styles.note} data-placeholder-id={id}>
      <span className={styles.label}>PLACEHOLDER {id}</span>
      <span>
        {label ? <strong>{label}: </strong> : null}
        {ownerAction}
      </span>
    </aside>
  );
}
