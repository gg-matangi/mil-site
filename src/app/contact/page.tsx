import { buildMetadata } from '@/components/seo/build-metadata';
import { ButtonLink } from '@/components/ui/button';
import { getContacts, getPage } from '@/lib/content';
import { ContactTemplate } from '@/templates/t14-contact';

const SLUG = 'contact';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/contact/' });
}

export default function Page() {
  const general = getContacts().emails.find((e) => e.id === 'general');
  // The enquiry form replaces this fallback in milestone M5.
  const form = general ? (
    <ButtonLink href={`mailto:${general.address}`} variant="primary">
      Write to {general.address}
    </ButtonLink>
  ) : null;
  return <ContactTemplate page={getPage(SLUG)} form={form} />;
}
