import { Icon } from '@/components/ui/icon';
import styles from './document-link.module.css';

export function formatSize(sizeKb: number): string {
  return sizeKb >= 1000 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${Math.round(sizeKb)} KB`;
}

/** Download link whose text says what it is and how big: "Download ISO 9001:2015 (PDF, 216 KB)". */
export function DocumentLink({ label, file, sizeKb }: { label: string; file: string; sizeKb?: number | null }) {
  return (
    <a className={styles.link} href={file} download>
      <Icon name="download" size={20} />
      <span>
        {label} <span className={styles.size}>(PDF{sizeKb ? `, ${formatSize(sizeKb)}` : ''})</span>
      </span>
    </a>
  );
}
