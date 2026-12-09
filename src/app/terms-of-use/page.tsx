import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { LegalTemplate } from '@/templates/t15-legal';

const SLUG = 'terms-of-use';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/terms-of-use/', noindex: page.noindex });
}

export default function Page() {
  return <LegalTemplate page={getPage(SLUG)} path="/terms-of-use/" />;
}
