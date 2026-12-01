import { useCallback, useEffect, useRef } from 'react';
import { bus } from '../../lib/bus';

/**
 * The 2D fallback's climb: when bands of light started up the walls (song seconds), newest last.
 * Drops, sections, fever and milestones start them; the caller adds its own (beats, Overdrive,
 * the finale) and keeps `now`, `level` and `avg` up to date each frame.
 */
export function useClimb2d() {
  const climb2d = useRef({ starts: [] as number[], now: 0, level: 0, avg: 0, last: -9 });
  const addClimb = useCallback((delay: number, count: number) => {
    const c = climb2d.current;
    for (let k = 0; k < count; k++) c.starts.push(c.now + delay + k * 0.12);
    if (c.starts.length > 8) c.starts.splice(0, c.starts.length - 8);
  }, []);
  useEffect(() => {
    const offs = [
      bus.on('cue', ({ kind }) => { if (kind === 'drop') addClimb(0, 3); }),
      bus.on('section', () => addClimb(0, 2)),
      bus.on('fever', ({ on }) => { if (on) addClimb(0, 4); }),
      bus.on('milestone', () => addClimb(0, 3)),
    ];
    return () => offs.forEach((o) => o());
  }, [addClimb]);
  return { climb2d, addClimb };
}
