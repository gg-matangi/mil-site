import NextLink from 'next/link';
import type { AnchorHTMLAttributes, ReactNode, Ref } from 'react';

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  href: string;
  children: ReactNode;
  ref?: Ref<HTMLAnchorElement>;
};

export function isExternalHref(href: string): boolean {
  return /^(https?:)?\/\//.test(href);
}

/**
 * Internal paths use next/link (client-side navigation, no viewport prefetch: the pages are tiny
 * static files and 40+ tile/menu links would otherwise prefetch at once). Anything else (same-page
 * anchors, tel:, mailto:, files, external sites) is a plain anchor.
 */
export function AppLink({ href, children, ...rest }: Props) {
  const internalPage = href.startsWith('/') && !/\.[a-z0-9]{2,5}$/i.test(href.split('#')[0] ?? '');
  if (internalPage) {
    return (
      <NextLink href={href} prefetch={false} {...rest}>
        {children}
      </NextLink>
    );
  }
  const external = isExternalHref(href);
  return (
    <a href={href} {...(external ? { rel: 'noopener' } : {})} {...rest}>
      {children}
    </a>
  );
}
