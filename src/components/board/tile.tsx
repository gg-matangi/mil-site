import clsx from 'clsx';
import type { CSSProperties, ReactNode } from 'react';
import { AppLink } from '@/components/ui/app-link';
import { Icon } from '@/components/ui/icon';
import type { TileData } from '@/lib/content-schemas';
import { hueColors } from '@/lib/hues';
import styles from './tile.module.css';

export type TileVariant = 'home' | 'large' | 'compact' | 'mini';

/**
 * One board tile: a real link. Number and symbol are decorative (aria-hidden); the accessible name
 * is the title plus the description. Interaction state is pure CSS; the board container forwards
 * hover/focus/press to the board store using the data attributes below.
 */
export function Tile({ tile, variant, icon }: { tile: TileData; variant: TileVariant; icon?: ReactNode }) {
  const { tint, deep, ink } = hueColors(tile.hue);
  const mini = variant === 'mini';
  const featured = tile.featured && variant === 'home';
  const style = { '--tile-tint': tint, '--tile-deep': deep, '--tile-ink': ink } as CSSProperties;
  return (
    <AppLink
      href={tile.href}
      className={clsx(
        styles.tile,
        mini && styles.mini,
        featured && styles.featured,
        variant === 'large' && styles.large,
        tile.number !== null && !mini && styles.hasNumber,
      )}
      style={style}
      data-tile-id={tile.id}
      data-tile-deep={deep}
      data-tile-tint={tint}
    >
      {mini ? (
        <>
          <span className={styles.symbol} aria-hidden="true">
            {tile.symbol}
          </span>
          <span className={styles.title}>{tile.title}</span>
        </>
      ) : (
        <>
          <span className={styles.header} aria-hidden="true">
            <span className={styles.symbol}>{tile.symbol}</span>
            {tile.number !== null ? <span className={styles.number}>{String(tile.number).padStart(2, '0')}</span> : null}
          </span>
          {icon ? (
            <span className={styles.icon} aria-hidden="true">
              {icon}
            </span>
          ) : (
            <span />
          )}
          <span className={styles.body}>
            <span className={styles.title}>{tile.title}</span>
            {tile.description ? (
              <>
                <span className="visually-hidden">, </span>
                <span className={styles.desc}>{tile.description}</span>
              </>
            ) : null}
          </span>
          <Icon name="arrow-right" size={20} className={styles.arrow} />
        </>
      )}
    </AppLink>
  );
}
