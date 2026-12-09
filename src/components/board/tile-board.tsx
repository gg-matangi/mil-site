import clsx from 'clsx';
import type { TileData } from '@/lib/content-schemas';
import { BoardList } from './board-list';
import { MarketIcon } from './market-icon';
import { Tile, type TileVariant } from './tile';
import styles from './tile-board.module.css';

/**
 * Reaction board: a list of real links laid out with CSS Grid. Works without JavaScript; with it,
 * hover/focus/press also drive the page accent and the 3D character through the board store.
 */
export function TileBoard({
  tiles,
  variant,
  label,
  className,
}: {
  tiles: TileData[];
  variant: TileVariant;
  /** Accessible name of the list, e.g. "Markets". */
  label: string;
  className?: string;
}) {
  if (tiles.length === 0) return null;
  return (
    <BoardList label={label} className={clsx(styles.board, styles[variant], className)}>
      {tiles.map((tile) => (
        <li
          key={tile.id}
          className={styles.item}
          {...(tile.featured && variant === 'home' ? { 'data-featured': '' } : {})}
        >
          <Tile
            tile={tile}
            variant={variant}
            icon={tile.icon && variant !== 'mini' ? <MarketIcon name={tile.icon} /> : undefined}
          />
        </li>
      ))}
    </BoardList>
  );
}
