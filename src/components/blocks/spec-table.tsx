import styles from './spec-table.module.css';

/**
 * Data table (equipment lists, formulation dosage): caption, column headers, first cell of each row
 * as row header, and a keyboard-focusable horizontal scroll region for narrow screens.
 */
export function SpecTable({
  caption,
  columns,
  rows,
  numericColumns = [],
  note,
}: {
  caption: string;
  columns: string[];
  rows: string[][];
  /** Column indexes rendered in mono with tabular numerals. */
  numericColumns?: number[];
  note?: string;
}) {
  return (
    <div className={styles.wrap}>
      <div className={styles.scroll} role="region" aria-label={caption} tabIndex={0}>
        <table className={styles.table}>
          <caption>{caption}</caption>
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={i} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {columns.map((_, c) => {
                  const value = row[c] ?? '';
                  const cls = numericColumns.includes(c) ? styles.numeric : undefined;
                  return c === 0 ? (
                    <th key={c} scope="row" className={cls}>
                      {value}
                    </th>
                  ) : (
                    <td key={c} className={cls}>
                      {value}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.hint}>Scroll sideways to see the whole table.</p>
      {note ? <p className={styles.note}>{note}</p> : null}
    </div>
  );
}
