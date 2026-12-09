import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { InfrastructureTemplate } from '@/templates/t08-infrastructure';

const SLUG = 'capability';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/capability/', noindex: page.noindex });
}

export default function Page() {
  return <InfrastructureTemplate page={getPage(SLUG)} path="/capability/" crumb="Capability & Infrastructure" />;
}
