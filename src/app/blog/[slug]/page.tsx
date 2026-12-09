import { notFound } from 'next/navigation';
import { buildMetadata } from '@/components/seo/build-metadata';
import { getImage } from '@/lib/images';
import { getPost, getPosts } from '@/lib/content';
import { BlogPostTemplate } from '@/templates/t13-blog-post';

// Every page is prerendered at build time; unknown slugs are 404 (no on-demand rendering).
export const dynamicParams = false;

export function generateStaticParams() {
  return getPosts().map((item) => ({ slug: item.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const item = getPost((await params).slug);
  if (!item) return {};
  return buildMetadata({ ...item.seo, path: `/blog/${item.slug}/`, type: 'article', publishedTime: item.date, modifiedTime: item.updated, image: getImage(item.image)?.fallback.src });
}

export default async function Page({ params }: Props) {
  const item = getPost((await params).slug);
  if (!item) notFound();
  return <BlogPostTemplate post={item} />;
}
