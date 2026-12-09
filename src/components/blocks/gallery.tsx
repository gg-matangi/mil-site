import clsx from 'clsx';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import { hasImage } from '@/lib/images';
import styles from './gallery.module.css';

/**
 * Captioned photo grid (no lightbox in phase 1). `native` shows low-resolution photos at their own
 * size instead of stretching them (the old site's ETP photos are 264 px wide).
 */
export function Gallery({
  images,
  columns = 3,
  native = false,
}: {
  images: { image?: string; caption?: string }[];
  columns?: 3 | 4;
  native?: boolean;
}) {
  const items = images.filter((i) => hasImage(i.image));
  if (items.length === 0) return null;
  return (
    <ul className={clsx(styles.grid, columns === 4 && styles.cols4, native && styles.native)}>
      {items.map((item) => (
        <li key={item.image}>
          <figure className={styles.figure}>
            <div className={styles.media}>
              <ResponsiveImage id={item.image!} alt={item.caption ?? ''} plain sizes={native ? '264px' : '(min-width: 768px) 33vw, 50vw'} />
            </div>
            {item.caption ? <figcaption className={styles.caption}>{item.caption}</figcaption> : null}
          </figure>
        </li>
      ))}
    </ul>
  );
}
