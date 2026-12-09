import { PageIntro } from '@/components/blocks/page-intro';
import { Prose } from '@/components/blocks/prose';
import { SpecTable } from '@/components/blocks/spec-table';
import { PageFrame } from '@/components/layout/page-frame';
import { Section } from '@/components/layout/section';
import { getTracking, type LoadedPage } from '@/lib/content';
import { extractH2 } from '@/lib/mdx';
import { breadcrumbs } from '@/lib/relations';
import { SectionPlaceholder } from './parts';
import styles from './templates.module.css';

/**
 * t15-legal: privacy policy and terms. Structure with an automatic table of contents; the legal
 * text is the owner's (PH-12). The privacy page lists the analytics tools from tracking.json.
 */
export function LegalTemplate({ page, path, showTools = false }: { page: LoadedPage; path: string; showTools?: boolean }) {
  const s = page.sections;
  const headings = extractH2(page.body);
  const tools = getTracking().tools;
  return (
    <PageFrame breadcrumbs={breadcrumbs.top(page.title, path)}>
      <PageIntro eyebrow={page.eyebrow} title={page.title} lead={page.lead}>
        {page.updated ? <p className="small muted">Last updated: {page.updated}</p> : null}
        <SectionPlaceholder section={s.status} />
        <SectionPlaceholder section={s.updated} />
      </PageIntro>
      <Section tight width="prose">
        <div className={styles.stack}>
          {headings.length ? (
            <nav aria-label="On this page" className={styles.toc}>
              <h2 className="eyebrow">On this page</h2>
              <ol>
                {headings.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`}>{h.text}</a>
                  </li>
                ))}
                {showTools ? (
                  <li>
                    <a href="#tools">Analytics tools on this website</a>
                  </li>
                ) : null}
              </ol>
            </nav>
          ) : null}
          <Prose source={page.body} />
        </div>
      </Section>
      {showTools ? (
        <Section id="tools" title="Analytics tools on this website" tone="surface" tight className={styles.anchorSection}>
          <SpecTable
            caption="Tools, what they do and when they load"
            columns={['Tool', 'Provider', 'Purpose', 'Status', 'Cookies']}
            rows={tools.map((t) => [
              t.name,
              t.provider,
              t.purpose,
              t.enabled ? 'In use' : 'Not in use',
              t.cookies.length ? t.cookies.map((c) => `${c.name} (${c.duration})`).join(', ') : 'None',
            ])}
          />
        </Section>
      ) : null}
    </PageFrame>
  );
}
