import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ApiError, api } from '../../api/client';
import type { Difficulty, Song, SongSummary, VideoMatch } from '../../api/types';
import { stopSong, unlockAudio } from '../../audio/playback';
import { canListen, ListenError, listenTo, mapHeard, requestTabAudio } from '../../mapping/listen';
import { canSplit, prefetchStemModel } from '../../mapping/stemModel';
import { ensomiBase, prefetchEnsomi, studyWanted } from '../../mapping/ensomiModel';
import { ytCue, ytPause, VideoError } from '../../audio/youtube';
import { holdQuiet } from '../../lib/quiet';
import { fallbackNote, listenProblem, songFromListening, type Charted } from '../../mapping/generate';
import { bus } from '../../lib/bus';
import { href, navigate } from '../../lib/router';
import { upsert, useSearch } from '../../library/songs';
import { notMapped, useVideoSearch } from '../../library/videos';
import { enterRise } from '../../lib/entrance';
import { FrameTrace } from '../FrameTrace';
import { Icon } from '../Icon';
import { SongRow } from '../SongRow';
import { ServerNote } from '../ServerNote';
import { isWaking, useServer } from '../../lib/server';
import type { ScopeHandle } from '../generate/ListenScope';
import { GenerateDialog, type BuildWay, type Flow, buildProgress, titleCase } from '../generate/GenerateDialog';
import { VideoResults } from './VideoResults';
import { edits } from '../../library/near';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** A title's core: no brackets, no "feat." credits ("One Dance (feat. Wizkid & Kyla)" is "one dance"). */
const core = (s: string) => norm(s.replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s(feat|ft|featuring)\.?\s.*$/i, ' '));

/**
 * Name a Song: the player types a title and an artist; every song the AI has mapped is searched
 * as they type. Pick a result to put it on stage. A song that isn't mapped yet: once the typing
 * pauses, its videos on YouTube come up under the results (VideoResults), to preview and to choose
 * the one to generate a beatmap from.
 */
export function NameSong({ onStage, difficulty, enterDelay = 0 }: { onStage?: string; difficulty: Difficulty; enterDelay?: number }) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const search = useSearch(title, artist);
  const server = useServer();
  const [flow, setFlow] = useState<Flow | null>(null);
  const [asked, setAsked] = useState({ title: '', artist: '' });
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const artistRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  /** The Generate button last used (focus goes back to it when the dialog closes). */
  const lastGenerate = useRef<HTMLElement | null>(null);
  const scope = useRef<ScopeHandle>(null);

  const typed = title.trim() || artist.trim();
  // The song typed is already mapped: it comes up in the results, and YouTube shows other songs of
  // the name, never that song again (notMapped; the server leaves the bank's own videos out too).
  const want = core(title), by = norm(artist);
  // (A slip of the keys counts: "once dance" is One Dance.)
  const sameTitle = (t: string) => core(t) === want || edits(core(t).replace(/ /g, ''), want.replace(/ /g, '')) <= (want.length >= 7 ? 2 : 1);
  const mapped = want.length >= 3 && search.results.some((r) => sameTitle(r.title) && (!by || norm(r.artist).includes(by) || by.includes(norm(r.artist))));
  // Its videos on YouTube, once the typing pauses (each search costs quota, and is kept).
  const found = useVideoSearch(title, artist, !!title.trim());
  // Without the mapped songs the search turned up: those are played from the bank, not mapped again.
  const shown = useMemo(() => notMapped(found.results, search.results), [found.results, search.results]);
  const videos = useMemo(() => ({ ...found, results: shown }), [found, shown]);

  const type = (field: 'title' | 'artist', v: string) => {
    if (field === 'title') setTitle(v); else setArtist(v);
    setError(null);
    bus.emit('typing', { length: (field === 'title' ? v : title).length + (field === 'artist' ? v : artist).length });
  };

  const pick = (r: SongSummary) => navigate(href.song(r.id, difficulty));

  const close = () => {
    abort.current?.abort();
    ytPause();
    setFlow(null);
    bus.emit('intensity', 0.15);
    // Back where the player was: the Generate button they used (enabled again once the dialog is gone).
    setTimeout(() => lastGenerate.current?.focus({ preventScroll: true }), 50);
  };

  async function finish(song: Song, linger = 900) {
    upsert(song);
    setFlow((f) => f && { ...f, step: 'done', progress: 1 });
    await new Promise((r) => setTimeout(r, linger));
    setFlow(null);
    bus.emit('intensity', 0.15);
    navigate(`${href.song(song.id, difficulty)}&fresh=1`);
  }

  function failed(e: unknown, prefix = '') {
    if ((e as Error).name === 'AbortError') return;
    ytPause();
    setFlow(null);
    bus.emit('intensity', 0.15);
    const known = e instanceof ApiError || e instanceof VideoError || e instanceof ListenError;
    if (!known) console.error('Generate beatmap failed:', e);
    const msg = known ? e.message : "Couldn't map that one. Try again.";
    setError(prefix ? `${prefix} ${msg}` : msg);
  }

  /** The fallback: a fan-made chart, played from the same video. */
  async function fromFanChart(video: VideoMatch, note: string) {
    const signal = abort.current?.signal;
    setFlow({ step: 'fan', video, progress: buildProgress('fan', 0.5), label: 'Finding a Fan-Made Chart', note });
    try {
      const seconds = video.seconds ?? ((await ytCue(video.videoId).catch(() => 0)) || undefined);
      const song = await api.fanChart({ title: video.songTitle, artist: video.songArtist, videoId: video.videoId, seconds }, signal);
      await finish(song);
    } catch (e) {
      failed(e, note);
    }
  }

  /** Generate beatmap, for the video the player chose (VideoResults): ready to listen to it. */
  async function generate(video: VideoMatch, from: HTMLElement) {
    if (flow) return;
    lastGenerate.current = from;
    setError(null);
    unlockAudio().catch(() => {});
    // Whatever was previewing stops: the video is about to need the sound.
    stopSong();
    abort.current = new AbortController();
    setAsked({ title: video.songTitle, artist: video.songArtist });
    bus.emit('intensity', 0.6);
    if (!canListen()) { await fromFanChart(video, fallbackNote(new ListenError('', 'unsupported'))); return; }
    setFlow({ step: 'ready', video, progress: 0 });
  }

  /** "Listen and map": straight from the click, because Chrome only shares a tab after one. */
  /** Listening didn't work: back to the start, with what went wrong and a Try again button. */
  function listenFailed(video: VideoMatch, e: ListenError | null) {
    ytPause();
    setError(null);
    setFlow({ step: 'ready', video, progress: 0, problem: listenProblem(e) });
  }

  async function listen() {
    const video = flow?.video;
    if (!video || flow.step !== 'ready') return;
    const signal = abort.current?.signal;
    let stream: MediaStream;
    stopSong(); // nothing but the video may be heard while it listens
    try {
      stream = await requestTabAudio();
    } catch (e) {
      // Browsers that can't share a tab's sound at all fall back to a fan chart; otherwise, say why.
      if (e instanceof ListenError && e.reason === 'unsupported') await fromFanChart(video, fallbackNote(e));
      else listenFailed(video, e instanceof ListenError ? e : null);
      return;
    }
    setFlow({ step: 'listen', video, progress: buildProgress('listen'), label: 'Listening to the Song' });
    // The build's progress only moves forward; each step says what it's doing in title case.
    // Which way the build goes (BUILDS): split where the browser can split songs (known early).
    let way: BuildWay = 'split';
    const step = (label: string, part: Parameters<typeof buildProgress>[0], p = 0) =>
      setFlow((f) => (f && f.step !== 'done' ? { ...f, label: titleCase(label), progress: Math.max(f.progress, buildProgress(part, p, way)) } : f));
    // The trained mapper charts the song (ensomi.ts): its model (about 120 MB, cached after the
    // first time) downloads while the song is listened to. With WebGPU the song is split into its
    // parts after the listen (stems.ts; the splitter's model, about 172 MB, likewise): its lines
    // make the charts. Unless splitting is switched off (canSplit: NO_STEMS_KEY).
    const base = ensomiBase();
    const split = canSplit();
    let fetched = 0;
    const fetching = base ? prefetchEnsomi(base, (p) => { fetched = p; }).catch(() => {}) : null;
    void split.then((yes) => { way = yes ? 'split' : 'whole'; if (yes) prefetchStemModel().catch(() => {}); });
    try {
      const heard = await listenTo(stream, {
        videoId: video.videoId, seconds: video.seconds, signal,
        onProgress: (p) => setFlow((f) => (f && f.step === 'listen' && Math.abs(f.progress - buildProgress('listen', p)) > 0.002 ? { ...f, progress: buildProgress('listen', p) } : f)),
        onHear: (pos, rms, low, mid, high) => scope.current?.hear(pos, rms, low, mid, high),
      });
      setFlow((f) => ({ step: 'map', video, progress: Math.max(f?.progress ?? 0, buildProgress('beat', 0, way)), label: 'Finding the Beat' }));
      // The model's download usually finishes during the song; if not, it finishes first (once).
      if (fetching) {
        const shown = setInterval(() => { scope.current?.mapping('getting the trained mapper', fetched); step('getting the AI mapper', 'beat', fetched); }, 250);
        await fetching;
        clearInterval(shown);
        if (signal?.aborted) return;
      }
      const mapped = await mapHeard(heard.pcm, heard.sr, {
        split: await split,
        ...(heard.stereo ? { stereo: heard.stereo } : {}),
        trained: base ? { base, title: video.songTitle, artist: video.songArtist, ...(studyWanted() ? { study: true } : {}) } : undefined,
        onProgress: (what, p) => {
          scope.current?.mapping(what, p);
          // The worker's steps: the beat, the song split (its model first), every note.
          const part = /split/.test(what) ? 'split' : /note/.test(what) ? 'notes' : 'beat';
          step(what, part, /getting/.test(what) ? (p ?? 0) * 0.3 : p ?? 0);
        },
        onStage: (stage, p) => {
          scope.current?.trained(stage, p);
          if (stage === 'voice') step('hearing the singing and the instruments', 'voice', p);
          else if (stage === 'load') step('getting the AI ready', 'load', p);
          else if (stage === 'listen') step('the AI listening to the song', 'ai', p);
          else step(stage === 'again' ? 'charting the song again, busier' : 'charting the song', 'chart', p);
        },
        onChart: (p) => scope.current?.progress(p),
        signal,
      });
      // What was measured settles into the field (every sound, the bar lines) while the AI charts it.
      {
        const r = mapped.result, spb = 60 / r.bpm;
        const bars: number[] = [];
        for (let b = r.offset; b < r.offset + r.lengthBeats * spb; b += spb * 4) bars.push(b);
        scope.current?.sounds(r.events.map((e) => ({ sec: e.sec, band: e.band === 'low' ? 0 : e.band === 'mid' ? 1 : 2, strength: e.strength })), bars);
      }
      // The trained mapper charts it from the audio; if it can't, the onset mapper's own charts.
      setFlow((f) => ({ step: 'chart', video, progress: Math.max(f?.progress ?? 0, buildProgress('voice', 0, way)), label: f?.label ?? 'Charting the Song' }));
      const trained = mapped.trained ? await mapped.trained : null;
      // (Dev: what the steps after the model worked from, for tools/remap-bank.mjs --study.)
      if (trained && 'study' in trained && trained.study) (window as unknown as { __rythmStudy?: unknown }).__rythmStudy = trained.study;
      if (signal?.aborted) return;
      const r = mapped.result;
      const charted: Charted = trained && 'charts' in trained
        ? { charts: trained.charts, mapper: trained.mapper, ...(trained.sections?.length ? { sections: trained.sections } : {}) }
        // (The dev tools say why the trained mapper didn't chart it.)
        : { charts: r.charts, mapper: r.report.mapper, ...(trained ? { fallback: `the trained mapper failed: ${trained.failed}` } : {}) };
      // The trained mapper's Easy, Medium and Hard get their checks one after another (~0.45 s
      // each) while the song is saved; the tiles land after that.
      const ticked = trained && 'charts' in trained ? new Promise((r) => setTimeout(r, 1500)) : null;
      // The song measured again on the trained mapper's beat grid, when that replaced the first one.
      const measured = trained && 'charts' in trained && trained.result ? { ...mapped, result: trained.result } : mapped;
      step('saving the map', 'save', 0.2);
      const song = await api.createSong(songFromListening(measured, video, heard, charted));
      step('saving the map', 'save', 1);
      await ticked;
      if (signal?.aborted) return;
      // Show the map landing on the sound it came from, then open it.
      const spb = 60 / song.bpm, at = song.source.offset ?? 0;
      scope.current?.tiles(song.charts.ultra.notes.map((n) => ({ time: at + n.t * spb, lane: n.lane })),
        { easy: song.charts.easy.notes.length, medium: song.charts.medium.notes.length, hard: song.charts.hard.notes.length, ultra: song.charts.ultra.notes.length });
      await finish(song, 3200);
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      if (e instanceof ListenError) { listenFailed(video, e); return; }
      failed(e);
    }
  }

  // "/" anywhere on the menu jumps to the search (unless the player is already typing somewhere).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"], dialog')) return;
      e.preventDefault();
      document.getElementById('song-title')?.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  // Escape cancels, like the Cancel button (not once the map is saved).
  // Quiet while the dialog is open: the video is the sound, and the listening pass hears the whole
  // tab, so the stage's preview and the menu music stop (and come back after).
  const open = !!flow;
  useEffect(() => { holdQuiet('generate', open); return () => holdQuiet('generate', false); }, [open]);

  const step = flow?.step;
  useEffect(() => {
    if (!step || step === 'done') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [step]);

  // Show the video as soon as it's found, so the player knows what will play.
  const videoId = flow?.video?.videoId;
  useEffect(() => {
    if (!videoId) return;
    ytCue(videoId).then((d) => {
      if (d) setFlow((f) => (f?.video && !f.video.seconds ? { ...f, video: { ...f.video, seconds: d } } : f));
    }).catch((e) => { if (flow?.step === 'ready') failed(e); });
  }, [videoId]);

  // Arrow keys move between the fields, the mapped songs and the videos' buttons.
  const navItems = () => [...(resultsRef.current?.querySelectorAll<HTMLButtonElement>('button.result, [data-nav]:not(:disabled)') ?? [])];
  const toList = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown') return;
    const first = navItems()[0];
    if (first) { e.preventDefault(); first.focus(); }
  };
  const inList = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = navItems();
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    if (e.key === 'ArrowDown' && i < items.length - 1) { e.preventDefault(); items[i + 1].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? items[i - 1] : artistRef.current)?.focus(); }
  };

  return (
    <motion.section className="name-song" aria-labelledby="name-title" variants={enterRise} custom={enterDelay}>
      <FrameTrace r={17} />
      <h2 id="name-title" className="name-heading">Name a Song</h2>
      <form className="name-fields" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="line-field">
          <span className="label">Title</span>
          <input id="song-title" value={title} maxLength={120} autoComplete="off" spellCheck={false} disabled={!!flow}
            onChange={(e) => type('title', e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); artistRef.current?.focus(); } toList(e); }} />
        </label>
        <label className="line-field">
          <span className="label">Artist</span>
          <input id="song-artist" ref={artistRef} value={artist} maxLength={120} autoComplete="off" spellCheck={false} disabled={!!flow}
            onChange={(e) => type('artist', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); navItems()[0]?.focus(); }
              toList(e);
            }} />
        </label>
      </form>

      <div className="search-results" ref={resultsRef} onKeyDown={inList} aria-live="polite" aria-busy={search.status === 'searching'}>
        {typed && search.status === 'error' && !isWaking(server.state) && (
          <div className="results-note" role="alert">
            <p>{search.error}</p>
            <button type="button" className="btn btn-sm" onClick={search.retry}><Icon name="retry" size={15} /> Try again</button>
          </div>
        )}
        {typed && search.results.length > 0 && (
          <ul className="result-list" ref={listRef} aria-label="Mapped songs">
            <AnimatePresence initial={false}>
              {search.results.map((r, i) => (
                <SongRow key={r.id} song={r} index={i} on={r.id === onStage} onPick={() => pick(r)} />
              ))}
            </AnimatePresence>
          </ul>
        )}
        {/* A sleeping server: say so while the searches wait for it. */}
        <ServerNote when={!!typed && (search.status !== 'done' || videos.status === 'searching' || videos.status === 'error')} />
        {typed && search.status === 'searching' && search.results.length === 0 && (
          <div className="result-list" aria-hidden>{[0, 1].map((i) => <div key={i} className="result skeleton" />)}</div>
        )}
        {typed && search.status === 'done' && search.results.length === 0 && (
          <p className="results-hint muted">No beatmap for that yet.</p>
        )}
        {/* The song's videos on YouTube (the bank's left out), to preview and to map the one chosen. */}
        {typed && (title.trim()
          ? <VideoResults search={videos} busy={!!flow} onStage={onStage} onGenerate={generate} others={mapped} />
          : <p className="results-hint muted">Add the title (or paste a YouTube link) to find the song on YouTube.</p>)}
        <AnimatePresence>
          {error && (
            <motion.p className="form-error" role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>{error}</motion.p>
          )}
        </AnimatePresence>
      </div>

      <GenerateDialog flow={flow} asked={asked} scope={scope} onListen={listen} onCancel={close} />
    </motion.section>
  );
}
