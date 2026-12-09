import { notFound } from 'next/navigation';
import { buildMetadata } from '@/components/seo/build-metadata';
import { getChemistry, getChemistries } from '@/lib/content';
import { ChemistryTemplate } from '@/templates/t05-chemistry';

// Every page is prerendered at build time; unknown slugs are 404 (no on-demand rendering).
export const dynamicParams = false;

export function generateStaticParams() {
  return getChemistries().map((item) => ({ chemistry: item.slug }));
}

type Props = { params: Promise<{ chemistry: string }> };

export async function generateMetadata({ params }: Props) {
  const item = getChemistry((await params).chemistry);
  if (!item) return {};
  return buildMetadata({ ...item.seo, path: `/chemistry/${item.slug}/` });
}

export default async function Page({ params }: Props) {
  const item = getChemistry((await params).chemistry);
  if (!item) notFound();
  return <ChemistryTemplate chemistry={item} />;
}
