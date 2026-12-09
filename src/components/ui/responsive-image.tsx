import clsx from 'clsx';
import { getImage, srcSet } from '@/lib/images';
import styles from './responsive-image.module.css';

/**
 * <picture> with AVIF/WebP sources and a JPEG/PNG fallback from the image manifest.
 * Explicit width/height (no layout shift), lazy unless `priority`. Never upscaled: the largest
 * generated width equals the source width.
 */
export function ResponsiveImage({
  id,
  sizes = '100vw',
  priority = false,
  alt,
  className,
  plain = false,
}: {
  id: string;
  sizes?: string;
  priority?: boolean;
  /** Overrides the manifest alt text. Pass "" for a decorative image. */
  alt?: string;
  className?: string;
  plain?: boolean;
}) {
  const image = getImage(id);
  if (!image) return null;
  return (
    <picture className={styles.picture}>
      {image.avif.length ? <source type="image/avif" srcSet={srcSet(image.avif)} sizes={sizes} /> : null}
      {image.webp.length ? <source type="image/webp" srcSet={srcSet(image.webp)} sizes={sizes} /> : null}
      <img
        className={clsx(styles.image, plain && styles.plain, className)}
        src={image.fallback.src}
        width={image.width}
        height={image.height}
        alt={alt ?? image.alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        {...(priority ? { fetchPriority: 'high' as const } : {})}
      />
    </picture>
  );
}
