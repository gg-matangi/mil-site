import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { AboutTemplate } from '@/templates/t10-about';

const SLUG = 'about';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/about/', noindex: page.noindex });
}

export default function Page() {
  return <AboutTemplate page={getPage(SLUG)} />;
}
