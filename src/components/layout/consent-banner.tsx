'use client';

import { useEffect, useState } from 'react';
import { AppLink } from '@/components/ui/app-link';
import { Button } from '@/components/ui/button';
import { applyConsent, OPEN_EVENT, readConsent, trackEnquiry, writeConsent, type ConsentTool } from '@/lib/consent';
import styles from './consent-banner.module.css';

/**
 * Cookie choices. Rendered only when a tool that needs consent is configured; the default site has
 * none, so no banner appears. Non-modal region (it never blocks the page), "Accept analytics" and
 * "Reject" of equal size, per-tool settings with nothing pre-ticked, nothing loads before opt-in.
 * The choice is kept for six months and can be changed from "Cookie settings" in the footer.
 */
export function ConsentBanner({ tools }: { tools: ConsentTool[] }) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [choices, setChoices] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const record = readConsent();
    if (record) applyConsent(tools, record);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the stored choice is only readable in the browser
    else setOpen(true);
    const reopen = () => {
      setChoices(readConsent()?.choices ?? {});
      setSettings(true);
      setOpen(true);
    };
    const onEnquiry = (event: Event) => trackEnquiry((event as CustomEvent<{ enquiryType: string; interest: string }>).detail);
    window.addEventListener(OPEN_EVENT, reopen);
    window.addEventListener('matangi:enquiry-submitted', onEnquiry);
    return () => {
      window.removeEventListener(OPEN_EVENT, reopen);
      window.removeEventListener('matangi:enquiry-submitted', onEnquiry);
    };
  }, [tools]);

  // Keep the banner from covering the end of the page or a focused element.
  useEffect(() => {
    document.documentElement.style.scrollPaddingBottom = open ? '16rem' : '';
    return () => {
      document.documentElement.style.scrollPaddingBottom = '';
    };
  }, [open]);

  const save = (next: Record<string, boolean>) => {
    applyConsent(tools, writeConsent(next));
    setOpen(false);
    setSettings(false);
  };
  const all = (value: boolean) => Object.fromEntries(tools.map((t) => [t.id, value]));

  if (!open) return null;
  return (
    <section className={styles.banner} role="region" aria-label="Cookie choices" data-testid="consent-banner">
      <h2 className={styles.title}>Cookie choices</h2>
      <p className={styles.text}>
        We would like to use analytics to understand how this website is used. Nothing is loaded unless you accept. See our <AppLink href="/privacy-policy/">Privacy &amp; cookie policy</AppLink>.
      </p>
      {settings ? (
        <ul className={styles.tools}>
          {tools.map((tool) => (
            <li key={tool.id}>
              <label className={styles.tool}>
                <input type="checkbox" checked={choices[tool.id] === true} onChange={(e) => setChoices((c) => ({ ...c, [tool.id]: e.target.checked }))} />
                <span>
                  {tool.name}
                  <span className={styles.toolPurpose}>{tool.purpose}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
      <div className={styles.actions}>
        <Button variant="secondary" className={styles.choice} onClick={() => save(all(true))}>
          Accept analytics
        </Button>
        <Button variant="secondary" className={styles.choice} onClick={() => save(all(false))}>
          Reject
        </Button>
        {settings ? (
          <Button variant="text" className={styles.settingsToggle} onClick={() => save({ ...all(false), ...choices })}>
            Save my choices
          </Button>
        ) : (
          <Button variant="text" className={styles.settingsToggle} onClick={() => setSettings(true)}>
            Settings
          </Button>
        )}
      </div>
    </section>
  );
}

/** Footer button that reopens the cookie choices. Rendered only when a consent tool is configured. */
export function CookieSettingsButton() {
  return (
    <button type="button" className={styles.footerButton} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      Cookie settings
    </button>
  );
}
