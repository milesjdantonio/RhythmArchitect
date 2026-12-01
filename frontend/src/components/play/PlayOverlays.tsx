import { AnimatePresence, motion } from 'motion/react';
import type { Difficulty, Song } from '../../api/types';
import { EASE_OUT } from '../../lib/motion';
import { href } from '../../lib/router';
import { FAIL_SECONDS } from '../../stage/Stage3D';
import { Icon } from '../Icon';

/** Centred over the far end of the lanes: a new section, and the finale (fever = gold). */
export interface Banner { id: number; kind: 'fever' | 'section'; big: string; small?: string }

/**
 * The words over the lanes: the banner (a section, a loop, the finale), the 3, 2, 1 and "Signal
 * lost". `centre` and `hitY`: where the lanes are. `lite`: the lite UI effects (transform and
 * opacity only; no blur or letter-spacing animated).
 */
export function PlayOverlays({ banner, count, showCount, failing, centre, hitY, lite }: {
  banner: Banner | null; count: number | null; showCount: boolean; failing: boolean; centre: number; hitY: number; lite: boolean;
}) {
  return (
    <>
      <AnimatePresence>
        {banner && (
          <motion.div key={banner.id} className={`banner banner-${banner.kind}`} style={{ left: centre, top: banner.kind === 'section' ? hitY * 0.2 : hitY * 0.36 }}
            initial={{ opacity: 0, scale: banner.kind === 'section' ? 1 : 0.7, x: '-50%', y: '-50%' }}
            animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%' }}
            exit={lite
              ? { opacity: 0, scale: banner.kind === 'section' ? 1 : 1.35, x: '-50%', y: '-50%' }
              : { opacity: 0, scale: banner.kind === 'section' ? 1 : 1.35, x: '-50%', y: '-50%', filter: 'blur(6px)' }}
            transition={{ duration: 0.5, ease: EASE_OUT }}>
            {lite
              // Lite: final spacing, tightening by scale (no layout every frame).
              ? <motion.span className={`banner-big ${banner.big.length > 6 ? 'is-wide' : ''}`} style={{ letterSpacing: banner.big.length > 6 ? '0.2em' : '0.4em', display: 'inline-block' }} initial={{ scaleX: banner.big.length > 6 ? 1.5 : 1.6 }} animate={{ scaleX: 1 }} transition={{ duration: 0.9, ease: EASE_OUT }}>{banner.big}</motion.span>
              : <motion.span className={`banner-big ${banner.big.length > 6 ? 'is-wide' : ''}`} initial={{ letterSpacing: '0.9em' }} animate={{ letterSpacing: banner.big.length > 6 ? '0.2em' : '0.4em' }} transition={{ duration: 0.9, ease: EASE_OUT }}>{banner.big}</motion.span>}
            {banner.small && <span className="banner-small">{banner.small}</span>}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {count !== null && showCount && (
          <motion.div key={count} className="countdown" initial={{ opacity: 0, scale: 1.5 }} animate={{ opacity: 1, scale: 1 }} exit={lite ? { opacity: 0, scale: 0.8 } : { opacity: 0, scale: 0.8, filter: 'blur(8px)' }} transition={{ duration: 0.3, ease: EASE_OUT }}
            style={{ left: centre, top: hitY * 0.42, x: '-50%', y: '-50%' }}>
            <span>{count === 0 ? 'Go' : count}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {failing && (
          <motion.div key="signal" className="signal-lost" aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}
            style={{ '--fail-s': `${FAIL_SECONDS}s`, top: hitY * 0.46 } as React.CSSProperties}>
            <span className="signal-line" />
            <span className="signal-word">Signal lost</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** The song or its map couldn't be loaded: try again, or back. */
export function PlayError({ song, difficulty, error }: { song: Song | null; difficulty: Difficulty; error: string }) {
  return (
    <div className="play-error" role="alert">
      <motion.div className="play-error-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }}>
        <svg className="flatline" viewBox="0 0 240 40" aria-hidden><path d="M0 20 H92 L104 6 L114 32 L122 20 H240" /></svg>
        <h1>{song?.source.kind === 'youtube' ? "The video won't play" : song ? "The track won't load" : 'Map not found'}</h1>
        <p className="muted">{error}</p>
        <div className="play-error-actions">
          <button type="button" className="btn btn-primary" onClick={() => location.reload()}><Icon name="retry" /> Try again</button>
          <a className="btn btn-ghost" href={song ? href.song(song.id, difficulty) : href.home()}><Icon name="back" size={16} /> Back</a>
        </div>
      </motion.div>
    </div>
  );
}
