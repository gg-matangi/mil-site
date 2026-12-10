import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import styles from './forms.module.css';

/**
 * Label + hint + control + error for one field. The label is always visible; "required" and
 * "optional" are written as text; the error is tied to the control with aria-describedby.
 */
export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  /** The control. Give it id={id}, aria-describedby={describedBy(id, hint, error)} and aria-invalid. */
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label} <span className={styles.tag}>({required ? 'required' : 'optional'})</span>
      </label>
      {hint ? (
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      ) : null}
      {children}
      <FieldError id={id} error={error} />
    </div>
  );
}

export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <span id={`${id}-error`} className={styles.error}>
      <Icon name="alert-circle" size={18} />
      <span>
        <span className="visually-hidden">Error: </span>
        {error}
      </span>
    </span>
  );
}

export function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}
