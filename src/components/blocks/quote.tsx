import styles from './quote.module.css';

export function Quote({ text, cite }: { text: string; cite?: string }) {
  return (
    <blockquote className={styles.quote}>
      <p className={styles.text}>{text}</p>
      {cite ? <cite className={styles.cite}>{cite}</cite> : null}
    </blockquote>
  );
}
