import type { RefObject } from 'react';
import type { Difficulty, Song } from '../../api/types';
import { overdriveSweep, songTime } from '../../audio/playback';
import type { Callout } from '../../components/play/ComboCallout';
import type { DevEffect, DevProbe } from '../../components/play/DevTools';
import type { DropFxHandle } from '../../components/play/DropFx';
import type { OverdriveFxHandle } from '../../components/play/OverdriveFx';
import type { HudState } from '../../components/play/PlayHud';
import { MAX_OVERDRIVE, fallTime, type Game } from '../../game/engine';
import { overdriveHues } from '../../game/overdrive';
import type { SlowWatch } from '../../game/slow';
import { bus } from '../../lib/bus';
import { href, navigate } from '../../lib/router';
import { deleteSong } from '../../library/songs';
import type { Stage3D } from '../../stage/Stage3D';
import { StageProxy } from '../../stage/proxy';
import type { Phase } from './phase';

/** What the dev tools can see and set off on the play screen (their effects play as the real ones do). */
export interface ProbeInput {
  song: Song | null;
  songId: string;
  difficulty: Difficulty;
  use3d: boolean;
  callout: Callout | null;
  game: RefObject<Game | null>;
  phaseRef: RefObject<Phase>;
  failing: RefObject<{ t: number } | null>;
  beat0: RefObject<number>;
  stage: RefObject<Stage3D | StageProxy | null>;
  fps: RefObject<{ value: number }>;
  slow: RefObject<SlowWatch>;
  offsets: RefObject<number[]>;
  fever: RefObject<boolean>;
  devOd: RefObject<number>;
  odReady: RefObject<boolean>;
  odFx: RefObject<OverdriveFxHandle | null>;
  dropNow: RefObject<{ index: number; level: number }>;
  dropFx: RefObject<DropFxHandle | null>;
  setCallout: (c: Callout) => void;
  setBanner: (b: { id: number; kind: 'section'; big: string }) => void;
  setHud: (f: (h: HudState) => HudState) => void;
}

export function devProbe(p: ProbeInput): DevProbe {
  const { song, songId, difficulty, use3d, callout, game, phaseRef, failing, beat0, stage, fps, slow, offsets, fever, devOd, odReady, odFx, dropNow, dropFx, setCallout, setBanner, setHud } = p;
  return {
    game: () => game.current,
    // The song's clock while a run is on (slowing to a stop as the signal drops); none before or after.
    time: () => {
      const ph = phaseRef.current;
      if (failing.current) return failing.current.t;
      return game.current && (ph === 'playing' || ph === 'paused' || ph === 'starting') ? songTime(beat0.current) : null;
    },
    // A stage in a worker: the frames it draws, not the page's loop.
    fps: () => (stage.current instanceof StageProxy ? stage.current.fps : fps.current.value),
    slow: () => slow.current,
    particles: () => stage.current?.particleCount ?? null,
    offsets: () => offsets.current,
    renderer: use3d ? '3D' : '2D',
    fx: (kind: DevEffect) => {
      const s = stage.current;
      if (kind === 'milestone') {
        // Alternates 50 and 100, so both tiers can be seen.
        const v = (callout?.value ?? 100) === 100 ? 50 : 100;
        s?.milestone(v); bus.emit('milestone', { combo: v }); setCallout({ id: Date.now(), kind: 'combo', value: v });
      }
      else if (kind === 'fever') { const on = !fever.current; fever.current = on; s?.setFever(on); bus.emit('fever', { on }); if (on) setCallout({ id: Date.now(), kind: 'fever', value: 4 }); }
      else if (kind === 'overdrive') {
        // Steps the look through the levels (no score): 1, 2, 3, 4, 5, off. Everything a real one
        // does: the stage, the sky's warp, the screen's flash, the song's whoosh, the callout.
        const lv = (devOd.current + 1) % (MAX_OVERDRIVE + 1);
        const was = devOd.current;
        devOd.current = lv;
        s?.setOverdriveLow(false);
        s?.setOverdrive(lv);
        bus.emit('hues', (lv ? overdriveHues(lv) : null) ?? song?.hues ?? null);
        bus.emit('overdrive', { level: lv });
        if (lv) {
          overdriveSweep(lv);
          odFx.current?.levelUp(lv);
          setCallout({ id: Date.now(), kind: 'overdrive', value: lv });
        } else odFx.current?.end(was, 12345);
      }
      // The charge full (the beacons and the cue) and running out (the flicker), on and off.
      else if (kind === 'odReady') { odReady.current = !odReady.current; s?.setOverdriveReady(odReady.current); setHud((h) => ({ ...h, charge: odReady.current ? 1 : 0 })); }
      else if (kind === 'odLow') { if (!devOd.current) { devOd.current = 1; s?.setOverdrive(1); bus.emit('hues', overdriveHues(1)); } s?.setOverdriveLow(true); }
      else if (kind === 'section') { s?.section(true); setBanner({ id: Date.now(), kind: 'section', big: 'Section' }); }
      else if (kind === 'miss') { for (let l = 0; l < 4; l++) s?.miss(l); bus.emit('miss', { x: 0.5 }); }
      else if (kind === 'climb') { for (let k = 0; k < 4; k++) s?.climb(0, 1.2, { delay: k * 3 }); }
      // Drop mode on and off, as a real drop plays it (until the song's own next drop or its end takes over).
      else if (kind === 'dropMode') {
        const d = dropNow.current;
        const on = d.index !== -2;
        d.index = on ? -2 : -1;
        const strength = on ? 1 : 0;
        s?.setDrop(strength);
        bus.emit('drop', { strength });
        if (on) { bus.emit('cue', { kind: 'drop', strength: 1 }); dropFx.current?.enter(1); } else dropFx.current?.exit();
      }
      else bus.emit('cue', { kind, strength: 1 });
      // While nothing is playing, show the effect anyway.
      if (s && phaseRef.current !== 'playing') {
        const t0 = performance.now();
        const spin = () => { s.frame(game.current ? songTime(beat0.current) : -4, game.current?.notes ?? []); if (performance.now() - t0 < 1800 && phaseRef.current !== 'playing') requestAnimationFrame(spin); };
        requestAnimationFrame(spin);
      }
    },
    retime: () => { if (song) stage.current?.setTiming(60 / song.bpm, fallTime(difficulty, song.bpm)); },
    deleteMap: async () => { await deleteSong(songId); navigate(href.home()); },
  };
}
