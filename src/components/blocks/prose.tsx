import type { ComponentPropsWithoutRef } from 'react';
import { AppLink } from '@/components/ui/app-link';
import { compileMarkdown, normaliseHeadings, slugify, type MdxComponents } from '@/lib/mdx';
import styles from './prose.module.css';

function textOf(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node && typeof node === 'object' && 'props' in node) return textOf((node as { props: { children?: unknown } }).props.children);
  return '';
}

const components = {
  // Headings get stable ids so the auto table of contents can link to them.
  h2: (props: ComponentPropsWithoutRef<'h2'>) => <h2 id={slugify(textOf(props.children))} {...props} />,
  a: ({ href = '', children }: ComponentPropsWithoutRef<'a'>) => <AppLink href={href}>{children}</AppLink>,
  // Wide tables scroll inside their own keyboard-focusable region.
  table: (props: ComponentPropsWithoutRef<'table'>) => (
    <div className="table-scroll" role="region" aria-label="Table" tabIndex={0}>
      <table {...props} />
    </div>
  ),
  // Images are not migrated inside article bodies (plan/08 §4).
  img: () => null,
} as unknown as MdxComponents;

/** Typographic wrapper for long-form Markdown (blog posts, legal pages). Server component. */
export async function Prose({ source }: { source: string }) {
  if (!source.trim()) return null;
  const Content = await compileMarkdown(normaliseHeadings(source));
  return (
    <div className={styles.prose}>
      <Content components={components} />
    </div>
  );
}
