'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppLink } from '@/components/ui/app-link';

/** Link that marks itself with aria-current="page" when it points at the current route. */
export function NavLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const pathname = usePathname();
  const normalise = (p: string) => (p.endsWith('/') ? p : `${p}/`);
  const current = normalise(pathname ?? '') === normalise(href.split('#')[0] ?? '');
  return (
    <AppLink href={href} className={className} aria-current={current ? 'page' : undefined}>
      {children}
    </AppLink>
  );
}
