// The song's videos on YouTube, for the player to preview and choose from before mapping one
// (GET /api/youtube/search). A search by name costs YouTube quota (about 1% of a day's), so it runs
// only once the typing has paused, never for a song already mapped, and each one is kept for the
// session (the server keeps them too).

import { useEffect, useState } from 'react';
import { ApiError, api } from '../api/client';
import type { SongSummary, VideoMatch } from '../api/types';
import { norm } from './near';
import { useServer } from '../lib/server';

/** How long the typing must pause before YouTube is searched. */
export const PAUSE_MS = 900;
/** The shortest title that is searched (a pasted link is always longer). */
const MIN_TITLE = 3;

export interface VideoSearch {
  /** The videos, best first (the last search's, while a new one is waiting or running). */
  results: VideoMatch[];
  /** idle: nothing to search. waiting: for the typing to pause. */
  status: 'idle' | 'waiting' | 'searching' | 'done' | 'error';
  error?: string;
  retry: () => void;
}

const kept = new Map<string, VideoMatch[]>();
const keyOf = (t: string, a: string) => `${t.toLowerCase().replace(/\s+/g, ' ')}\n${a.toLowerCase().replace(/\s+/g, ' ')}`;

/** The videos for what was typed, while `on` (the typed song isn't already mapped). */
export function useVideoSearch(title: string, artist: string, on: boolean): VideoSearch {
  const t = title.trim(), a = artist.trim();
  const key = on && t.length >= MIN_TITLE ? keyOf(t, a) : null;
  const [state, setState] = useState<Omit<VideoSearch, 'retry'>>({ results: [], status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  // Asked again when the song server comes up (a search that failed while it slept).
  const { ups } = useServer();
  useEffect(() => {
    if (key === null) { setState({ results: [], status: 'idle' }); return; }
    const done = kept.get(key);
    if (done) { setState({ results: done, status: 'done' }); return; }
    const ctrl = new AbortController();
    setState((s) => ({ results: s.results, status: 'waiting' }));
    const timer = setTimeout(() => {
      setState((s) => ({ results: s.results, status: 'searching' }));
      api.searchVideos(t, a, ctrl.signal)
        .then((results) => { kept.set(key, results); setState({ results, status: 'done' }); })
        .catch((e) => {
          if ((e as Error).name === 'AbortError') return;
          setState({ results: [], status: 'error', error: e instanceof ApiError ? e.message : "Couldn't search YouTube. Try again." });
        });
    }, PAUSE_MS);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [key, attempt, ups]);
  return { ...state, retry: () => { if (key) kept.delete(key); setAttempt((n) => n + 1); } };
}

/** A title without its brackets and featured artists ("One Dance (feat. WizKid & Kyla)" → "one dance"). */
export const coreTitle = (s: string) => norm(s.replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s(feat|ft|featuring)\.?\s.*$/i, ' '));

/**
 * The videos that aren't a song already mapped (`mapped`: the bank's songs the search turned up):
 * typing "One" brought up One Dance, mapped, and YouTube's One Dance uploads under it too (the
 * user, Dec 2: a mapped song shouldn't come up again on YouTube; other songs of the name should).
 * A video is the song when its title has the song's title in it, and for a one-word title (Coffin)
 * the artist too, so other songs that share the word stay.
 */
export function notMapped(videos: VideoMatch[], mapped: Pick<SongSummary, 'title' | 'artist'>[]): VideoMatch[] {
  const songs = mapped.map((m) => ({ title: coreTitle(m.title), artist: coreTitle(m.artist.split(/,|&|x|and/i)[0] ?? '') })).filter((m) => m.title);
  if (!songs.length) return videos;
  const has = (text: string, words: string) => !!words && ` ${norm(text)} `.includes(` ${words} `);
  return videos.filter((v) => !songs.some((m) => {
    const text = `${v.title} ${v.songTitle}`;
    if (!has(text, m.title)) return false;
    return m.title.includes(' ') || has(`${v.title} ${v.channel} ${v.songArtist}`, m.artist);
  }));
}
