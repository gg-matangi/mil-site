import { AppLink } from '@/components/ui/app-link';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import { hasImage } from '@/lib/images';
import styles from './post-cards.module.css';

export type PostCard = { slug: string; title: string; date: string; excerpt: string; categories: string[]; image?: string | null };

export function formatDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Blog post cards. The heading link is the only link in a card. */
export function PostCards({ posts, limit, headingLevel = 'h3' }: { posts: PostCard[]; limit?: number; headingLevel?: 'h2' | 'h3' }) {
  const shown = limit ? posts.slice(0, limit) : posts;
  if (shown.length === 0) return null;
  const Heading = headingLevel;
  return (
    <ul className={styles.list} data-post-list>
      {shown.map((post) => (
        <li key={post.slug} data-post data-topics={post.categories.join('|')}>
          <article className={styles.card}>
            {hasImage(post.image) && post.image ? (
              <div className={styles.media}>
                <ResponsiveImage id={post.image} alt="" plain sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
              </div>
            ) : (
              <span />
            )}
            <div className={styles.body}>
              <p className={styles.meta}>
                <time dateTime={post.date.slice(0, 10)}>{formatDate(post.date)}</time>
                {post.categories.length ? <span>{post.categories.slice(0, 2).join(' · ')}</span> : null}
              </p>
              <Heading className={styles.title}>
                <AppLink href={`/blog/${post.slug}/`} className={styles.link}>
                  {post.title}
                </AppLink>
              </Heading>
              <p className={styles.excerpt}>{post.excerpt}</p>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}
