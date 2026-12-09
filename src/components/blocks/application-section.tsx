import { TextLink } from '@/components/ui/text-link';
import { Paragraphs } from './paragraphs';
import { ProductNameList } from './product-name-list';
import styles from './application-section.module.css';

/**
 * One application of a market (an old sub-page folded into the market page): H2, intro, product
 * names and an enquiry link. Old slugs that differ from the clean anchor get an empty alias anchor
 * so redirects from the old URLs still land on this section.
 */
export function ApplicationSection({
  id,
  aliasIds = [],
  title,
  intro,
  products,
  ctaHref,
}: {
  id: string;
  aliasIds?: string[];
  title: string;
  intro: string;
  products: string[];
  ctaHref: string;
}) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <div className={styles.head}>
        {aliasIds.map((alias) => (
          <span key={alias} id={alias} className={styles.alias} />
        ))}
        <h2 id={`${id}-title`} className={styles.title}>
          {title}
        </h2>
        <div className={styles.intro}>
          <Paragraphs text={intro} />
        </div>
        <TextLink href={ctaHref} arrow>
          Enquire about {title}
        </TextLink>
      </div>
      <div>
        <p className={styles.productsTitle} id={`${id}-products`}>
          Products ({products.length})
        </p>
        <ProductNameList names={products} label={`${title} products`} />
      </div>
    </section>
  );
}
