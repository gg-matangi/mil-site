import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { buildMetadata } from '@/components/seo/build-metadata';

export const metadata = buildMetadata({
  title: 'Matangi Industries · Specialty & Performance Chemicals',
  absoluteTitle: true,
  description:
    'Indian manufacturer of surfactants, emulsifiers, ethoxylates and esters for 8 markets, and a custom synthesis (CDMO) partner since 1993. Send your requirement.',
  path: '/',
});

// Temporary home (M1): replaced by template t01-home in M2-07.
export default function HomePage() {
  return (
    <PageFrame>
      <Section>
        <h1>Our People Make the Chemistry Work</h1>
        <p className="lead">
          <a href="/market-application/">Markets we serve</a>
        </p>
      </Section>
    </PageFrame>
  );
}
