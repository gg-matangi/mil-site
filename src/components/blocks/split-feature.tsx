import clsx from 'clsx';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import { hasImage } from '@/lib/images';
import { Paragraphs } from './paragraphs';
import styles from './split-feature.module.css';

export function SplitFeature({
  eyebrow,
  title,
  text,
  image,
  imageAlt,
  action,
  reverse = false,
  headingLevel = 'h3',
  children,
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  /** Image manifest id. Decorative unless `imageAlt` is given. */
  image?: string;
  imageAlt?: string;
  action?: { label: string; href: string };
  reverse?: boolean;
  headingLevel?: 'h2' | 'h3';
  children?: ReactNode;
}) {
  const Heading = headingLevel;
  const withImage = hasImage(image);
  return (
    <div className={clsx(styles.feature, withImage && styles.withImage, reverse && styles.reverse)}>
      <div className={styles.copy}>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <Heading className={styles.title}>{title}</Heading>
        {text ? (
          <div className={styles.text}>
            <Paragraphs text={text} />
          </div>
        ) : null}
        {children}
        {action ? (
          <ButtonLink href={action.href} variant="secondary" icon="arrow-right">
            {action.label}
          </ButtonLink>
        ) : null}
      </div>
      {withImage && image ? (
        <div className={styles.media}>
          <ResponsiveImage id={image} alt={imageAlt ?? ''} sizes="(min-width: 768px) 45vw, 100vw" />
        </div>
      ) : null}
    </div>
  );
}
