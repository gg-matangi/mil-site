import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { ResearchTemplate } from '@/templates/t07-research-and-development';

const SLUG = 'research-and-development';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/research-and-development/', noindex: page.noindex });
}

export default function Page() {
  return <ResearchTemplate page={getPage(SLUG)} />;
}
