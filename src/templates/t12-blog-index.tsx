import { InfoPanel } from '@/components/blocks/info-panel';
import { PageIntro } from '@/components/blocks/page-intro';
import { PostCards } from '@/components/blocks/post-cards';
import { TopicFilter } from '@/components/blocks/topic-filter';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { getPosts, type LoadedPage } from '@/lib/content';
import { breadcrumbs } from '@/lib/relations';
import { SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/** Posts expected once the WordPress export is imported (plan/04: 118). Below this the "moving" note shows. */
const FEW_POSTS = 5;

/** t12-blog-index: every post is in the HTML; the topic filter is a progressive enhancement. */
export function BlogIndexTemplate({ page }: { page: LoadedPage }) {
  const s = page.sections;
  const posts = getPosts();
  const topics = [...new Set(posts.flatMap((p) => p.categories))].sort((a, b) => a.localeCompare(b));
  return (
    <PageFrame breadcrumbs={breadcrumbs.insights()}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead} />
      <Section id="articles" tight>
        <div className={styles.stack}>
          <h2 className="visually-hidden">{s.posts?.title ?? 'Articles'}</h2>
          {posts.length ? (
            <TopicFilter topics={topics.length > 1 ? topics : []} total={posts.length}>
              <PostCards posts={posts} headingLevel="h3" />
            </TopicFilter>
          ) : null}
          {posts.length < FEW_POSTS && s.empty?.title ? (
            <>
              <InfoPanel title={s.empty.title} text={s.empty.text} action={s.empty.action} tone="surface" headingLevel="h2" />
              <SectionPlaceholder section={s.empty} />
            </>
          ) : null}
        </div>
      </Section>
    </PageFrame>
  );
}
