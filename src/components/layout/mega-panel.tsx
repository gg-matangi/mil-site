import type { ReactNode } from 'react';
import styles from './site-header.module.css';

/** Disclosure panel under the header (≥ 1024 px). Opened by its button, never by hover alone. */
export function MegaPanel({
  id,
  labelledBy,
  open,
  children,
}: {
  id: string;
  labelledBy: string;
  open: boolean;
  children: ReactNode;
}) {
  return (
    <div id={id} role="region" aria-labelledby={labelledBy} className={styles.panel} hidden={!open}>
      <div className={`container ${styles.panelInner}`}>{children}</div>
    </div>
  );
}
