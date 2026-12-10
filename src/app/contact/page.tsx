import { EnquiryForm } from '@/components/forms/enquiry-form';
import { buildMetadata } from '@/components/seo/build-metadata';
import { getContacts, getPage } from '@/lib/content';
import { IS_VERCEL_PRODUCTION } from '@/lib/site-url';
import { ContactTemplate } from '@/templates/t14-contact';

const SLUG = 'contact';
/** Cloudflare's published always-pass test site key: used when no key is configured outside production. */
const TURNSTILE_TEST_SITE_KEY = '1x00000000000000000000AA';

export function generateMetadata() {
  const page = getPage(SLUG);
  return buildMetadata({ ...page.seo, path: '/contact/' });
}

export default function Page() {
  const page = getPage(SLUG);
  const general = getContacts().emails.find((e) => e.id === 'general');
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || (IS_VERCEL_PRODUCTION ? '' : TURNSTILE_TEST_SITE_KEY);
  return (
    <ContactTemplate
      page={page}
      form={<EnquiryForm turnstileSiteKey={siteKey} generalEmail={general?.address ?? 'info@matangiindustries.com'} nextText={page.sections.next?.text} />}
    />
  );
}
