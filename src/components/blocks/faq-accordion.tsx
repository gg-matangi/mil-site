import { Icon } from '@/components/ui/icon';
import { Paragraphs } from './paragraphs';
import styles from './faq-accordion.module.css';

/**
 * FAQs with native <details>/<summary>: keyboard operable and readable without JavaScript.
 * The page template emits the matching FAQPage JSON-LD from the same data.
 */
export function FaqAccordion({ items }: { items: { q: string; a: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div className={styles.list} data-faq>
      {items.map((item) => (
        <details key={item.q} className={styles.item}>
          <summary className={styles.question}>
            <span data-faq-question>{item.q}</span>
            <Icon name="chevron-down" size={20} className={styles.chevron} />
          </summary>
          <div className={styles.answer} data-faq-answer>
            <Paragraphs text={item.a} />
          </div>
        </details>
      ))}
    </div>
  );
}
