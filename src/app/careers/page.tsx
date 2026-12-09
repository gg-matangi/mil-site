import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { CareersTemplate } from '@/templates/t11-careers';

const SLUG = 'careers';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/careers/', noindex: page.noindex });
}

export default function Page() {
  return <CareersTemplate page={getPage(SLUG)} />;
}
