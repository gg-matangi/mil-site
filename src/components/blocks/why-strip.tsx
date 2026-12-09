import { AppLink } from '@/components/ui/app-link';
import styles from './why-strip.module.css';

// Three fixed links shown on market and chemistry pages (plan/04 §5.5). The one-line texts are
// taken from the old site's own wording on those pages.
const ITEMS = [
  {
    title: 'Custom Synthesis',
    href: '/custom-synthesis/',
    text: 'Organic custom synthesis and chemicals development under a non-disclosure agreement.',
  },
  {
    title: 'Capability & Infrastructure',
    href: '/capability/',
    text: 'Reactors, EO/PO storage, dryers and in-house testing laboratories.',
  },
  {
    title: 'Quality & Certifications',
    href: '/certificate/',
    text: 'ISO 9001:2015, ISO 14001:2015 and ISO 45001:2018; Halal and Kosher certificates to download.',
  },
];

export function WhyStrip() {
  return (
    <ul className={styles.list}>
      {ITEMS.map((item) => (
        <li key={item.href}>
          <div className={styles.card}>
            <h3 className={styles.title}>
              <AppLink href={item.href} className={styles.link}>
                {item.title}
              </AppLink>
            </h3>
            <p className={styles.text}>{item.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
