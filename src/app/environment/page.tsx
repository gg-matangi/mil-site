import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { InfrastructureTemplate } from '@/templates/t08-infrastructure';

const SLUG = 'environment';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/environment/', noindex: page.noindex });
}

export default function Page() {
  return <InfrastructureTemplate page={getPage(SLUG)} path="/environment/" crumb="Environment, Health & Safety" />;
}
