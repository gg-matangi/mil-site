import type { CSSProperties, ReactNode } from 'react';
import { JsonLd } from '@/components/seo/json-ld';
import { breadcrumbSchema } from '@/components/seo/schema';
import { Breadcrumbs, type Crumb } from './breadcrumbs';

/**
 * Shared page frame used by every template: breadcrumbs (not on home) + <main id="main">.
 * The header, CTA band and footer come from the root layout.
 */
export function PageFrame({
  breadcrumbs,
  accent,
  children,
}: {
  breadcrumbs?: Crumb[];
  /** Page hue for market/chemistry pages: initial --accent without JavaScript. */
  accent?: { accent: string; tint: string };
  children: ReactNode;
}) {
  const style = accent ? ({ '--accent': accent.accent, '--accent-tint': accent.tint } as CSSProperties) : undefined;
  return (
    <>
      {breadcrumbs && breadcrumbs.length > 1 ? (
        <>
          <Breadcrumbs items={breadcrumbs} />
          <JsonLd data={breadcrumbSchema(breadcrumbs)} />
        </>
      ) : null}
      <main id="main" tabIndex={-1} style={style}>
        {children}
      </main>
    </>
  );
}
