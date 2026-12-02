import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { YT_STATE, ytDuration, ytIntent, ytLoadedFraction, ytLost, ytNudge, ytRawTime, ytRecovering, ytResume, ytStarted, ytState } from '../../audio/youtube';
import type { LagView } from '../../components/play/LagCard';
import { LagWatch, connectionInfo } from '../../game/lag';
import type { Phase } from './phase';

/** The video's position standing still this long (ms) while it should play: ask it to play again... */
const STUCK_NUDGE_MS = 1200;
/** ...and this long: hold the game as for a stall (the card, Continue), rather than freeze silently. */
const STUCK_HOLD_MS = 3000;
/** Loading the video again after it lost its stream (ytResume) gets this long (ms) before the hold. */
const RECOVER_HOLD_MS = 8000;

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
    // The video stuck without saying so (seen in Safari): its position stops while the player
    // reports neither buffering nor a pause (it drops back to unstarted or cued), and the song
    // clock, which follows the video, would hold forever with no card. Watch the position itself.
    let lastPos = -1, movedAt = performance.now(), nudged = false;
    const id = window.setInterval(() => {
      const p = phaseRef.current, w = lag.current, now = performance.now();
      if (p !== 'playing' && p !== 'buffering' && p !== 'lagging' && p !== 'resuming') { movedAt = now; nudged = false; return; }
      const pos = ytRawTime(), dur = ytDuration(), st = ytState();
      w.sample(now, pos, ytLoadedFraction(), dur);
      // (Not while it's being loaded again after a lost stream: that buffers too, and the clock holds meanwhile.)
      if (p === 'playing' && st === YT_STATE.BUFFERING && ytIntent() === 'play' && ytStarted() && !ytRecovering()) {
        w.startStall(now);
        void stall();
        return;
      }
      const recovering = ytRecovering();
      if ((pos !== lastPos && !recovering) || p !== 'playing' || st === YT_STATE.ENDED || (st === YT_STATE.BUFFERING && !recovering) || !ytStarted() || ytIntent() !== 'play' || (dur > 0 && pos >= dur - 0.5)) {
        lastPos = pos; movedAt = now; nudged = false;
      }
      else if (now - movedAt >= (recovering ? RECOVER_HOLD_MS : STUCK_HOLD_MS)) {
        movedAt = now; nudged = false;
        w.startStall(now);
        void stall();
        return;
      }
      else if (!nudged && now - movedAt >= STUCK_NUDGE_MS) { nudged = true; if (ytLost()) ytResume(); else ytNudge(); }
      if (p === 'buffering') {
        // Lost its stream (nothing loaded, so never "ready"): carry on, which loads it again.
        if (ytLost() && !w.heavy(now)) { w.endStall(now); resume(); }
        else if (w.heavy(now)) { w.showCard(); phaseRef.current = 'lagging'; setPhase('lagging'); }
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
