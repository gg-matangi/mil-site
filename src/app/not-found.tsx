import type { Metadata } from 'next';
import { fullTitle } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { NotFoundTemplate } from '@/templates/t16-not-found';

export function generateMetadata(): Metadata {
  const page = getPage('not-found');
  return { title: { absolute: fullTitle(page.seo) }, robots: { index: false, follow: true } };
}

export default function NotFound() {
  return <NotFoundTemplate page={getPage('not-found')} />;
}
