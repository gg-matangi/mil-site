import { ButtonLink } from '@/components/ui/button';
import type { IconName } from '@/components/ui/icon';
import styles from './cta-inline.module.css';

export function CtaInline({
  text,
  sub,
  action,
  icon = 'arrow-right',
}: {
  text: string;
  sub?: string;
  action: { label: string; href: string };
  icon?: IconName;
}) {
  return (
    <div className={styles.cta}>
      <div>
        <p className={styles.text}>{text}</p>
        {sub ? <p className={styles.sub}>{sub}</p> : null}
      </div>
      <ButtonLink href={action.href} variant="primary" icon={icon}>
        {action.label}
      </ButtonLink>
    </div>
  );
}
