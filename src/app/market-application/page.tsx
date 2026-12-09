import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { BoardHubTemplate } from '@/templates/t03-board-hub';

const SLUG = 'markets-hub';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/market-application/', noindex: page.noindex });
}

export default function Page() {
  return <BoardHubTemplate page={getPage(SLUG)} kind="markets" />;
}
