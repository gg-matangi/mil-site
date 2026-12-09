import { ButtonLink } from '@/components/ui/button';
import styles from './cta-band.module.css';

/** Closing call to action on every page. Default wording is verbatim from the old site's footer. */
export function CtaBand({
  title = "Let's get started!",
  text = 'If you are looking for bulk chemical manufacturer, supplier & exporter',
  cta = { label: 'Send your requirement', href: '/contact/' },
}: {
  title?: string;
  text?: string;
  cta?: { label: string; href: string };
}) {
  return (
    <section className={styles.band} aria-labelledby="cta-band-title">
      <div className={`container ${styles.inner}`}>
        <div>
          <h2 id="cta-band-title" className={styles.title}>
            {title}
          </h2>
          <p className={styles.text}>{text}</p>
        </div>
        <ButtonLink href={cta.href} variant="cta" icon="arrow-right">
          {cta.label}
        </ButtonLink>
      </div>
    </section>
  );
}
