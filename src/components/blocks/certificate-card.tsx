import { Icon } from '@/components/ui/icon';
import { PlaceholderNote } from '@/components/ui/placeholder-note';
import { DocumentLink } from './document-link';
import styles from './certificate-card.module.css';

/** One published certificate: name, standard, issuer and validity where known, PDF download. */
export function CertificateCard({
  name,
  standard,
  issuer,
  validity,
  file,
  sizeKb,
}: {
  name: string;
  standard?: string;
  issuer?: string | null;
  validity?: string | null;
  file?: string | null;
  sizeKb?: number | null;
}) {
  return (
    <div className={styles.card}>
      <span className={styles.icon} aria-hidden="true">
        <Icon name="document" size={28} />
      </span>
      <div className={styles.body}>
        <h3 className={styles.name}>{name}</h3>
        <dl className={styles.meta}>
          {standard ? (
            <div>
              <dt>Scope:</dt>
              <dd>{standard}</dd>
            </div>
          ) : null}
          {issuer ? (
            <div>
              <dt>Issued by:</dt>
              <dd>{issuer}</dd>
            </div>
          ) : null}
          {validity ? (
            <div>
              <dt>Valid:</dt>
              <dd>{validity}</dd>
            </div>
          ) : null}
        </dl>
        {!issuer || !validity ? (
          <PlaceholderNote id="PH-04" ownerAction={`Supply ${[!issuer && 'the issuing body', !validity && 'the validity dates'].filter(Boolean).join(' and ')} for ${name}.`} />
        ) : null}
        {file ? <DocumentLink label={`Download ${name}`} file={file} sizeKb={sizeKb} /> : null}
      </div>
    </div>
  );
}
