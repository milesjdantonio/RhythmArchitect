import { useEffect, type RefObject } from 'react';
import type { Difficulty } from '../../api/types';
import type { Practice } from '../../components/play/PlayCards';
import { laneForCode, type Game } from '../../game/engine';
import { getBinds } from '../../lib/keys';
import { href, navigate } from '../../lib/router';
import type { Phase } from './phase';

/**
 * The keyboard on the play screen: the lanes and Overdrive (the player's binds), start, pause and
 * resume, restart and back on the results, ` for the dev tools. Leaving the window pauses.
 */
export function usePlayKeys(k: {
  songId: string;
  difficulty: Difficulty;
  phaseRef: RefObject<Phase>;
  game: RefObject<Game | null>;
  chosenPractice: RefObject<Practice | null>;
  start: (p: Practice | null) => void;
  restart: () => void;
  pause: () => void;
  resume: () => void;
  cancelResume: () => void;
  press: (lane: number) => void;
  release: (lane: number) => void;
  toggleDev: () => void;
  fireOverdrive: () => void;
}) {
  const { songId, difficulty, phaseRef, game, chosenPractice, start, restart, pause, resume, cancelResume, press, release, toggleDev, fireOverdrive } = k;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Backquote') { e.preventDefault(); toggleDev(); return; }
      if ((e.target as HTMLElement)?.closest?.('.devtools')) return;
      // A dialog open over the start card (How to play) has the keys.
      if (document.querySelector('dialog[open]')) return;
      if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
      const p = phaseRef.current;
      if (p === 'ready' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); start(chosenPractice.current); return; }
      if (p === 'results' && e.code === 'KeyR') { restart(); return; }
      if (p === 'results' && e.code === 'Escape') { navigate(href.song(songId, difficulty)); return; }
      const b = getBinds();
      const bound = b.lanes.includes(e.code) || b.overdrive === e.code;
      // P pauses too, unless it's one of the player's keys.
      if (e.code === 'Escape' || (e.code === 'KeyP' && !bound)) { if (p === 'playing') pause(); else if (p === 'paused') resume(); else if (p === 'resuming') cancelResume(); return; }
      if (p === 'paused' && e.code === 'Space') { e.preventDefault(); resume(); return; }
      if (p !== 'playing' || !game.current) return;
      if (e.code === b.overdrive) { e.preventDefault(); fireOverdrive(); return; }
      const lane = laneForCode(e.code, 4, b.lanes, [b.overdrive]);
      if (lane < 0) return;
      e.preventDefault();
      press(lane);
    };
    const up = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      const b = getBinds();
      const lane = laneForCode(e.code, 4, b.lanes, [b.overdrive]);
      if (lane >= 0) release(lane);
    };
    const blur = () => pause();
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', blur);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); };
  }, [start, restart, pause, resume, cancelResume, press, release, toggleDev, fireOverdrive, songId, difficulty, phaseRef, game, chosenPractice]);
}
