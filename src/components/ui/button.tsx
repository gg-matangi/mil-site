import clsx from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { AppLink } from './app-link';
import { Icon, type IconName } from './icon';
import styles from './button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'cta';
type Common = { variant?: ButtonVariant; size?: 'default' | 'small'; icon?: IconName; children: ReactNode; className?: string };

function classes({ variant = 'primary', size = 'default', className }: Pick<Common, 'variant' | 'size' | 'className'>) {
  return clsx(styles.button, styles[variant], size === 'small' && styles.small, className);
}

export function Button({
  variant,
  size,
  icon,
  children,
  className,
  loading,
  type = 'button',
  ...rest
}: Common & { loading?: boolean } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'>) {
  return (
    <button type={type} className={classes({ variant, size, className })} aria-busy={loading || undefined} {...rest}>
      {children}
      {icon ? <Icon name={icon} size={20} className={styles.icon} /> : null}
    </button>
  );
}

export function ButtonLink({
  href,
  variant,
  size,
  icon,
  children,
  className,
  ...rest
}: Common & { href: string; 'aria-label'?: string; 'data-testid'?: string }) {
  return (
    <AppLink href={href} className={classes({ variant, size, className })} {...rest}>
      {children}
      {icon ? <Icon name={icon} size={20} className={styles.icon} /> : null}
    </AppLink>
  );
}
