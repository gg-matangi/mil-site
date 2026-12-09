import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { LegalTemplate } from '@/templates/t15-legal';

const SLUG = 'privacy-policy';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/privacy-policy/', noindex: page.noindex });
}

export default function Page() {
  return <LegalTemplate page={getPage(SLUG)} path="/privacy-policy/" showTools />;
}
