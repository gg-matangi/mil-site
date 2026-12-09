'use client';

import { Icon } from '@/components/ui/icon';
import styles from './character-stage.module.css';

/** WCAG 2.2.2 Pause, Stop, Hide: the idle animation runs longer than 5 s, so anyone can stop it. */
export function PausePlayButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={styles.pause} aria-pressed={paused} onClick={onToggle} data-testid="pause-3d">
      <Icon name={paused ? 'play' : 'pause'} size={18} />
      <span>Pause animation</span>
    </button>
  );
}
