# Rhythm Architect

**Find a song. Turn its audio into a beatmap. Play it.**

Search by song title and artist. If the song is already mapped, load its saved chart. If it is new,
choose the YouTube upload you want, preview it, and let Rhythm Architect listen to that recording
once. The mapping models run in your browser: they analyse the beat, identify note attacks, and
build four playable charts. You play the original music; Rhythm Architect maps it rather than
generating a replacement song.

The four difficulties form one ladder:

- **Easy** — the strongest, most obvious notes, spaced for a first playthrough.
- **Medium** — a denser selection, with more closely spaced notes and occasional chords.
- **Hard** — more of the detected notes, more chords, and taps between longer holds.
- **Ultra** — the densest chart, retaining nearly all of the trained mapper's selected notes and
  the largest chords. Ultra was added as the D4 change feature.

The stage responds to the music with light, motion, and effects. The goal is to make the song
itself the centre of the experience: the AI does not make music; it maps the music you choose.

### Three project demo tracks

| **Song** | **Audio** | **Map** |
|---|---|---|
| Neon Blueprint | Built-in synth | Hand-mapped to show every effect |
| Ink and Fury (organ toccata, C minor) | Real audio | Onset mapper |
| The Restless Stacks (waltz, D minor, 3/4) | Real audio | Onset mapper |

The mock bank also includes *One Dance* as a YouTube/fan-chart example. The two composed real-audio
demo tracks were created for SchmollCrossword (MIT); see [NOTICE.md](NOTICE.md).

**See it play:** `npm run video` records real gameplay to `docs/media/gameplay.webm` (no sound;
the recordings are made locally and kept out of the repo). It shows the intro, searching for a
song, a bot playing *Ink and Fury* on Hard, *One Dance* from YouTube, and the hand-mapped test song
played with misses and results.
`npm run video:overdrive` records the Overdrive update to `docs/media/overdrive.webm`, including
the three Overdrive levels, the key settings, the Practice picker, and a 75% practice loop.

## Project 3: Final build (Deliverable 5)

CS 2114 · Software Design & Data Structures · Fall 2026. This is the final build of Rhythm Architect.
It documents the working application, how to run the frontend and backend, how to run the test
suites, the model/view separation, the Ultra difficulty D4 change feature, and the final class/test-file
attribution and GenAI note. The project began with a Java model and a planned AI chart generator;
the finished product is a browser-based rhythm game with a Java model, a React/TypeScript view,
and a Spring Boot service for song data and related API operations.

### Run the model (no view)

The model is plain Java with no libraries: `Node` and `Queue` (first in, first out), `Note`, the enums,
`Song` (one `Queue<Note>` per difficulty), `SongWriter` (builds a `Song` from a chart), and `Score`
(tracks hit points, misses, combos, accuracy, and high scores). It knows nothing about the view or
the server.

**A tiny driver.** `ModelDemo` reads a real chart (the game's built-in songs are exported to
`src/java/charts/`), writes its `Song`, plays one difficulty's note queue front to back, checks the
notes come out in time order, and shows the model turning down bad charts. From the repo root
(Java 17 or newer):

```bash
javac -d out src/java/main/*.java
java -cp out main.ModelDemo                                         # One Dance, Easy
java -cp out main.ModelDemo src/java/charts/ink-and-fury.chart hard # another chart and difficulty
java -cp out main.ModelDemo src/java/charts/one-dance.chart banana  # an unknown difficulty: Easy
```

Tests for the model, backend, and browser are documented together in the
[Tests](#tests) section below.


### Model, view, and service responsibilities

The system is split by responsibility: Java owns the course model, the browser owns interaction and
real-time play, and Spring Boot owns API operations, persistence, and server-side run review.

- **Model — `src/java/main/`.** Plain Java classes represent songs, notes, difficulties, scores,
  and the linked-node `Queue`. `SongWriter` converts chart data into model objects.
- **View — `frontend/`.** React and TypeScript own the screens, audio/video playback, mapping
  workflow, immediate gameplay feedback, and 3D presentation.
- **Backend — `backend/`.** Spring Boot exposes song/library/source APIs and reviews submitted
  gameplay inputs against the Java model. The song bank uses a local JSON file or Supabase.

The frontend can run against its Vite mock API without Spring Boot. The Java model can be compiled
and tested independently of the browser. The diagrams later in this README show how these parts
communicate.


### Run the view

The view is the game itself: HTML, CSS and TypeScript in `frontend/` (React, three.js, Tone.js). It
runs on its own against a mock server, with nothing else to start:

```bash
cd frontend
npm install
npm run dev          # then open http://localhost:5173 (as localhost, not 127.0.0.1)
```

To see something happen: click through the opening, type *ink* in **Name a Song**, pick *Ink and
Fury* (a built-in song with its own audio), choose a difficulty and press **Play**; the keys are
**D F J K**. The other built-ins are *One Dance* (it plays from YouTube), *The Restless Stacks* and
*Neon Blueprint*. To map a new
song, type one that isn't there: its videos on YouTube come up under the results. Preview them,
then press **Generate beatmap** on the one you want (desktop Chrome or Edge: the game listens to that
video once through tab sharing). With the Java backend instead of
the mock: `cd backend && ./mvnw spring-boot:run`, and `VITE_API_BASE_URL=http://localhost:8080` in
`frontend/.env.local` (see [The backend](#the-backend)).

## What's in the frontend

- **The intro.** A three-second opening every time the game loads, filling the screen
  (`frontend/src/intro/WorldIntro.ts`, three.js): the camera flies in from deep space while a swarm of light
  gathers into a planet with glowing continents, ribbons of light sweep round it, a spiral disk of
  stars turns, rings and arcs of light fly between the continents, and the title gathers beneath.
  D F J K send a ripple of their colour across the world and fire arcs (the world never follows the mouse). Then
  it waits for a click (or any other key), and the click launches a three-second way in: a ring of
  light opens where you clicked, the dust is pulled into the world, its rings spin up and arcs fire
  faster and faster; then a shockwave bursts out, the planet flies apart past the camera as it
  dives through, and the title arcs up to its place on the menu while the panels build themselves
  around it, landing with a flash. The click also lets sound start; the menu's music is built once
  the title lands, so the launch keeps a steady frame rate (the world also drops its resolution if
  frames run slow).
  Without WebGL, a Rive orbit stands in. `?nointro` skips it.
- **The workspace.** Left: the title and the AI. **Name a Song** has a title and an artist field;
  every mapped song is searched as you type. For a song that isn't mapped yet, its videos **On
  YouTube** come up under the results once you stop typing (the best few, best first, with their
  thumbnail, channel and length): **Preview** plays one right there, in its own player under its
  row (the menu's music waits), and **Generate beatmap** maps that video, so you choose which
  upload is mapped rather than the search guessing. Under it, **Favorites**: a drop-down of your starred songs with its own search,
  which takes the rest of the column and scrolls.
  Each song shows its cover art, or a living Rive cover tinted to the song. Right: gameplay only.
  Before a song is picked, a waiting screen (a Rive loop of orbits over four lanes that answers your
  typing); once one is, the 3D stage where a ghost plays it, and at the very bottom the song's
  name, a favourite star, Preview, Play and the difficulty.
- **The music bank.** Its own screen (`#/bank`), opened by the **♫ Bank** button under the settings
  gear: every mapped song A to Z in letter groups, a search at the top (title or artist; typing
  anywhere goes there) and a rail to jump between letters. The song on stage keeps playing there,
  and picking a song plays it right away without leaving the bank (a "Now playing" card shows it,
  with a YouTube song's video). Esc clears the search, then goes back to the menu with the song
  that was playing on stage, its preview carrying on from where it was.
- **The game.** Four lanes on D F J K by default (rebindable in Settings; arrows / 1–4 / touch work
  too). Perfect/great/good windows, holds, a combo multiplier up to ×5 with **fever** at ×5, health
  ("signal") and no-fail, pause, early/late feedback (under the hit line, never over the tiles).
  A Perfect is worth 1,000 (`Score`'s 100, ×10). A miss costs a good chunk of signal and hits give
  only a little back. A key pressed with no tile to hit is a **stray**: it costs some signal and
  Overdrive charge, so mashing every key can't clear a song (a few strays are forgiven; a second of
  mashing drains the signal). One **run panel** down the left holds the score, accuracy,
  multiplier, combo, signal and live Perfect/Great/Good/Miss counts, headed by a YouTube song's
  video; where you hit stays in the centre of the screen. Every 25 in a row (and fever) is
  **called out on the right**: the number slams in and counts up, a streak cuts across, rings and
  shards burst, every hundred in gold. Big moments burst from the sides of the track and tiles draw
  over every effect, so the notes stay readable. Hitting a tile makes no sound: the song is the
  sound (synth songs play every note of the map themselves). Each map sets its own **note speed**,
  as in Beat Saber: harder difficulties fall faster, and faster songs too (part of the way, so a
  song's tempo still shows in how close its tiles are); the start card shows it. **How to play**
  (the ? beside Settings, or the start card) walks through tiles, holds, timing, combo, Overdrive,
  the signal, the difficulties and practice, each with a moving diagram.
- **Overdrive.** Accurate hits fill a charge (shown under the multiplier: a Perfect 3, a Good 2,
  Early or Late 1, a hold held to its end 3, out of 100, so about 34 Perfects in a row; a miss takes
  20). When Overdrive ends, run out or broken, the charge empties with it, and its name says so on
  the right: broken by a miss, it cracks in red and its letters fall away while the screen's sides
  flash red; run out, it drifts up and fades. When it's full, press
  **Space** (or the key you bound, or the HUD's button on touch screens): Overdrive adds +1 to the
  multiplier for the next 60 tiles. Press again whenever the charge fills while it runs to stack it,
  up to three levels: ×5 from the combo plus ×3 from Overdrive is **×8**. At the top it can't be set
  off again, and **a single miss ends it**, every level, except in its **grace**: for 3 seconds after
  each press (time to get from the key back to the lanes) a miss costs its combo and signal but not
  Overdrive, and a countdown beside the lanes shows it. Each level takes the whole field to its own
  colours (the tiles, pads, beams, walls, track, the world and the sky): *Neon* (purple and pink),
  *Eclipse* (white light on black: the sky's colour drains away) and *Prism* (every colour, turning
  across the lanes). When the charge is full, beacons rise from both sides of the
  hit line in the next level's colour and a cue beside the lanes names the key. Each level goes up
  with a bigger burst: the camera lunges into a warp (streaks of light rush past outside the lanes,
  the stars in the sky stream by, faster each level), every pad kicks, shockwaves cross the track,
  light pours up both sides, the sky storms with fireworks and comets, the screen's edges flash, the
  level's name lands on the right and the multiplier slams in. On built-in songs the song itself
  whooshes (a quick filter sweep; YouTube's audio never reaches the page). While it runs, the warp
  keeps rushing, the hit line throbs on the beat, every hit rings wider, light climbs the walls and
  streams down the sides of the screen, and the HUD counts what this Overdrive has added. With a
  quarter left the field flickers between its colours and the song's; it runs out (embers fall, the
  colours drain back) or a miss breaks it (it shatters red), and the points it added are counted out
  beside the lanes. The results show the highest level, how often it was set off and what it
  added. The server checks every Overdrive in a saved run (`GameScore.startOverdrive`) and every
  grace (no longer than the chart has tiles for in 5 seconds: `RunReplay.graceTiles`).
- **Practice.** On the start card, switch *Play the song* to *Practice a part*, drag the loop's
  start and end anywhere in the song (the sections show as ticks) and pick a speed: 50%, 75% or
  100% (the speeds YouTube's player has, so a YouTube song and its tiles always move together); the
  one button (or Enter) then says and starts what you chose, e.g. *Practise 0:20–0:30 · 75%*. It loops
  (Loop 2, 3...) until you stop it from the pause menu; nothing is saved and you can't fail. The song really slows down: the
  track, the synth, or YouTube's own player (at the nearest speed it has).
- **Settings.** Volume; the backing groove remains enabled at a fixed 60% level; **keybinds** (click a lane or Overdrive, press the
  new key; keys swap rather than double up; every key shown in the game follows them); and
  **Background**: *Dynamic* (it follows the song, as before) or a fixed colour (Nebula, Ocean,
  Aurora, Rose, Ember, Gold) on the menu and in every song. **Graphics**: *Auto* (picked for the
  computer), *Full*, *Light* (the 3D stage with fewer effects and a lower resolution, for older or
  built-in graphics) or *Simple* (a flat 2D stage and a still background); a **frame-rate cap**
  (30–144 FPS, default 60); and the game's **minimum requirements** (Chrome or Edge on a computer, WebGL 2, 4 cores and 4 GB to play, 8 GB
  to map new songs).
- **Safari.** Not available yet: on Safari, and on every iPhone and iPad browser (they all use
  Safari's engine), the game shows a page saying so and pointing to Chrome or Edge (its stage and
  effects draw wrongly there). "Open it anyway" is kept for testing.
- **Waking the server.** A free server sleeps when nobody plays, and takes about a minute to wake.
  Nothing waits for it: the menu opens at once, and wherever something is waiting on the server
  (the searches, Favorites, the music bank, a song loading) a small line says it's waking, with a
  clock, and offers to try again if it takes too long.
- **Results.** Grade and score (the grade is the score against the best the chart allows, every tile
  Perfect with Overdrive used as soon as it charges: S from 85% of it, A 65%, B 45%, C 25%, D
  below; the results show the share); accuracy and max combo, then Perfect, Great, Good and Miss; *Play
  again* (R) or *Return to main menu* (Esc). The song plays again quietly behind it, and back on
  the menu it plays on from where it was as the song's preview.
- **Menu music.** While no song preview is playing, the menu plays *Drift*, a calm piece composed
  for the game in code (`frontend/src/audio/ambient.ts`): soft pad chords, a warm sub, glassy bells and a
  slow sung line, about a minute long and a little different each time round. It goes quiet for a
  song's preview and the Generate dialog (the listening pass hears the whole tab). Settings → Menu
  music turns it off.
- **Failing.** When the signal runs out, it drops: the music winds down like a tape stopping, the
  tiles slow to a halt, the lanes go dark from the outside in and shed red sparks, the camera sags,
  and a flatline draws across the screen with *Signal lost*, then the results (with how far you
  got). Clearing a song plays a finale first: light on every lane and *Clear* (gold, *Full combo*).
- **Loading.** While a song loads: four lanes with tiles of light running down onto the hit line,
  the song's name and what's happening (the map, the track, the video).
- **Impact.** Tiles pop into being and bounce on the beat; a hit bursts the tile into a shell of
  light with sparks that swirl upward, star glints and a flare; receptors are on springs; chords are
  joined by a bar of light; the camera and the screen take a punch sized to the hit.
- **The climb.** Bands of light run up both sides of the track when the song calls for it: a
  downbeat that hits harder than the music around it, a drop, a new section, and gold volleys on
  fever and milestones. Quiet stretches leave the walls still (in the 2D fallback too).
- **The stage.** A dark glass playfield framed by walls that light up the whole length of the
  track at the song's big moments, with a world of particles behind it (eleven forms in turn: a
  galaxy, a crystal, a ring, a trefoil knot, a sphere, a vortex, a bloom, an atom, a helix, a
  hypercube, a wave) that breathes with the bass and flows into a new form at each section.
  Far behind, a sky: ribbons of light, rings pulsing out of the world on each bar, columns on the
  horizon rising with the music, comets, and every hit echoed as a burst of light. The song's drops,
  sections and impacts set off **storms**: fireworks chain across the sky, comets streak, the
  columns leap and the backdrop's grains scatter with each burst. The combo has its own callouts and
  fever turns everything gold, but the background follows the song. The count-in ends before the
  song's first sound.
- **The backdrop**, on the menu and while playing: motes of light that settle into cymatic figures,
  stars streaming toward you (faster with the music, a warp on drops and milestones), rings of light
  on every beat, crystals that pop on every hit and keystroke, a colour bloom with the loudness, and
  a new palette at each section.
- **Dev tools** (the Dev button or <kbd>`</kbd> in the game): autoplay (perfect, human, sloppy;
  autoplay runs aren't saved), the queue of notes to come (lane by lane, and the next six), the
  clock (time, beat, bar, section), live judgements with a hit-error bar, audio levels, frame rate
  and particle count, audio offset / no-fail, effect triggers, the map's data, and
  deleting a map.
- **Rive everywhere it helps.** Intro, wordmark, waiting screen, covers, the mapping animation, hit
  bursts, hold loops, combo meter, difficulty badges, results stars. All generated by code, each with
  a non-Rive fallback.

## Run it

Everything for the game lives in `frontend/`; run every command from there.

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173, with the mock backend at /api
```

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `preview` | Start the Vite dev server, build the production app, or preview the build |
| `npm run rive` / `rive:check` | Rebuild the `.riv` files from `frontend/tools/rive/art/` and check them in the runtime |
| `npm run rive:bake` | Bake hit and hold bursts to the sprite sheets used by the stage |
| `npm run video:listen` | Record the listening and mapping process |
| `npm run map` | Re-map the bundled test tracks with the onset mapper |
| `npm run video` / `video:overdrive` | Record gameplay demonstrations |
| `node tools/replay-listen.mjs <log.json>` | Replay a saved listening-timing log (no audio is stored) |


Screenshots and bot-driven visual checks are available through
`node tools/check/flow.mjs [outDir] [width] [height]` and
`node tools/check/autoplay.mjs <songId> <difficulty>` (run from `frontend/`).


## Tests

The project has three test layers. Run the backend tests to cover the Java model and Spring API,
the Vitest suite for frontend logic, and Playwright for browser-level workflows.

### Run every test

From the repository root, run the following commands in order:

```powershell
cd backend
.\mvnw.cmd test

cd ..\frontend
npm install
npm test
npx playwright install chromium   # one-time browser setup
npm run test:e2e
```

### Java model and backend tests

The Java model tests in `src/test/main/` and the Spring Boot tests in
`backend/src/test/java/` are both run by Maven from `backend/`. The Maven wrapper uses Java 25.

```powershell
cd backend
.\mvnw.cmd test
.\mvnw.cmd test "-Dtest=QueueTest"             # run one test class
.\mvnw.cmd test "-Dtest=QueueTest,SongTest"   # run selected classes
```

Model test classes: `NodeTest`, `QueueTest`, `NoteTest`, `SongTest`, `SongWriterTest`,
`ScoreTest`, `MainTest`, and `GameScoreTest`.

Backend test classes: `ApiTests`, `PlayTests`, `MappingTests`, `RechartTests`,
`RunReplayTests`, `SupabaseTests`, `InputReviewTests`, `HeatTests`, `FeelTests`, and
`BackendApplicationTests`.

### Frontend unit tests (Vitest)

Run from `frontend/`:

```powershell
npm test
npx vitest run tests/unit/automap.test.ts   # run one test file
npx vitest                                # watch mode while developing
```

The unit tests cover:

- **Gameplay and scoring:** `engine.test.ts`, `score.test.ts`, `review.test.ts`.
- **Mapping and chart quality:** `automap.test.ts`, `automap-band.test.ts`, `beats.test.ts`,
  `trained.test.ts`, `voice.test.ts`, `leadline.test.ts`, `lanes.test.ts`, `beatmap.test.ts`,
  `sections.test.ts`, `upgrade.test.ts`.
- **Playback and synchronization:** `youtube.test.ts`, `sync.test.ts`, `lag.test.ts`,
  `slow.test.ts`, `notes.test.ts`.
- **Backend-mirrored and library behavior:** `search.test.ts`, `bank.test.ts`, `heat.test.ts`,
  `feel.test.ts`.
- **Rendering infrastructure and menu audio:** `perf.test.ts`, `stage-thread.test.ts`,
  `music.test.ts`.

### Browser tests (Playwright)

Run from `frontend/`. Install Chromium once if Playwright has not been set up on the machine:

```powershell
npx playwright install chromium
npm run test:e2e
npm run test:e2e -- --headed   # watch the browser while the tests run
npx playwright test tests/e2e/app.spec.ts
```

The end-to-end suite exercises the real app in a browser, including search, the music bank,
favourites, the listening flow with a fake YouTube player, the osu! fallback, gameplay, dev tools,
pause/fail/results behavior, and responsive/mobile cases. The fake player and captured audio keep
these tests independent of live YouTube and avoid downloading the large mapping models.

### Build and type check

```powershell
cd frontend
npm run typecheck
npm run build
```

The build is not a substitute for tests, but it catches TypeScript errors and verifies the
production bundle can be generated.


## The backend

The frontend talks to `/api` (or `VITE_API_BASE_URL`). The contract is in
[docs/api.md](docs/api.md) and the types in [frontend/src/api/types.ts](frontend/src/api/types.ts).
Two backends implement all of it:

- **`backend/`** (Java, Spring Boot): the real one (no AI runs on it: songs are charted in the browser). Run it with
  `./mvnw spring-boot:run` from `backend/` and set `VITE_API_BASE_URL=http://localhost:8080` in
  `frontend/.env.local`; see [backend/README.md](backend/README.md).
  Its song bank can live in **Supabase** (Postgres) instead of a file, so it survives restarts:
  set `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` ([docs/supabase.md](docs/supabase.md)). It starts in
  about 2 s in its Docker image (the jar unpacked, plus Java 25's ahead-of-time class cache),
  and reads the song bank in the background once it's up.
- **`frontend/mock-server/`**: runs inside the Vite server when `VITE_API_BASE_URL` is empty and
  keeps its songs in `frontend/.data/songs.json`.

The mock never invents a chart. Searching finds songs that have already been mapped. To map a new
song, choose a YouTube result and select **Listen and map**. The browser captures the selected
tab's audio; it does not download the audio or send it to the backend. If the browser cannot share
tab audio (for example, Safari or Firefox), the app can use an osu! fan chart as a fallback.

The YouTube player remains embedded in the page and is docked below the stage on the menu or in a
corner during gameplay. The game clock follows that player so the chart and original recording
stay synchronized. YouTube search by title and artist requires `YOUTUBE_API_KEY`; pasting a video
link does not require the search key. See [docs/youtube-api.md](docs/youtube-api.md).


## How mapping works

The mapping pipeline runs in the browser. The selected YouTube audio is captured locally, analysed
in a Web Worker, converted into four charts, and then saved as song data.

```mermaid
flowchart TD
    A["Enter song title and artist"] --> B["Search mapped song bank"]
    B -->|Already mapped| C["Load saved song and charts"]
    B -->|Not mapped| D["Search YouTube videos"]
    D --> E["Preview and select the correct upload"]
    E --> F["Share this tab with audio and choose Listen and map"]
    F --> G["Play the video once; capture tab audio"]
    G --> H["Calibrate capture delay and align audio to video time"]
    H --> I["Send captured samples to the mapping Web Worker"]
    I --> J["Beat tracking and onset analysis"]
    J --> K["Ensomi R2 trained chart generation"]
    J --> L["Optional Demucs stem separation"]
    L --> M["Hear vocal syllables and instrumental notes"]
    M --> K
    K -->|Chart succeeds| N["Shape Easy, Medium, Hard, Ultra"]
    K -->|Model unavailable or fails| O["Use onset-mapper charts"]
    O --> N
    N --> P["Save chart through the API"]
    P --> Q["Load and play the mapped song"]
    F -->|Tab audio unavailable| R["Look up and convert an osu! fan chart"]
    R --> P
```

### What each stage does

1. **Find the right recording.** The user searches by title and artist, previews candidate uploads,
   and selects the exact YouTube video to map. This avoids mapping a cover, live version, or
   unrelated upload by mistake.
2. **Listen and align.** The browser asks permission to share the current tab's audio. A short
   calibration tone measures capture delay. The listener records the song once and aligns captured
   audio chunks to the YouTube player's timeline, including when the page stalls.
3. **Analyse the sound.** The mapping worker estimates tempo, beat positions, meter, and note
   attacks. SuperFlux detects changes in a log-frequency spectrogram, including melody notes that
   change pitch without becoming louder. When WebGPU is available, Demucs can separate drums,
   bass, vocals, and other instruments; vocal and instrumental note recognition adds more musical
   detail.
4. **Build the charts.** Ensomi R2 generates the main chart from the audio. The mapper aligns its
   notes to measured attacks and the beat grid, filters implausible holds, arranges lanes, recognises
   repeated phrases and song sections, and thins the result into Easy, Medium, Hard, and Ultra.
   If trained mapping is unavailable or fails, the onset mapper's own charts are used.
5. **Save and play.** Only the chart, song metadata, and mapping report are sent to the API. The
   captured audio is discarded. The saved song can then be searched, favourited, loaded, and played.

### Frontend architecture

The frontend owns the player experience and the time-sensitive work. Gameplay input is judged
locally for immediate feedback; input batches are also sent to the backend so a run can be reviewed.

```mermaid
flowchart TD
    subgraph Browser["Browser · frontend/"]
      UI["React screens and settings"]
      Player["YouTube player / Tone.js audio"]
      Listen["Tab audio capture and timing alignment"]
      Worker["Mapping Web Worker"]
      Models["Beat This! · Ensomi R2 · optional Demucs"]
      Charts["Chart shaping and song data"]
      Engine["Gameplay engine · timing · score · input"]
      Stage["Three.js stage and visual effects"]
      APIClient["Typed API client"]
      UI --> Player
      UI --> Listen
      Listen --> Worker
      Worker --> Models
      Models --> Charts
      Charts --> APIClient
      UI --> Engine
      Player --> Engine
      Engine --> Stage
      Engine -->|Batched run inputs and score| APIClient
    end
    APIClient -->|HTTP /api| Server["Spring Boot backend or Vite mock API"]
```

- **React UI** handles search, song selection, settings, the music bank, Practice, and results.
- **Audio and mapping** capture the chosen recording and run analysis in a worker so long mapping
  operations do not block the interface.
- **Gameplay** uses the audio/video clock to schedule notes and judge inputs immediately. The
  Three.js stage visualizes the song, notes, hits, and game events.
- **API client** sends song/library operations and batches of run inputs to either the real backend
  or the local Vite mock.

### Backend architecture

The backend provides the shared API contract. It does not run the audio mapper: mapping happens in
the browser. Its responsibilities are song storage, source lookup, and independent validation of
gameplay runs.

```mermaid
flowchart TD
    Client["Frontend API client"] --> API["Spring Boot REST API"]
    API --> Songs["SongController"]
    API --> Sources["SourceController"]
    API --> Play["PlayController"]
    Songs --> Store["SongStore"]
    Store --> Persistence["JSON song file"]
    Store --> Supabase["Supabase Postgres (optional)"]
    Sources --> YouTube["YouTubeService"]
    Sources --> Fan["FanChartService"]
    Fan --> Osu["Osu parser and chart conversion"]
    Play --> Review["InputReview"]
    Review --> Main["Java Main controller"]
    Main --> Model["Song · Note · Queue · Score"]
    Play --> Replay["RunReplay"]
    Replay --> GameScore["GameScore"]
    Replay --> Store
```

- **SongController / SongStore** validate incoming song data, search and order the library, manage
  favourites, and persist maps in a JSON file or Supabase.
- **SourceController** exposes YouTube video search and osu! fan-chart retrieval. The osu! parser
  converts a fan-made chart into the game's four-lane chart format.
- **PlayController** reviews batched player inputs, rejects malformed or implausible input, and
  routes accepted inputs through the Java `Main` and its `Song`/ `Queue` model.
- **RunReplay / GameScore** independently count the recorded run against the chart before a best
  score is kept. The backend therefore does not blindly trust a score reported by the browser.


## Final build: what changed from the specification

The original course design centred on a Java model and a planned Claude API chart generator, with
Easy, Medium, and Hard as the difficulty levels. The final application grew well beyond that
initial scope. The table separates changes to the original MVP from features that were explicitly
listed as stretch goals.

### Changes beyond the original MVP specification

| Area | Original specification | Final product | Why it changed |
|---|---|---|---|
| Mapping | The Java `SongWriter` was planned to use the Claude API to generate charts. | The browser captures the selected recording and uses beat tracking, onset analysis, and Ensomi R2 to build charts locally. | Listening to the actual recording gives the mapper timing evidence and avoids relying on generated notes that may not match the music. |
| Difficulty ladder | Easy, Medium, and Hard. | Easy, Medium, Hard, and **Ultra**. | Ultra was added for D4 as the fourth, densest difficulty and gives experienced players a higher ceiling. |
| Song discovery | A simpler song prompt / generation flow. | Search mapped songs, search YouTube, preview candidate uploads, and choose which recording to map. | Users need to select the correct version of a song before mapping it. |
| Audio and playback | A basic rhythm-game playback flow. | Real YouTube audio, browser tab capture for mapping, synchronized playback, and an osu! fan-chart fallback. | This lets the game work with real music and provides an alternate mapping path when tab capture is unavailable. |
| Game systems | The core note/queue/score model and basic play loop. | Holds, chords, timing grades, signal/health, stray-input penalties, Overdrive, Practice mode, and replay validation. | Play-testing exposed the need for more expressive note patterns, clearer feedback, challenge, and trustworthy scores. |
| Presentation | A functional game view. | A reactive 3D stage, animated backgrounds, hit effects, section cues, and song-specific visual palettes. | The visual experience became part of how the game communicates rhythm and major musical moments. |
| Service and persistence | A course-scale Java application. | A Spring Boot API, searchable song bank, favourites, optional Supabase persistence, and server-side run review. | The application needed to support saved maps and reliable play across sessions, not only a single local run. |

### Specified stretch goals

These were named as non-essential features in the project specification, rather than additions invented
during implementation:

| Stretch goal | User benefit in the specification | Final implementation |
|---|---|---|
| **Keybinds** | Let each player choose the inputs that feel comfortable for them. | Players can rebind the four lanes and Overdrive in Settings; assigned keys swap to avoid duplicate bindings. |
| **Music Bank** | Save mapped songs so users do not wait for another mapping pass and get a consistent chart. | The Bank stores and searches mapped songs A–Z and loads an existing chart instead of mapping the song again. |


### What the finished design taught us

- **Separation of concerns** means each part owns a distinct responsibility. The model owns
  song/note/queue/score data structures and their rules; the view owns interaction, rendering,
  audio, and immediate feedback; the backend owns API operations, validation, and persistence.
- **Keeping model and view apart paid off** when the presentation and mapping workflow grew.
  The 3D stage, audio playback, settings, and Practice controls could evolve without making the
  Java model depend on browser or rendering code.
- **MVC was useful as a way to reason about responsibilities**, but forcing every interaction
  through a separate controller layer would have added indirection to a real-time game loop.
  The final application uses a browser-side gameplay engine for responsive input, a Java model
  for the course's data structures, and Spring Boot for API/service work. We kept boundaries
  where they clarified ownership rather than adding layers that did not serve a real purpose.
- **The biggest design correction** was replacing the original Claude chart-generation plan
  with browser-side audio analysis and a trained mapper. It changed the center of the application
  from a server-generated chart request into a local listening and mapping pipeline.

### Stretch goals

The project identified exactly two non-essential stretch goals:

1. **Keybinds** — Let users choose their own lane and Overdrive inputs. Since comfortable controls
   vary between players, customizable keybinds let each person choose what works best for them.
2. **Music Bank** — Save mapped songs for later use. Reusing an existing map avoids another AI
   mapping pass, reduces waiting, and keeps the song's chart consistent instead of generating a
   different layout each time.

Both stretch goals are implemented in the final build: keybinds can be changed in Settings, and
the Music Bank stores and retrieves previously mapped songs.

### Lightning demo outline

| Segment | What to show |
|---|---|
| Product and MVP | Open the game, search for a built-in song, choose a difficulty, and play. |
| D4 change feature | Select **Ultra**, compare its denser chart with Hard, and play a short section. |
| Stretch goals | Rebind a lane key and open the Music Bank to show saved songs. |
| Bad input | Show a rejected invalid input or invalid request being handled without crashing. |
| Tests and design | Show the passing Java, frontend unit, and browser test commands; explain the model/view/service responsibilities. |

## Attribution

Who worked on what, and how. "GenAI-assisted" means written with Claude Code (Anthropic's coding
assistant) at the named person's direction, then run and reviewed by them.

### The model (`src/java/main/`)

| Class | Who | How |
|---|---|---|
| `Node` | Sarah Schallon | Sarah wrote the class and its linked-node structure. |
| `Queue` | Sarah Schallon | Sarah implemented the linked queue and its operations, including enqueue, dequeue, clear, peek, and empty-queue handling. |
| `Note` | Sarah Schallon | Sarah implemented the note data, constructors, accessors, validation, equality, and string representation. |
| `NoteType` | Sarah Schallon | Sarah wrote the enum. |
| `MusicNoteType` | Sarah Schallon | Sarah wrote the enum. |
| `Difficulty` | Sarah Schallon | Sarah wrote the enum. |
| `HitResult` | Sarah Schallon | Sarah wrote the enum. |
| `Song` | Sarah Schallon | Sarah implemented the song model, its per-difficulty charts, validation, and `getChartBetween` for Practice mode. |
| `EmptyQueueException` | Sarah Schallon | Sarah wrote the unchecked exception used when a queue operation requires an element but the queue is empty. |
| `SongWriter` | Miles D'Antonio | Wrote it (GenAI-assisted). |
| `ModelDemo` (driver) | Miles D'Antonio | Wrote it (GenAI-assisted). |
| `GameScore` | Miles D'Antonio | Wrote it (GenAI-assisted): `Score` with the game's ×10 points, combo multiplier (to ×5), held-note bonus, Overdrive (charge, three levels, to ×8, its grace) and stray presses on top, `Score`'s own rules unchanged. |
| `Score` | Darsh Sharma | Wrote the class (GenAI-assisted); tracks points, hits, misses, combos, and accuracy using `HitResult`. |
| `Main` | Darsh Sharma | Wrote the class (GenAI-assisted); handles player inputs, note timing, queue updates, missed notes, and upcoming-note access. |

### The backend (`backend/`, Java, Spring Boot)

| Class | Who | How |
|---|---|---|
| `BackendApplication` | Miles D'Antonio | Set up the Spring Boot project (Spring Initializr), then built on it (GenAI-assisted). |
| `SongController` | Miles D'Antonio | Wrote it (GenAI-assisted); exposes song, score, search, favourites, and library API operations. |
| `SongStore` | Miles D'Antonio | Wrote it (GenAI-assisted); stores the song bank. |
| `SongLists` | Miles D'Antonio | Wrote it (GenAI-assisted); searches and orders the song library. |
| `NewSongCheck` | Miles D'Antonio | Wrote it (GenAI-assisted); validates mapped-song data before it is accepted. |
| `SongModel` | Miles D'Antonio | Wrote it (GenAI-assisted); adapts stored song data to the Java model using `SongWriter`. |
| `RunReplay` | Miles D'Antonio | Wrote it (GenAI-assisted); validates and replays recorded run data for score-related operations. |
| `SourceController` | Miles D'Antonio | Wrote it (GenAI-assisted); exposes YouTube search and fan-chart routes. |
| `YouTubeService` | Miles D'Antonio | Wrote it (GenAI-assisted); looks up YouTube song videos. |
| `FanChartService` | Miles D'Antonio | Wrote it (GenAI-assisted); finds and retrieves osu! fan charts. |
| `Http` | Miles D'Antonio | Wrote it (GenAI-assisted); provides HTTP access used by source services. |
| `PlayController` | Miles D'Antonio; Darsh Sharma | Listed in the earlier prototype documentation; verify against the current backend source before relying on it. The current `backend/README.md` does not list this class as part of the final API. |
| `SupabaseSongs` | Miles D'Antonio | Wrote it (GenAI-assisted); persists the song bank in Supabase when configured. |
| `HealthController` | Miles D'Antonio | Wrote it (GenAI-assisted); exposes the backend health check. |
| `Osu` | Miles D'Antonio | Ported the frontend's osu! reader to Java (GenAI-assisted). |
| `Matching` | Miles D'Antonio | Wrote it (GenAI-assisted); matches video/song candidates. |
| `Text` | Miles D'Antonio | Wrote it (GenAI-assisted); normalizes and compares text names. |
| `ApiException` | Miles D'Antonio | Wrote it (GenAI-assisted); represents API errors. |
| `ApiExceptionHandler` | Miles D'Antonio | Wrote it (GenAI-assisted); formats API error responses. |
| `CorsConfig` | Miles D'Antonio | Wrote it (GenAI-assisted); configures allowed frontend origins. |

### The view (`frontend/`, TypeScript)

| Part | Who | How |
|---|---|---|
| The whole game (screens, 3D stage, audio, game rules, mapping pipeline, mock server, tools) | Miles D'Antonio | Designed, directed and play-tested it; the code is GenAI-assisted (Claude Code). |
| The link to the controller (`src/game/controllerLink.ts`, the mock's `mock-server/play.ts`) | Miles D'Antonio; Darsh Sharma | Miles wrote them (GenAI-assisted); `play.ts` is the mock server's copy of Darsh's `Main` and `Score` rules. |

### Test files

| Test file | Who | How |
|---|---|---|
| `src/test/main/QueueTest.java` | Sarah Schallon | Sarah wrote the JUnit tests for queue operations, edge cases, and interleaved enqueue/dequeue behavior. |
| `src/test/main/NodeTest.java` | Sarah Schallon | Sarah wrote the JUnit tests for the linked-node class. |
| `src/test/main/NoteTest.java` | Sarah Schallon | Sarah wrote the JUnit tests for note construction, validation, accessors, and equality. |
| `src/test/main/SongTest.java` | Sarah Schallon | Sarah wrote the JUnit tests for song construction, chart operations, validation, and Practice mode's `getChartBetween`. |
| `src/test/main/SongWriterTest.java` | Sarah Schallon | Sarah wrote the JUnit tests for converting chart data into the Java song model. |
| `src/test/main/ScoreTest.java` | Sarah Schallon | Hit values, misses and miss hit results, null hits, combo and max-combo, accuracy, high score and reset behavior (GenAI-assisted). |
| `src/test/main/MainTest.java` | Sarah Schallon | Controller construction, difficulty defaults, hit windows, invalid input, missed notes and upcoming-note preservation (GenAI-assisted). |
| `src/test/main/GameScoreTest.java` | Miles D'Antonio | `GameScore` on the same run the browser's test uses (GenAI-assisted). |
| `backend/src/test/.../ApiTests.java` | Miles D'Antonio | Every route against a fresh song bank (GenAI-assisted). |
| `backend/src/test/.../PlayTests.java` | Miles D'Antonio | Playing through the controller: a press reaching Darsh's `Main`, the clock missing notes, practice's stretch, bad input turned down, a score kept only from a reviewed run (once), and the limits on starting runs and sending inputs (GenAI-assisted). |
| `backend/src/test/.../MappingTests.java` | Miles D'Antonio | Name matching (near misses too), the song check and the osu! port (GenAI-assisted). |
| `backend/src/test/.../RechartTests.java` | Miles D'Antonio | Older songs' charts made again on the new difficulty ladder: kept only when every tile was in their Ultra (GenAI-assisted). |
| `backend/src/test/.../songs/RunReplayTests.java` | Miles D'Antonio | A recorded run checked against the chart and counted again through `GameScore`, Overdrive's grace included (GenAI-assisted). |
| `backend/src/test/.../SupabaseTests.java` | Miles D'Antonio | The song bank in Supabase, against a stand-in for its REST API (GenAI-assisted). |
| `backend/src/test/.../songs/InputReviewTests.java` | Miles D'Antonio | The controller's review of a run's inputs: malformed, out of order, past the end, double presses, faster than real time, too many presses, hits nobody pressed for (GenAI-assisted). |
| `backend/src/test/.../HeatTests.java` | Miles D'Antonio | Where players miss: each checked run's tiles counted per tile, tiles that don't fit ignored (GenAI-assisted). |
| `backend/src/test/.../FeelTests.java` | Miles D'Antonio | How a run felt: counted only from a run whose score was kept, once, answers it doesn't know refused (GenAI-assisted). |
| `backend/src/test/.../BackendApplicationTests.java` | Miles D'Antonio | The app starts (generated by Spring Initializr). |
| `frontend/tests/unit/engine.test.ts` | Miles D'Antonio | The game rules: judging, holds, combo, score, each tile's result in chart order (GenAI-assisted). |
| `frontend/tests/unit/review.test.ts` | Miles D'Antonio | The controller's review, the mock backend's copy of the server's (GenAI-assisted). |
| `frontend/tests/unit/leadline.test.ts` | Miles D'Antonio | Every difficulty as the song's own lines: the singing where it's sung, the drums where it isn't, every note of a piano solo on Ultra, the easier charts the same rhythm simplified, a returning phrase charted alike, lanes that mirror the tune, a piano chord as a chord on Ultra, every chart ending on a chord (GenAI-assisted). |
| `frontend/tests/unit/sections.test.ts` | Miles D'Antonio | The song's form: the choruses found as the music that comes back loudest, the intro and the bridge, more density in the chorus and the most in the last, a fade charted with nothing but a quiet outro that keeps its beat played to the end (GenAI-assisted). |
| `frontend/tests/unit/lag.test.ts` | Miles D'Antonio | A lagging video: how far ahead it has loaded and how fast, when to count back in, when to show the connection card, Continue waiting after three (GenAI-assisted). |
| `frontend/tests/unit/heat.test.ts` | Miles D'Antonio | Where players miss, the mock backend's copy of the server's rules (GenAI-assisted). |
| `frontend/tests/unit/feel.test.ts` | Miles D'Antonio | How a run felt, the mock backend's copy of the server's rules (GenAI-assisted). |
| `frontend/tests/unit/search.test.ts` | Miles D'Antonio | The song search's near misses ("once dance" finds One Dance), the same cases as the server's (GenAI-assisted). |
| `frontend/tests/unit/slow.test.ts` | Miles D'Antonio | Slow moments: what was set off when the frames fell (GenAI-assisted). |
| `frontend/tests/unit/notes.test.ts` | Miles D'Antonio | Basic Pitch hearing a melody note by note, at its pitch and length (GenAI-assisted). |
| `frontend/tests/unit/score.test.ts` | Miles D'Antonio | The score rules (`Score`'s, with the multiplier and holds), checked against `GameScore` (GenAI-assisted). |
| `frontend/tests/unit/automap.test.ts`, `automap-band.test.ts` | Miles D'Antonio | The onset mapper and its note-finding benchmark (GenAI-assisted). |
| `frontend/tests/unit/beats.test.ts` | Miles D'Antonio | The beat tracker's grid and inputs (GenAI-assisted). |
| `frontend/tests/unit/voice.test.ts` | Miles D'Antonio | The singing: syllables from the split vocal (bleed gated out), a tile on each one the chart lacks, sung rows kept by thinning (GenAI-assisted). |
| `frontend/tests/unit/trained.test.ts` | Miles D'Antonio | The trained mapper's charts: thinning, timing (GenAI-assisted). |
| `frontend/tests/unit/lanes.test.ts` | Miles D'Antonio | The lane flow: fewer quick repeats and leaps, no tile moved in time, held lanes and chords left alone, repeats in their twins' lanes, lanes with the tune (GenAI-assisted). |
| `frontend/tests/unit/beatmap.test.ts` | Miles D'Antonio | The beat map (a drifting tempo followed, triplets taken where the sounds follow them, no grid in scattered sounds, double- and half-time trackers) and repeated phrases (GenAI-assisted). |
| `frontend/tests/unit/upgrade.test.ts` | Miles D'Antonio | Older songs upgraded to four charts and to the new ladder, and the check the server makes (GenAI-assisted). |
| `frontend/tests/unit/sync.test.ts` | Miles D'Antonio | The Map Syncer's math (GenAI-assisted). |
| `frontend/tests/unit/youtube.test.ts` | Miles D'Antonio | The YouTube player's clock (GenAI-assisted). |
| `frontend/tests/unit/bank.test.ts` | Miles D'Antonio | The music bank's order and letters (GenAI-assisted). |
| `frontend/tests/unit/music.test.ts` | Miles D'Antonio | The menu music (GenAI-assisted). |
| `frontend/tests/unit/perf.test.ts` | Miles D'Antonio | Tests graphics/performance profiles (GenAI-assisted). |
| `frontend/tests/unit/stage-thread.test.ts` | Miles D'Antonio | Tests the stage worker/thread behavior (GenAI-assisted). |
| `frontend/tests/e2e/app.spec.ts` | Miles D'Antonio | 23 browser tests: the whole game end to end, including the scope's bad input (GenAI-assisted). |

### GenAI note

We used GenAI as a development assistant, not as an unchecked source of finished code. The initial
specification was drafted from a GenAI-generated template that the team completed. Claude Code
(Anthropic) helped with implementation, test creation, code review, and debugging; the named
contributors directed the work, evaluated suggestions, ran the application and tests, and decided
what to keep. Attribution above identifies the classes and test files and describes that assistance.

**Since Deliverable 4**, our use became more targeted. Earlier work used broad prompts for
brainstorming, architecture, and implementation. As the project matured, we used GenAI to compare
possible implementations, connect existing components, and iterate on features such as Practice
mode and Overdrive. During final deployment and polish, prompts became much more specific: we
provided the exact error, environment, browser/device, and remaining behavior instead of asking
broad questions. Suggestions were treated as hypotheses and checked against the code, tests, and
actual behavior. This helped with debugging and iteration, but incorrect assumptions and fixes that
worked in one environment still required human review and testing.

The application also uses AI models at runtime: Ensomi R2 and the Beat This! beat tracker run in the
player's browser. The earlier Claude-based chart-generation experiment was removed. Third-party
models and code are credited in [NOTICE.md](NOTICE.md).
