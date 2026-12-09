'use client';

import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Icon } from '@/components/ui/icon';
import styles from './site-header.module.css';

const FOCUSABLE = 'a[href], button:not([disabled]), summary, input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Full-height menu sheet for < 1024 px: a modal dialog with a focus trap. Esc and the close button
 * close it and focus returns to the trigger. Page scroll is locked without layout shift
 * (html has scrollbar-gutter: stable).
 */
export function MobileMenu({
  open,
  onClose,
  triggerRef,
  children,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    if (open) {
      wasOpen.current = true;
      root.style.overflow = 'hidden';
      closeRef.current?.focus();
    } else if (wasOpen.current) {
      wasOpen.current = false;
      root.style.overflow = '';
      triggerRef.current?.focus();
    }
    return () => {
      root.style.overflow = '';
    };
  }, [open, triggerRef]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <div
      ref={dialogRef}
      id="mobile-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className={styles.sheet}
      hidden={!open}
      onClick={(event) => {
        // Following a link inside the menu closes it.
        if (event.target instanceof Element && event.target.closest('a[href]')) onClose();
      }}
    >
      <div className={styles.sheetBar}>
        <span className={styles.sheetTitle}>Menu</span>
        <button ref={closeRef} type="button" className={styles.iconButton} onClick={onClose}>
          <Icon name="close" />
          <span>Close</span>
        </button>
      </div>
      <div className={styles.sheetBody}>{children}</div>
    </div>
  );
}
