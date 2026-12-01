import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { YT_STATE, ytDuration, ytIntent, ytLoadedFraction, ytRawTime, ytStarted, ytState } from '../../audio/youtube';
import type { LagView } from '../../components/play/LagCard';
import { LagWatch, connectionInfo } from '../../game/lag';
import type { Phase } from './phase';

/**
 * The video lagging (YouTube songs): a stall holds the game (`stall`) until READY_AHEAD seconds
 * have loaded ahead, then 3, 2, 1 (`resume`); a long stall, or one soon after another, brings up
 * the card (phase 'lagging'). Sampled a few times a second while it plays too, so the card knows
 * how fast it loads.
 */
export function useLagWatch({ isVideo, phaseRef, setPhase, stall, resume }: {
  isVideo: boolean;
  phaseRef: RefObject<Phase>;
  setPhase: (p: Phase) => void;
  stall: () => void | Promise<void>;
  resume: () => void;
}) {
  const lag = useRef(new LagWatch());
  const [lagView, setLagView] = useState<LagView | null>(null);
  useEffect(() => {
    if (!isVideo) return;
    const id = window.setInterval(() => {
      const p = phaseRef.current, w = lag.current, now = performance.now();
      if (p !== 'playing' && p !== 'buffering' && p !== 'lagging' && p !== 'resuming') return;
      w.sample(now, ytRawTime(), ytLoadedFraction(), ytDuration());
      if (p === 'playing' && ytState() === YT_STATE.BUFFERING && ytIntent() === 'play' && ytStarted()) {
        w.startStall(now);
        void stall();
        return;
      }
      if (p === 'buffering') {
        if (w.heavy(now)) { w.showCard(); phaseRef.current = 'lagging'; setPhase('lagging'); }
        else if (w.ready) { w.endStall(now); resume(); }
      }
      if (p === 'buffering' || p === 'lagging') {
        const c = connectionInfo();
        setLagView({ ahead: w.ahead, rate: w.rate, complete: w.complete, mbps: c?.mbps ?? null, strong: w.strong, mustWait: w.mustWait, cards: w.cards });
      }
    }, 250);
    return () => clearInterval(id);
  }, [isVideo, stall, resume, phaseRef, setPhase]);
  const lagContinue = useCallback(() => { lag.current.endStall(performance.now()); resume(); }, [resume]);
  return { lagView, lagContinue };
}
