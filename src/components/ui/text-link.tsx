import clsx from 'clsx';
import type { ReactNode } from 'react';
import { AppLink, isExternalHref } from './app-link';
import { Icon } from './icon';
import styles from './text-link.module.css';

export function TextLink({
  href,
  external,
  arrow,
  children,
  className,
}: {
  href: string;
  external?: boolean;
  /** Standalone link with a trailing arrow and a 44 px target. */
  arrow?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const isExternal = external ?? isExternalHref(href);
  return (
    <AppLink href={href} className={clsx(styles.link, arrow && styles.standalone, className)}>
      {children}
      {arrow && !isExternal ? <Icon name="arrow-right" size={18} className={styles.arrow} /> : null}
      {isExternal ? (
        <>
          <Icon name="external-link" size={16} className={styles.external} />
          <span className="visually-hidden"> (opens external site)</span>
        </>
      ) : null}
    </AppLink>
  );
}
