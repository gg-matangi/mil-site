import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { CertificatesTemplate } from '@/templates/t09-certificates';

const SLUG = 'certificates';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/certificate/', noindex: page.noindex });
}

export default function Page() {
  return <CertificatesTemplate page={getPage(SLUG)} />;
}
