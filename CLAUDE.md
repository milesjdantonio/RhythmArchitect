# Rhythm Architect: guidance for Claude

The product: a player asks for a real song; the AI maps it into a 4-lane beatmap (Easy, Medium,
Hard, Ultra); they play it. The AI does not make music. Market and word everything that way.

The mapper's history (each round's measurements, what was tried and left out) is in git history:
`git log -p -- CLAUDE.md` before Dec 1, 2026. Look there before re-trying an idea.

## Where things are

- The whole game is in `frontend/`: run every `npm` command from there. Paths below are relative to
  `frontend/` unless they start with `docs/`, `backend/` or `src/java`.
- Read [README.md](README.md) for the layout, [docs/api.md](docs/api.md) for the backend contract.
- Code by area: `src/audio/` (playback.ts, youtube.ts, ambient.ts), `src/mapping/` (the Generate
  pipeline: listening, beats, automap, charts, ensomi (the trained mapper), beatmap, repeats, thin,
  lanes, leadline, sections (the song's form), shape, drops, osu), `src/library/` (song cache,
  search, bank), `src/game/` (rules), `src/stage/` (3D stage), `src/background/`, `src/intro/`,
  `src/screens/` (Play's hooks in `screens/play/`), `src/components/` (shared, plus `menu/`,
  `play/`, `generate/`). The mock backend and its songs are in `mock-server/`.
- The real backend is `backend/` at the repo root (Java 25, Spring Boot, Maven; see
  `backend/README.md`): the same routes as the mock. The game's own Java classes (`Song`, `Note`,
  `Queue`, `SongWriter`...) are in `src/java/main/` at the repo root (package `main`, built into the
  backend; no libraries, no view: `ModelDemo` drives them with plain `javac`), their JUnit tests in
  `src/test/main/` (beside `src/java/`, so IDEs read both roots; run by `./mvnw test` or VS Code's
  Testing panel), and the built-in songs' charts for them in `src/java/charts/`
  (`node tools/export-charts.mjs` from `frontend/`).
- This is a CS 2114 project: the README's Reflection, Next Steps and Attribution sections follow
  the course rubric; keep them true when things change. `Main` (the controller) and `Score` are
  Darsh's: don't write them. Haniya isn't credited in the README (she didn't work on it).
- No AI runs on the server. Its built-in songs are `backend/src/main/resources/seed/songs.json`
  (`node tools/export-seed.mjs` from `frontend/` after they change). Run `./mvnw test` there after
  changing it.

## The controller and the server's checks

- Every run (practice too, its stretch via `Song.getChartBetween`) also plays through `Main` on the
  server (`PlayController`, `POST /api/play`, `/api/play/:run/inputs`; the game's side:
  `src/game/controllerLink.ts`; the mock's copy of Main's rules: `mock-server/play.ts`). Presses
  and the clock go to it; the game's judged run goes too and the model confirms the score
  (`RunReplay`: the chart's queue, then `GameScore`). The run panel shows the confirmed score and
  the presses reviewed (the course's "view through the controller into the model").
- Every input is reviewed before Main sees it (`InputReview`; the mock's copy
  `mock-server/review.ts`, the same rules and cases: `InputReviewTests`, `review.test.ts`):
  malformed, out of order, past the end and double presses never reach Main; a run faster than real
  time, with more presses than hands make, or claiming hits nobody pressed for is flagged.
- A best is kept only from a run the controller reviewed and passed, once (the scores route's `play`
  run id, `PlayController.keep`: 422/409 otherwise), so the game waits for the controller to have
  the whole run before it sends the score; the backend limits run starts per client and calls per
  run (429). Backend tests send scores through `Reviewed.play`. The browser still judges each press
  at once.
- Songs the trained mapper charted before ladder 2 (`thin.ts` `LADDER`, `report.ladder`) are made
  again from their Ultra when first opened (`upgrade.ts` `rethinSong`, `PUT /api/songs/:id/charts`:
  every tile must be one of their Ultra's).
- The server takes every song into the model (`backend/.../songs/SongModel.java`: the bank's JSON →
  `SongWriter.writeSong(..., tiles)` → `main.Song`); new songs and fan charts it can't take in are
  refused (`NewSongCheck`). The bank itself stays JSON.

## The song bank and the server

- The bank is a JSON file, or Supabase when `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are set
  (`SupabaseSongs`: its REST API with Java's own HTTP client, no driver or pool, so boots stay fast;
  `docs/supabase.md`, `docs/supabase.sql`). The browser never talks to Supabase.
- The live bank holds real songs only: the built-in test tracks (Neon Blueprint, Ink and Fury, The
  Restless Stacks) were deleted from it on Nov 19. They stay in the seed and the mock as test
  fixtures; the seed fills only an empty bank, and coming back from a Supabase outage never carries
  built-ins over (`loadRemote`).
- Keep the backend's boot quick (a sleeping free server wakes on the first visit): no startup work
  beyond Spring's own (the bank is read in the background, `SongStore.warm`), and the Docker image
  keeps its AOT cache step (its training start and `CMD` share one set of JVM options,
  `JDK_JAVA_OPTIONS`: a 256 MB heap, capped class and code space, serial GC; the whole process must
  stay under Render's 512 MB, and 384 MB of heap went over it on Dec 3; see the Dockerfile's comments). No screen waits for it: while `/api/health` doesn't answer, the places
  waiting on the server say so with `ServerNote` (`src/lib/server.ts`).
- YouTube videos must be songs (`notSongReason` in `mock-server/match.ts`, `Matching` in the
  backend: the same rules and the same test cases). Setting up the API key: `docs/youtube-api.md`.
- Keep the API types (`src/api/types.ts`), the mock (`mock-server/api.ts`) and the Spring Boot
  backend in step.

## Layout (fixed by the user)

- Left = title + AI. **Name a Song**: title + artist fields that search every mapped song as you
  type; under the results, for a song not mapped yet, its videos **On YouTube** (best few, best
  first: `src/components/menu/VideoResults.tsx`, `GET /api/youtube/search`), each with Preview (it
  plays in its own player under its row) and Generate beatmap for that video; no presets, no mapper
  notes. YouTube is searched only once the typing pauses (`src/library/videos.ts`), and each search
  is kept (quota). A song already mapped still gets its YouTube results, headed "Other songs on
  YouTube": other songs of the name, never a mapped song the search turned up (`notMapped` in
  `src/library/videos.ts`; the server also leaves out the bank's own videos). The search takes
  near misses (`src/library/near.ts`, backend `Text.searchMatch`, the same cases). Then the **Favorites**
  drop-down with its own search.
- The **music bank** is its own screen (`src/screens/MusicBank.tsx`, `#/bank`, `GET /api/library`):
  every song A to Z with a search and a letter rail, opened by the Bank button under the settings
  gear (beside the gear: **How to play**, `src/components/HowToPlay.tsx`; its numbers come from the
  rules). The menu's song keeps playing there; a pick plays right there (its "Now playing" card
  holds a YouTube song's video, and a Play button goes back to the menu with that song on stage, its
  preview carrying on). Esc goes back to the menu likewise (`handOverPreview` / `takePreview`).
- Right = gameplay only: a Rive waiting screen until a song is picked; then the stage (60-75% of the
  height) and, at the very bottom, cover + song name + favourite star, Preview/Play and difficulty
  (a YouTube song's video takes the cover's spot; nothing goes over the stage). No scrolling.
- A three-second opening plays on every page load (`src/intro/WorldIntro.ts`; a Rive orbit without
  WebGL), waits for a click, then plays a three-second launch (`CHARGE_MS`, `FLIGHT_MS`;
  `src/lib/entrance.ts`): keep that hand-off to transforms and opacity, and nothing heavy on the
  main thread during it (the audio is only woken in the click; its synths are built after the title
  lands).

## Gameplay rules

- **Every tile is a note in the song, at the moment it's heard.** No filler, nothing random, holds
  only where a sound rings. No sound on key presses: the song is the sound; synth songs play every
  chart note themselves.
- 4 lanes, keys D F J K by default (rebindable: `src/lib/keys.ts`; anything that shows or reads a key
  uses the player's binds, never hard-coded keys). Difficulty is density, holds, chords and speed,
  four steps each about half again the last: Easy (one at a time), Medium (8ths, a few chords on big
  hits), Hard (chords of two, taps under holds), Ultra (the whole chart). Keep every step about the
  same size. The same ladder everywhere: `thin.ts` `KEEP`, `charts.ts` `RULES`, `leadline.ts`
  `PROFILE`, `osu.ts`/`Osu.java`, `engine.ts` (windows, drain).
- Note speed is not a setting: each map sets its own (`fallTime(difficulty, bpm)` in
  `src/game/engine.ts`: `TRAVEL` per difficulty pulled by the tempo, `TEMPO_PULL`). The start card
  shows it.
- Scoring is `main.Score`'s rules (Perfect 100, Good 75, Early/Late 50, accuracy, combo) with the
  game's on top in `main.GameScore` (Score.java is Darsh's: add on top, don't edit it): points ×10
  (`POINT_SCALE`), the combo multiplier (×1-×5, ×5 is Fever), the held-note bonus, and
  **Overdrive**: a charge from accurate hits (Perfect 3, Good 2, Early/Late 1, a finished hold 3,
  out of 100); Space adds +1 per level for up to 60 tiles (`OVERDRIVE_LENGTH`), draining as the
  song plays too (`OVERDRIVE_DRAIN`, on the chart's clock so RunReplay counts the same), up to three
  levels; any miss ends it except in its grace (`OVERDRIVE_GRACE`, 3 song seconds after each
  press). Stray presses (a key with no tile) drain signal and charge, no points.
- **The grade is the score against the chart's best** (`parScore` in score.ts and
  `GameScore.parScore`: a perfect run, Overdrive set off as soon as charged): `gradeFor` S 85% / A
  65% / B 45% / C 25% (`GRADE_SHARES`), D below, F a failed run. The server grades the replayed
  score so (SongController).
- The run records `O` (Overdrive), `U` (its grace ended) and `X` (stray); the server refuses an
  Overdrive the charge couldn't pay for and a grace longer than the chart allows (`graceTiles`).
  The browser counts with the same rules (`src/game/score.ts`); the server checks the run against
  the difficulty's `Queue<Note>` (`RunReplay.fits`; the mock: `runFits`) and replays it. **Change
  both together**; `score.test.ts`, `GameScoreTest` and ApiTests share one run that must give the
  same numbers.
- Overdrive's looks are `src/game/overdrive.ts`: Neon, Eclipse (`mono` drains the sky) and Prism;
  strength is each look's `power`. Effects: Stage3D (`setOverdrive`, `setOverdriveReady`,
  `setOverdriveLow`), the sky's `overdrive` event, `components/play/OverdriveFx.tsx` (opacity-only:
  keep DOM shockwaves and big glows out, they cost frames at the press), `overdriveSweep` in
  playback.ts (never YouTube). Gold tiles were tried and removed.
- Practice mode (a part looped at 50%, 75% or 100%: `PRACTICE_SPEEDS`, `startSong`'s `rate`) is
  never saved, nor is an autoplay run.
- Dev tools live on the game screen (` key): autoplay (off/perfect; it never sets off
  Overdrive, so a perfect autoplay run grades below S), the note queue, clock, judgements, Overdrive, tuning, effects, **slow moments**
  (`game/slow.ts`: when frames fell, what was set off just before, and a log to download: ask the
  user for that log, don't guess), map data. Keep them working when gameplay changes.
- Where players miss: each scored run's tiles go to the server (`Song.heat`; backend `TileHeat`,
  mock `game/heat.ts`, cleared when a chart changes); `node tools/heat-report.mjs` sums them by
  pattern.

## Generating a beatmap

- No song generation: search pulls up mapped songs. Generate beatmap maps the YouTube video the
  player chose (YouTube's embedded player, `src/audio/youtube.ts`, docked visibly, 200px+, nothing
  over it, inert). A preview holds the menu's sound (`holdQuiet(..., { still: false })`).
- The browser listens to it once through tab capture (`src/mapping/listen.ts`, in
  `listen.worker.ts`) at full quality (the browser's own rate, both channels). Keep the listening
  pass light: while the Generate dialog is open (`holdQuiet`) the backdrop and stage preview hold
  still, and the capture runs on its own audio context (`listenCtx`).
- A listen that missed more than 5% of the song (`holesIn`, `missLimit` in `capture.ts`) is an
  error with a retry, not a map. The recording is placed by stretches of steady playback
  (`placeChunks`, `stretchInto`). **Debugging a real listen: ask for its log** (dev tools'
  "Download listen log"; `node tools/replay-listen.mjs <log.json>`), don't guess.
- The pipeline: the Beat This! tracker (`src/mapping/beats.ts`; its grid used when steady,
  `GRID_TRUST`; a straight one fine-tuned, `TUNE_GAIN`; on the beat map, `beatmap.ts`, a free-time
  stretch keeps its sounds' own times, `free`, and a steady stretch keeps one feel, 16ths or
  triplets, `settle`), `automap.ts` (every sound, the grid, the
  sections), then the charts:
  - **With WebGPU the song is split** (Demucs, `stems.ts`), its notes heard (Basic Pitch,
    `notes.ts`), the syllables found (`voice.ts`), and every difficulty is **the song's own lines**
    (`src/mapping/leadline.ts`): each 2-bar phrase follows a lead (the singing, else the strongest
    instrument) and a second part; lanes mirror the tune; the bar's skeleton beats kept first;
    returns of a section charted from its first time; the song's form (`sections.ts`) sets each
    section's density. The trained mapper isn't run then.
  - **Otherwise the trained mapper** (Ensomi R2, `src/mapping/ensomi.ts`, `@ensomi/runtime`;
    ~120 MB model pinned to one commit, `ensomiModel.ts`) charts it, every difficulty a subset of
    Ultra (`thin.ts`), lanes flowed (`lanes.ts` `flowChart`), shaped by the song (`shape.ts`).
    Placement: the beat map (`beatmap.ts`), repeats (`repeats.ts`).
  - Failing both, the onset mapper's charts (`charts.ts`); failing listening, an osu! fan chart
    (`mock-server/sources.ts`, `src/mapping/osu.ts`: only tiles and a loudness curve kept; never
    download commercial audio).
- **Star ratings** (`calibratedCharts`, `starTargets`): every chart is rated with osu!mania's star
  rating (`Chart.stars`). Easy is aimed at `EASY_STARS` (lines: `LEAD_EASY_STARS`), Medium and
  Hard at even steps up to Ultra, Ultra a little over its own rating (`ULTRA_PLUS`). Fixed targets
  for all three broke the ladder: don't go back to them.
- The Generate dialog's percentage is each step's measured share (`GenerateDialog.tsx` `BUILDS`):
  re-measure when the steps change. Listening shows `ListenScope.tsx` and `ListenAura.tsx`.
- Sync is automatic, never a hand-set offset: the Map Syncer (`src/audio/syncer.ts`,
  `src/mapping/sync.ts`); one Resync button (`resyncPlaying`). A listen's timing varies by tens of
  ms, so remakes line up with the old map (`remap-bank.mjs` `lineUp`).
- YouTube songs' clock follows the player (`followTime`). A lagging video holds the game
  (`src/game/lag.ts` `LagWatch`, `screens/play/useLagWatch.ts`, `LagCard`). e2e tests use a fake
  player (`tests/e2e/fake-youtube.js`) and switch the trained mapper and the split off
  (localStorage `rythm-architect:no-ensomi`, `rythm-architect:no-stems`).
- Test with `localhost`, not `127.0.0.1` (label music refuses IPs).

## Music

- The menu plays `src/audio/ambient.ts` (its own clock; single voices scheduled a second ahead,
  never a `PolySynth`) while no preview plays; quiet during the Generate dialog (`holdAmbient`).
- The end screen replays the song quietly (`setDuck`); back on the menu the menu takes it over.

## Look and feel

- Tetris Effect: deep space, light, thin wide type, hairline frames, particles that move with the
  music. Keep text readable over effects: panels have clear borders and solid backing (no
  `backdrop-filter`: it re-blurs every frame).
- **The notes first**: tiles draw over every effect, big moments burst from the sides of the track
  (`EDGE`), judgements sit under the hit line, callouts go on the right (`ComboCallout.tsx`); no
  camera rock or zoom kicks; a veil (`VEIL`) darkens the track under the tiles.
- The HUD is one see-through run panel at the top left (`PlayHud.tsx`); the lanes stay centred.
- A failed run plays out before the results (`Stage3D.fail`, `windDown`, "Signal lost").
- Settings → Background: Dynamic or a fixed theme (`src/background/themes.ts`, `forward()` in
  `background/host.ts`). The backdrop (`src/background/scene.ts`) follows the song (drops,
  sections, loudness), not the combo. Keep it cheap.
- **Drop mode**: a drop is a stretch (`src/mapping/drops.ts` `songDrops`, else `dropZones` in
  `cues.ts`), followed on the song's clock (`screens/play/useDropMode.ts`): `Stage3D.setDrop`, the
  sky's `drop` event, `DropFx.tsx`.
- Styles: `src/styles/` has one sheet per area. Rive files are generated by code in
  `tools/rive/art/`: change the art script, then `npm run rive`, `npm run rive:bake`,
  `npm run rive:check`. Every Rive slot needs a fallback.

## Performance

- Effects live in `src/stage/Stage3D.ts` (pooled; **never allocate per frame**); GLSL in
  `stage/shaders.ts` with a TSL twin for each in `stage/gpu.ts` (change both).
- The game screen is "one stage" (`src/lib/perf.ts`): the stage in a worker (`stage/proxy.ts`,
  `stage.worker.ts`) drawing the backdrop too (`stage/sky.ts`), soft effects at half resolution,
  Rive bursts baked to sprite sheets (`stage/bursts.ts`), WebGPU where available. Menus: the sky in
  `background/sky.worker.ts`, the preview a `StageProxy`; at most `MENU_FPS`. Dynamic resolution
  goes by the page's frames (`pageFrame`).
- The run panel's numbers live in stores (`lib/store.ts`), so Play re-renders only when its look
  changes. Every profile uses the lite UI effects (transform and opacity only).
- Keep the 2D fallback (`src/game/render.ts`) working.
- **Graphics levels** (`lib/graphics.ts`): Auto picks Simple (2D stage, still background), Light or
  Full from the machine. Settings lists the minimum requirements; keep them true.
- **Safari** (Mac, and every browser on iPhone and iPad; `isWebKit`): plays like the others since
  Dec 2026 (it was shut out before, until these were found). Safari draws with WebGL; its
  workers have no animation frames (the page sends `pulse`); in shaders never `pow()` a base that
  can go negative or `smoothstep` with edge0 >= edge1 (Apple's GPUs answer NaN). Judge by
  screenshots from a Mac. Also: no NaN may reach a vertex attribute (a JS `Math.pow` of a
  negative base in a step function drew sparks as white discs); no canvas-gradient texture that
  is stretched big (Safari dithers gradients with coloured noise: compute the pixels); Playwright's
  WebKit is newer than Safari (its workers have animation frames), so check in real Safari:
  Develop → Allow Remote Automation, then drive it with `safaridriver` (WebDriver screenshots).
  In Low Power Mode Safari caps the page at 30 frames a second (not a stage worker's own frames):
  frame-time rules must go by the rate frames come at, not a fixed 60 a second (dynamic resolution).

## After a change

- After changing the mapper (`ensomi.ts`, `thin.ts`, `leadline.ts`, the beat grid): run
  `node tools/map-bench.mjs` (the synthetic band of `tests/bench/band.ts`), and for the song's own
  lines `node tools/replay-study.mjs .data/remap/*.study.json` (saved listens replayed offline;
  one study a song). Against human charts: `node tools/map-pop.mjs` (fan charts of real pop songs)
  and `python -I tools/fetch-cc-sets.py <folder outside the repo>` then
  `node tools/map-human.mjs <folder>` (Creative Commons charts; credits in NOTICE.md).
- Real-listen tests remake only One Dance and Open Your Eyes, never the whole bank
  (`node tools/remap-bank.mjs --only=<ids>`, in a real Edge window; `--apply` to save).
- After changing `src/mapping/automap.ts` or `charts.ts`, run `npm run map`; the band benchmark
  (`tests/unit/automap-band.test.ts`) must keep finding the notes.
- Before finishing (in `frontend/`): `npx tsc -b`, `npm test`, `npm run test:e2e`, `npm run build`.
  On this Windows box run vitest from a path that starts with an upper-case `C:` (lower-case `c:`
  makes every suite fail with "reading 'config'"). Write multi-line scripts with the file tool, not
  shell heredocs.
- OneDrive can lock `backend/target`, so `./mvnw test` here may reuse stale classes. After changing
  Java, build a fresh copy outside OneDrive: `git archive HEAD backend src/java src/test | tar -x -C
  <temp dir>`, then `./mvnw -B test` there.
