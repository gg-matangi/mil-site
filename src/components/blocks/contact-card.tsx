import { Icon } from '@/components/ui/icon';
import styles from './contact-card.module.css';

/** Department or contact with tel:/mailto: links whose visible text is the number or address. */
export function ContactCard({
  label,
  phone,
  email,
}: {
  label: string;
  phone?: { e164: string; display: string };
  email?: string;
}) {
  return (
    <div className={styles.card}>
      <p className={styles.label}>{label}</p>
      {phone ? (
        <a className={styles.link} href={`tel:${phone.e164}`}>
          <Icon name="phone" size={18} />
          <span>
            <span className="visually-hidden">{label}: </span>
            {phone.display}
          </span>
        </a>
      ) : null}
      {email ? (
        <a className={styles.link} href={`mailto:${email}`}>
          <Icon name="mail" size={18} />
          <span>{email}</span>
        </a>
      ) : null}
    </div>
  );
}
