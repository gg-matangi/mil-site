import clsx from 'clsx';
import type { ReactNode } from 'react';

export function Container({
  width = 'default',
  className,
  children,
}: {
  width?: 'prose' | 'default' | 'wide';
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={clsx('container', width === 'prose' && 'container--prose', width === 'wide' && 'container--wide', className)}>
      {children}
    </div>
  );
}
