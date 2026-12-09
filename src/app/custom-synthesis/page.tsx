import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { CustomSynthesisTemplate } from '@/templates/t06-custom-synthesis';

const SLUG = 'custom-synthesis';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/custom-synthesis/', noindex: page.noindex });
}

export default function Page() {
  return <CustomSynthesisTemplate page={getPage(SLUG)} />;
}
