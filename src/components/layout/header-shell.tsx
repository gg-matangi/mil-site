'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { AccentStrip } from './accent-strip';
import { MegaPanel } from './mega-panel';
import { MobileMenu } from './mobile-menu';
import { NavLink } from './nav-link';
import styles from './site-header.module.css';

export type HeaderEntry =
  | { type: 'panel'; id: string; label: string; content: ReactNode }
  | { type: 'link'; label: string; href: string };

/**
 * Interactive part of the header: disclosure buttons for the mega panels (click / Enter / Space,
 * Esc closes and returns focus, one panel at a time, closes when focus leaves) and the mobile menu.
 * All panel and menu content is rendered on the server and passed in.
 */
export function HeaderShell({
  logo,
  entries,
  cta,
  compactCta,
  mobileMenu,
}: {
  logo: ReactNode;
  entries: HeaderEntry[];
  cta: { label: string; href: string };
  compactCta: { label: string; href: string };
  mobileMenu: ReactNode;
}) {
  const pathname = usePathname();
  // Open state is tied to the route it was opened on, so navigating closes panels and the menu
  // without an effect.
  const [panelState, setPanelState] = useState<{ id: string | null; path: string | null }>({ id: null, path: null });
  const [menuState, setMenuState] = useState<{ open: boolean; path: string | null }>({ open: false, path: null });
  const openPanel = panelState.path === pathname ? panelState.id : null;
  const menuOpen = menuState.path === pathname && menuState.open;
  const setOpenPanel = useCallback(
    (next: string | null | ((current: string | null) => string | null)) =>
      setPanelState((prev) => {
        const current = prev.path === pathname ? prev.id : null;
        return { id: typeof next === 'function' ? next(current) : next, path: pathname };
      }),
    [pathname],
  );
  const setMenuOpen = useCallback((open: boolean) => setMenuState({ open, path: pathname }), [pathname]);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());

  const closeMenu = useCallback(() => setMenuOpen(false), [setMenuOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!openPanel) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const button = buttonRefs.current.get(openPanel);
      setOpenPanel(null);
      button?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && event.target instanceof Node && !headerRef.current.contains(event.target)) {
        setOpenPanel(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openPanel, setOpenPanel]);

  return (
    <header ref={headerRef} className={styles.header} data-scrolled={scrolled || undefined} data-panel-open={openPanel ?? undefined}>
      <AccentStrip />
      <div className={`container ${styles.bar}`}>
        {logo}
        <nav aria-label="Main" className={styles.nav}>
          <ul role="list" className={styles.navList}>
            {entries.map((entry) =>
              entry.type === 'link' ? (
                <li key={entry.href} className={styles.navItem}>
                  <NavLink href={entry.href} className={styles.navLink}>
                    {entry.label}
                  </NavLink>
                </li>
              ) : (
                <li
                  key={entry.id}
                  className={styles.navItem}
                  onBlur={(event) => {
                    const next = event.relatedTarget;
                    if (next instanceof Node && !event.currentTarget.contains(next)) {
                      setOpenPanel((current) => (current === entry.id ? null : current));
                    }
                  }}
                >
                  <button
                    type="button"
                    id={`nav-button-${entry.id}`}
                    ref={(el) => {
                      if (el) buttonRefs.current.set(entry.id, el);
                      else buttonRefs.current.delete(entry.id);
                    }}
                    className={styles.navButton}
                    aria-expanded={openPanel === entry.id}
                    aria-controls={`nav-panel-${entry.id}`}
                    onClick={() => setOpenPanel((current) => (current === entry.id ? null : entry.id))}
                  >
                    {entry.label}
                    <Icon name="chevron-down" size={18} className={styles.chevron} />
                  </button>
                  <MegaPanel id={`nav-panel-${entry.id}`} labelledBy={`nav-button-${entry.id}`} open={openPanel === entry.id}>
                    {entry.content}
                  </MegaPanel>
                </li>
              ),
            )}
          </ul>
        </nav>
        <div className={styles.actions}>
          <ButtonLink href={cta.href} variant="cta" className={styles.ctaDesktop}>
            {cta.label}
          </ButtonLink>
          <ButtonLink href={compactCta.href} variant="cta" size="small" className={styles.ctaCompact}>
            {compactCta.label}
          </ButtonLink>
          <button
            ref={menuButtonRef}
            type="button"
            className={`${styles.iconButton} ${styles.menuButton}`}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="menu" />
            <span>Menu</span>
          </button>
        </div>
      </div>
      <MobileMenu open={menuOpen} onClose={closeMenu} triggerRef={menuButtonRef}>
        {mobileMenu}
      </MobileMenu>
    </header>
  );
}
