'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import styles from './topic-filter.module.css';

const PAGE = 12;

/**
 * Client-side filter over the server-rendered post list (progressive enhancement).
 * Every post is in the HTML: without JavaScript the chips are not rendered and all posts show.
 * With JavaScript: topic chips (toggle buttons), 12 posts at a time with "Show more", and the
 * result count announced politely.
 */
export function TopicFilter({ topics, total, children }: { topics: string[]; total: number; children: ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [matching, setMatching] = useState(total);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time switch from the no-JS list to the enhanced list after hydration
    setEnhanced(true);
  }, []);

  useEffect(() => {
    if (!enhanced) return;
    const items = [...(wrapRef.current?.querySelectorAll<HTMLElement>('[data-post]') ?? [])];
    let shown = 0;
    let count = 0;
    for (const item of items) {
      const match = topic === null || (item.dataset.topics ?? '').split('|').includes(topic);
      if (match) count++;
      const visible = match && shown < limit;
      if (visible) shown++;
      item.hidden = !visible;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors the DOM filter result for the status line
    setMatching(count);
  }, [enhanced, topic, limit]);

  const choose = (next: string | null) => {
    setTopic(next);
    setLimit(PAGE);
  };

  return (
    <div ref={wrapRef}>
      {enhanced && topics.length > 0 ? (
        <div className={styles.filter}>
          <ul className={styles.list} aria-label="Filter by topic">
            <li>
              <button type="button" className={styles.chip} aria-pressed={topic === null} onClick={() => choose(null)}>
                All topics
              </button>
            </li>
            {topics.map((t) => (
              <li key={t}>
                <button type="button" className={styles.chip} aria-pressed={topic === t} onClick={() => choose(topic === t ? null : t)}>
                  {t}
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.status} aria-live="polite">
            {matching === 1 ? '1 article' : `${matching} articles`}
            {topic ? ` on ${topic}` : ''}
          </p>
        </div>
      ) : null}
      {children}
      {enhanced && matching > limit ? (
        <div className={styles.more}>
          <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
            Show more articles
          </Button>
        </div>
      ) : null}
    </div>
  );
}
