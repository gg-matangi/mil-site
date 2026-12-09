import styles from './process-steps.module.css';

/** Ordered steps (scale-up path, effluent treatment train, business model). */
export function ProcessSteps({ steps }: { steps: { title?: string; text?: string }[] }) {
  if (steps.length === 0) return null;
  return (
    <ol className={styles.list}>
      {steps.map((step, i) => (
        <li key={`${step.title}-${i}`}>
          <div className={styles.step}>
            {step.title ? <span className={styles.title}>{step.title}</span> : null}
            {step.text ? <span className={styles.text}>{step.text}</span> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
