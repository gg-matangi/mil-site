import clsx from 'clsx';
import { AppLink } from '@/components/ui/app-link';
import { Icon } from '@/components/ui/icon';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import { hasImage } from '@/lib/images';
import styles from './feature-grid.module.css';

export type FeatureItem = { title?: string; text?: string; image?: string; href?: string; linkLabel?: string };

/**
 * Cards. A card with `href` is clickable as a whole through one stretched link on its title
 * (no nested links). Images are decorative (the title carries the meaning).
 */
export function FeatureGrid({
  items,
  columns = 3,
  imageSize = 'cover',
  headingLevel = 'h3',
}: {
  items: FeatureItem[];
  columns?: 2 | 3 | 4 | 5;
  imageSize?: 'cover' | 'small';
  headingLevel?: 'h3' | 'h4';
}) {
  if (items.length === 0) return null;
  const Heading = headingLevel;
  const colClass = columns === 3 ? styles.cols3 : columns === 4 ? styles.cols4 : columns === 5 ? styles.cols5 : undefined;
  return (
    <ul className={clsx(styles.grid, colClass)}>
      {items.map((item, i) => (
        <li key={item.title ?? i}>
          <div className={clsx(styles.card, item.href && styles.linked, imageSize === 'small' && styles.small)}>
            {hasImage(item.image) && item.image ? (
              <div className={styles.media}>
                <ResponsiveImage id={item.image} alt="" plain sizes={imageSize === 'small' ? '96px' : '(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw'} />
              </div>
            ) : (
              <span />
            )}
            <div className={styles.body}>
              {item.title ? (
                <Heading className={styles.title}>
                  {item.href ? (
                    <AppLink href={item.href} className={styles.link}>
                      {item.title}
                    </AppLink>
                  ) : (
                    item.title
                  )}
                </Heading>
              ) : null}
              {item.text ? <p className={styles.text}>{item.text}</p> : null}
              {item.href && item.linkLabel ? (
                <span className={styles.more} aria-hidden="true">
                  {item.linkLabel}
                  <Icon name="arrow-right" size={16} />
                </span>
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
