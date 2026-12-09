import { CtaInline } from '@/components/blocks/cta-inline';
import { formatDate } from '@/components/blocks/post-cards';
import { Prose } from '@/components/blocks/prose';
import { TileBoard } from '@/components/board/tile-board';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { JsonLd } from '@/components/seo/json-ld';
import { articleSchema } from '@/components/seo/schema';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import type { LoadedPost } from '@/lib/content';
import { getImage } from '@/lib/images';
import { breadcrumbs, relatedTilesForPost } from '@/lib/relations';
import intro from '@/components/blocks/page-intro.module.css';
import styles from './templates.module.css';

/** t13-blog-post: article with Article + BreadcrumbList JSON-LD. */
export function BlogPostTemplate({ post }: { post: LoadedPost }) {
  const related = relatedTilesForPost(post);
  const image = getImage(post.image);
  return (
    <PageFrame breadcrumbs={breadcrumbs.post(post)}>
      <article>
        <div className={intro.intro}>
          <div className={`container container--prose ${intro.copy}`}>
            <p className="eyebrow">Insights</p>
            <h1>{post.title}</h1>
            <p className={styles.meta}>
              <span>
                Published <time dateTime={post.date.slice(0, 10)}>{formatDate(post.date)}</time>
              </span>
              {post.updated && post.updated.slice(0, 10) !== post.date.slice(0, 10) ? (
                <span>
                  Updated <time dateTime={post.updated.slice(0, 10)}>{formatDate(post.updated)}</time>
                </span>
              ) : null}
              <span>{post.readingMinutes} min read</span>
              {post.categories.length ? <span>{post.categories.join(' · ')}</span> : null}
            </p>
          </div>
        </div>
        <Section tight width="prose">
          <div className={styles.stack}>
            {image && post.image ? <ResponsiveImage id={post.image} alt="" sizes="(min-width: 800px) 720px, 100vw" priority /> : null}
            <Prose source={post.body} />
          </div>
        </Section>
      </article>
      {related.length ? (
        <Section id="related" title="Related markets and chemistries" tone="surface" tight>
          <TileBoard tiles={related} variant="mini" label="Related markets and chemistries" />
        </Section>
      ) : null}
      <Section tight>
        <CtaInline
          text="Talk to our technical team"
          sub="Tell us about your formulation or application and we will reply by e-mail."
          action={{ label: 'Send your question', href: '/contact/?interest=technical-question' }}
        />
      </Section>
      <JsonLd data={articleSchema({ ...post, image: image?.fallback.src ?? null })} />
    </PageFrame>
  );
}
