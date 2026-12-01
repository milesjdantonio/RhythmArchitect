/**
 * Where a run is. resuming: back from the pause, counting 3, 2, 1 before the song carries on.
 * buffering: a YouTube song's video stalled, the game held until enough has loaded; lagging: it
 * keeps stalling, the "your connection is slow" card (game/lag.ts).
 */
export type Phase = 'loading' | 'ready' | 'starting' | 'playing' | 'paused' | 'resuming' | 'buffering' | 'lagging' | 'failing' | 'results' | 'error';
