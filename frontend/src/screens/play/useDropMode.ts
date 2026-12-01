import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { Song } from '../../api/types';
import type { DropFxHandle } from '../../components/play/DropFx';
import { bus } from '../../lib/bus';
import { dropAt, type DropZone } from '../../mapping/cues';
import { songDrops } from '../../mapping/drops';
import type { Stage3D } from '../../stage/Stage3D';
import type { StageProxy } from '../../stage/proxy';
import type { Phase } from './phase';

/**
 * Drop mode, followed on the song's clock every frame, so pausing, practice loops and restarts stay
 * right. Entering a drop sets the stage's lasers and warp going (Stage3D.setDrop), the sky's wash
 * (the bus) and the screen's edges (DropFx); leaving one ends them. Back to back drops carry
 * straight on with the next one's strength.
 *
 * `dropNow`: the drop playing now (-1: none; -2: the dev tools' drop mode, held until a real drop
 * comes) and `level`, the 2D fallback's drop, eased.
 */
export function useDropMode(song: Song | null, phase: Phase, stage: RefObject<Stage3D | StageProxy | null>) {
  const drops = useRef<DropZone[]>([]);
  const dropNow = useRef({ index: -1, level: 0 });
  const dropFx = useRef<DropFxHandle>(null);
  useEffect(() => { drops.current = song ? songDrops(song) : []; }, [song]);

  const followDrop = useCallback((t: number) => {
    if (!song) return;
    const spb = 60 / song.bpm;
    const d = dropNow.current;
    const at = dropAt(drops.current, t / spb);
    const index = at ? at.index : -1;
    if (index !== d.index && !(d.index === -2 && index === -1)) {
      d.index = index;
      const strength = at ? at.zone.strength : 0;
      stage.current?.setDrop(strength);
      bus.emit('drop', { strength });
      if (at) dropFx.current?.enter(strength);
      else dropFx.current?.exit();
    }
    d.level += ((at ? at.zone.strength : d.index === -2 ? 1 : 0) - d.level) * 0.08;
  }, [song, stage]);

  /** Out of drop mode at once (a fail, a restart, the results). */
  const endDrop = useCallback(() => {
    const d = dropNow.current;
    d.level = 0;
    if (d.index === -1) return;
    d.index = -1;
    stage.current?.setDrop(0);
    bus.emit('drop', { strength: 0 });
    dropFx.current?.exit();
  }, [stage]);

  // Off the song (the start card, the results, an error): no drop mode.
  useEffect(() => {
    if (phase === 'ready' || phase === 'results' || phase === 'error' || phase === 'loading') endDrop();
  }, [phase, endDrop]);

  return { dropNow, dropFx, followDrop, endDrop };
}
