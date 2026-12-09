'use client';

import type { ReactNode } from 'react';
import { useBoardTile } from '@/hooks/use-board-tile';

/** The <ul> of a board with the delegated store handlers attached (the only client part). */
export function BoardList({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  const handlers = useBoardTile();
  return (
    <ul role="list" aria-label={label} className={className} data-board {...handlers}>
      {children}
    </ul>
  );
}
