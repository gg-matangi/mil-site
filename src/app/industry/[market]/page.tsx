import { notFound } from 'next/navigation';
import { buildMetadata } from '@/components/seo/build-metadata';
import { getImage } from '@/lib/images';
import { getMarket, getMarkets } from '@/lib/content';
import { MarketTemplate } from '@/templates/t04-market';

// Every page is prerendered at build time; unknown slugs are 404 (no on-demand rendering).
export const dynamicParams = false;

export function generateStaticParams() {
  return getMarkets().map((item) => ({ market: item.slug }));
}

type Props = { params: Promise<{ market: string }> };

export async function generateMetadata({ params }: Props) {
  const item = getMarket((await params).market);
  if (!item) return {};
  return buildMetadata({ ...item.seo, path: `/industry/${item.slug}/`, image: getImage(`markets/${item.slug}`)?.fallback.src });
}

export default async function Page({ params }: Props) {
  const item = getMarket((await params).market);
  if (!item) notFound();
  return <MarketTemplate market={item} />;
}
