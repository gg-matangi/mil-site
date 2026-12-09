import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { ProductsOverviewTemplate } from '@/templates/t02-products-overview';

const SLUG = 'products-overview';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/product/', noindex: page.noindex });
}

export default function Page() {
  return <ProductsOverviewTemplate page={getPage(SLUG)} />;
}
