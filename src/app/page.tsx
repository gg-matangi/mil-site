import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { HomeTemplate } from '@/templates/t01-home';

export function generateMetadata() {
  const page = getPage('home');
  return buildMetadata({ ...page.seo, path: '/' });
}

export default function HomePage() {
  return <HomeTemplate page={getPage('home')} />;
}
