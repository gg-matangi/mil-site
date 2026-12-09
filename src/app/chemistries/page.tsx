import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { BoardHubTemplate } from '@/templates/t03-board-hub';

const SLUG = 'chemistries-hub';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/chemistries/', noindex: page.noindex });
}

export default function Page() {
  return <BoardHubTemplate page={getPage(SLUG)} kind="chemistries" />;
}
