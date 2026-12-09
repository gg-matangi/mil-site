import styles from './character-stage.module.css';

// Static poster of the character: same silhouette and pose as the 3D model (head on a six-segment
// tail), drawn in-house. The head is filled with var(--accent) so it follows the active tile even
// without WebGL, with reduced motion, or before hydration. Decorative: hidden from assistive tech.
const TAIL = [
  { y: 222, w: 38, x: 200, r: -4 },
  { y: 255, w: 35, x: 203, r: -7 },
  { y: 288, w: 32, x: 209, r: -3 },
  { y: 321, w: 28, x: 211, r: 5 },
  { y: 354, w: 25, x: 207, r: 9 },
  { y: 387, w: 22, x: 200, r: 6 },
];

export function CharacterPoster() {
  return (
    <svg className={styles.poster} viewBox="0 0 400 500" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <ellipse cx="200" cy="436" rx="70" ry="9" fill="#0F1B2D" opacity="0.07" />
      <g fill="#4B4955">
        {TAIL.map((s) => (
          <rect key={s.y} x={s.x - s.w / 2} y={s.y} width={s.w} height="42" rx={s.w / 2} transform={`rotate(${s.r} ${s.x} ${s.y})`} />
        ))}
        <ellipse cx="200" cy="222" rx="26" ry="15" />
      </g>
      <ellipse className={styles.posterHead} cx="200" cy="152" rx="79" ry="71" />
      <ellipse cx="172" cy="130" rx="30" ry="18" fill="#FFFFFF" opacity="0.14" transform="rotate(-24 172 130)" />
      <g fill="#0F1B2D">
        <ellipse cx="173" cy="145" rx="10" ry="11.5" />
        <ellipse cx="227" cy="145" rx="10" ry="11.5" />
      </g>
      <g fill="#FFFFFF">
        <circle cx="176.500" cy="140.500" r="3" />
        <circle cx="230.500" cy="140.500" r="3" />
      </g>
    </svg>
  );
}
