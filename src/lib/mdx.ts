// Markdown/MDX -> React element, compiled at build time (server only).
// Bodies are compiled as plain Markdown (`format: 'md'`): imported WordPress posts and legal text
// never need JSX, and Markdown mode cannot break on a stray "<" or "{" in chemical names.
import { evaluate } from '@mdx-js/mdx';
import type { ComponentType, ReactNode } from 'react';
import * as runtime from 'react/jsx-runtime';
import remarkGfm from 'remark-gfm';

export type MdxComponents = Record<string, ComponentType<Record<string, unknown>> | string>;

const cache = new Map<string, Promise<ComponentType<{ components?: MdxComponents }>>>();

export async function compileMarkdown(source: string): Promise<ComponentType<{ components?: MdxComponents }>> {
  let pending = cache.get(source);
  if (!pending) {
    pending = evaluate(source, {
      ...runtime,
      format: 'md',
      remarkPlugins: [remarkGfm],
    }).then((mod) => mod.default as ComponentType<{ components?: MdxComponents }>);
    cache.set(source, pending);
  }
  return pending;
}

/** Shifts Markdown headings so the body starts at H2 (the page template owns the H1). */
export function normaliseHeadings(source: string): string {
  const levels = [...source.matchAll(/^(#{1,6})\s/gm)].map((m) => m[1]!.length);
  if (levels.length === 0) return source;
  const shift = Math.max(0, 2 - Math.min(...levels));
  if (shift === 0) return source;
  return source.replace(/^(#{1,6})(\s)/gm, (_, hashes: string, space: string) => '#'.repeat(Math.min(6, hashes.length + shift)) + space);
}

/** H2 headings of a Markdown body with the ids used for the auto table of contents. */
export function extractH2(source: string): { id: string; text: string }[] {
  return [...source.matchAll(/^##\s+(.+)$/gm)].map((m) => {
    const text = m[1]!.trim();
    return { id: slugify(text), text };
  });
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export type { ReactNode };
