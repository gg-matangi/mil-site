import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { BlogIndexTemplate } from '@/templates/t12-blog-index';

const SLUG = 'blog-index';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/blog/', noindex: page.noindex });
}

export default function Page() {
  return <BlogIndexTemplate page={getPage(SLUG)} />;
}
