import { memo } from 'react';
import { COUNTRIES } from '@/lib/enquiry-fields';
import styles from './forms.module.css';

/**
 * Native, labelled country select (the old site's was unlabelled). Values are ISO 3166-1 alpha-2.
 * Memoised: its 249 options are not re-rendered while the visitor types in other fields.
 */
export const CountrySelect = memo(function CountrySelect({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <select
      id={id}
      name="country"
      className={styles.control}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      autoComplete="country"
      required
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
    >
      <option value="">Select a country</option>
      {COUNTRIES.map((c) => (
        <option key={c.code} value={c.code}>
          {c.name}
        </option>
      ))}
    </select>
  );
});
