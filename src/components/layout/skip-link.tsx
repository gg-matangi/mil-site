import styles from './skip-link.module.css';

/** First focusable element on every page; jumps to <main id="main">. */
export function SkipLink() {
  return (
    <a className={styles.skip} href="#main">
      Skip to main content
    </a>
  );
}
