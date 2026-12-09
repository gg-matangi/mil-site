import { buildMetadata } from '@/components/seo/build-metadata';
import { getPage } from '@/lib/content';
import { ContactTemplate } from '@/templates/t14-contact';

const SLUG = 'contact-thank-you';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/contact/thank-you/', noindex: page.noindex });
}

export default function Page() {
  return <ContactTemplate page={getPage(SLUG)} variant="thank-you" />;
}
