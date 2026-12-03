# Rhythm Architect

**Find a song. Turn its audio into a beatmap. Play it.**

Search by song title and artist. If the song is already mapped, load its saved chart. If it is new,
choose the YouTube upload you want, preview it, and let Rhythm Architect listen to that recording
once. The mapping models run in your browser: they analyse the beat, identify note attacks, and
build four playable charts. You play the original music; Rhythm Architect maps it rather than
generating a replacement song.

## Product overview

### Find and map a song
- Search the saved music bank by title or artist; load an existing chart without mapping again.
- For a new song, search YouTube, preview candidate uploads, and choose the exact recording.
- Share the current tab's audio and let the browser listen once. Audio analysis runs locally in a Web Worker.
- If tab-audio capture is unavailable, the app can fall back to an osu! fan chart.

### Play
- Four lanes use **D F J K** by default. Arrow keys, **1–4**, touch, and configurable keybinds are also supported.
- Four difficulties form one progression:
  - **Easy:** the clearest, most prominent notes.
  - **Medium:** more notes, closer spacing, and occasional chords.
  - **Hard:** denser patterns, more chords, and taps between holds.
  - **Ultra:** the densest chart and largest chords.
- Hit timing is graded **Perfect / Great / Good / Miss**. Holds, chords, combos, signal (health), pause, and no-fail are supported.
- Stray key presses are penalized, so repeatedly pressing every lane cannot clear a song.
- The game judges input immediately in the browser. Submitted runs can be reviewed independently by the backend.

### Game modes and progression
- **Overdrive:** accurate hits build charge. Activate it for a multiplier boost, stack up to three levels, and avoid misses outside the short grace period.
- **Practice (the D4 change feature):** from the start card, choose **Practice a part**, drag the loop's start and end (or click a section of the song map), and pick 50%, 75%, or 100% speed. The stretch loops until you stop; practice runs never fail or save scores.
- **Music Bank:** browse saved maps alphabetically, search by title or artist, and load a chart without repeating the mapping process.
- **Results:** review score, grade, accuracy, max combo, hit counts, and Overdrive performance; replay or return to the menu.

### Presentation and settings
- A Three.js stage, reactive backgrounds, note and hit effects, section cues, and song-aware visual palettes make the visuals respond to the music.
- The opening sequence, covers, waiting screen, mapping animation, and gameplay effects use Rive where appropriate, with non-Rive fallbacks.
- Settings include volume, rebindable controls, background palette, graphics quality, and a **30–144 FPS** cap (60 FPS by default). Backing groove remains enabled at a fixed 60%.
- Built-in tracks include a hand-mapped synth demo and two original real-audio demos. The mock bank also includes *One Dance* as a YouTube/fan-chart example.

### Compatibility and requirements
- Supported play and mapping browsers: desktop **Chrome or Edge**.
- Gameplay requires WebGL 2, a four-core CPU, and 4 GB RAM; mapping new songs benefits from 8 GB RAM.
- Safari and iOS browsers are not supported yet. The app displays a compatibility notice; the “Open it anyway” option is intended for testing.

### Demo tracks

| Song | Audio | Mapping |
|---|---|---|
| **Neon Blueprint** | Built-in synth | Hand-mapped; demonstrates gameplay effects |
| **Ink and Fury** (organ toccata, C minor) | Real audio | Onset mapper |
| **The Restless Stacks** (waltz, D minor, 3/4) | Real audio | Onset mapper |

The two composed real-audio demo tracks were created for SchmollCrossword (MIT); see [NOTICE.md](NOTICE.md).

**Gameplay recordings:** run `npm run video` to record the main gameplay demo and `npm run video:overdrive` for the Overdrive, keybind, and Practice demonstration. Recordings are generated locally and are not committed to the repository.

## Project 3: Final build (Deliverable 5)

CS 2114 · Software Design & Data Structures · Fall 2026. This is the final build of Rhythm Architect.
It documents the working application, how to run the frontend and backend, how to run the test
suites, the model/view separation, the Practice Mode D4 change feature, and the final class/test-file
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

**The game is live at [rhythmarchitect.online](https://rhythmarchitect.online)**: open it in desktop
Chrome or Edge to play without installing anything.

The view is the game itself: HTML, CSS and TypeScript in `frontend/` (React, three.js, Tone.js). To
run it locally, it runs on its own against a mock server, with nothing else to start:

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

## Useful development scripts

Run these from `frontend/` unless noted otherwise.

| Command | Purpose |
|---|---|
| `npm run rive` / `npm run rive:check` | Rebuild Rive assets and validate them in the runtime |
| `npm run rive:bake` | Bake hit and hold effects into sprite sheets |
| `npm run map` | Re-map the bundled demo tracks with the onset mapper |
| `npm run video:listen` | Record the listening and mapping workflow |
| `npm run video` / `npm run video:overdrive` | Record gameplay demonstrations |
| `node tools/replay-listen.mjs <log.json>` | Replay a saved timing log; no audio is stored |
| `node tools/check/flow.mjs [outDir] [width] [height]` | Capture automated visual-flow checks |
| `node tools/check/autoplay.mjs <songId> <difficulty>` | Run a bot-driven gameplay check |

## Tests

The project has three test layers: Java model tests, Spring Boot/API tests, and frontend tests.

### Run the complete test suite

From the repository root, run each group in order. The backend Maven wrapper requires **Java 25**.

```powershell
cd backend
.\mvnw.cmd test

cd ..\frontend
npm install
npm test
npx playwright install chromium   # one-time browser setup
npm run test:e2e
```

### Java model and backend (JUnit)

Run from `backend/`:

```powershell
.\mvnw.cmd test
.\mvnw.cmd test "-Dtest=QueueTest"             # one test class
.\mvnw.cmd test "-Dtest=QueueTest,SongTest"   # selected classes
```

- **Model tests — `src/test/main/`:** `NodeTest`, `QueueTest`, `NoteTest`, `SongTest`, `SongWriterTest`, `ScoreTest`, `MainTest`, and `GameScoreTest`.
- **Backend tests — `backend/src/test/java/`:** `ApiTests`, `BackendApplicationTests`, `HeatTests`, `MappingTests`, `PlayTests`, `RechartTests`, `SupabaseTests`, `InputReviewTests`, and `RunReplayTests`.
- `Reviewed.java` is a test-support fixture, not a test class.

### D4 / Practice Mode test coverage

Practice Mode is covered at the model, API, and browser levels:

- `SongTest` (`getChartBetweenKeepsOnlyTheStretchInOrderAndLeavesTheChart`) checks that `Song.getChartBetween` returns only the notes inside the stretch, in time order, leaves the full chart untouched, returns an empty queue for a stretch with no notes, and rejects a stretch that ends before it starts.
- `PlayTests` (`practiceRunsOnlyTheStretchThroughSongGetChartBetween`) starts a practice run through the controller (`POST /api/play` with `from`/`to`) and checks that it holds only the stretch's notes, and that a backwards or non-numeric stretch is turned down with a 400 rather than a crash.
- The Playwright suite (`app.spec.ts`) chooses **Practice a part** on the start card, clicks a section of the song map, and checks that the loop is set to that section's times.

These tests give the D4 feature model-level coverage in addition to the backend and browser integration checks.

### Frontend unit tests (Vitest)

Run from `frontend/`:

```powershell
npm test
npx vitest run tests/unit/automap.test.ts   # one test file
npx vitest                                # watch mode
```

The unit suite covers:
- **Gameplay and scoring:** `engine`, `score`, `review`, and `heat`.
- **Mapping and chart quality:** `automap`, `automap-band`, `beatmap`, `beats`, `build-progress`, `drops`, `lanes`, `leadline`, `notes`, `sections`, `shape`, `trained`, `upgrade`, and `voice`.
- **Playback and timing:** `youtube`, `sync`, `lag`, `slow`, and `soundoff`.
- **Library and rendering:** `bank`, `graphics`, `music`, `perf`, and `stage-thread`.
- **Search:** `search`.

### Browser tests (Playwright)

Run from `frontend/`:

```powershell
npx playwright install chromium
npm run test:e2e
npm run test:e2e -- --headed   # show the browser while tests run
npx playwright test tests/e2e/app.spec.ts
```

The browser suite covers search, the music bank, favourites, listening and mapping with a fake YouTube player, the osu! fallback, gameplay, dev tools, pause/fail/results, and responsive layouts. The fake player keeps tests independent of live YouTube; the suite does not download the large mapping models.

### Type check and production build

```powershell
npm run typecheck
npm run build
```

Run these from `frontend/`. Type checking and the production build catch compile-time and bundling errors; they do not replace the test suites.

## The backend

The frontend calls the shared `/api` contract (or `VITE_API_BASE_URL`). The contract is documented in [docs/api.md](docs/api.md), with TypeScript types in [frontend/src/api/types.ts](frontend/src/api/types.ts).

Two implementations provide the same API:

- **Spring Boot backend — `backend/`:** the deployed/real service for song storage, search, favourites, source lookup, and independent run review.
  - Start it from `backend/` with `./mvnw spring-boot:run` (Windows: `mvnw.cmd spring-boot:run`).
  - Set `VITE_API_BASE_URL=http://localhost:8080` in `frontend/.env.local`.
  - Store songs in a local JSON file by default, or configure Supabase Postgres with `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`; see [docs/supabase.md](docs/supabase.md).
  - See [backend/README.md](backend/README.md) for Java requirements and environment variables.
- **Vite mock API — `frontend/mock-server/`:** starts automatically with the frontend when `VITE_API_BASE_URL` is unset. It stores local data in `frontend/.data/songs.json`.

The backend does **not** run audio mapping. The browser captures the selected tab's audio and sends only chart data, metadata, and mapping information to the API; the captured audio is not uploaded. If tab capture is unavailable, the app can use an osu! fan chart.

YouTube search by title and artist requires `YOUTUBE_API_KEY`. Pasting a YouTube video link does not require the search key. See [docs/youtube-api.md](docs/youtube-api.md).

## How mapping works

Mapping runs locally in the browser. The selected recording is captured once, analysed in a Web Worker, converted into four difficulty charts, and saved through the API.

```mermaid
flowchart LR
    Search["Search song"] --> Found{"Already mapped?"}
    Found -->|Yes| Load["Load saved chart"]
    Found -->|No| Select["Preview and select YouTube upload"]
    Select --> Capture["Capture tab audio"]
    Capture --> Analyse["Analyse beats and note attacks"]
    Analyse --> Build["Build Easy / Medium / Hard / Ultra"]
    Build --> Save["Save chart"]
    Capture -. "Capture unavailable" .-> Osu["Use osu! fan chart"]
    Osu --> Save
```

### Mapping stages

1. **Choose the recording.** Search by title and artist, preview results, and select the exact upload to avoid mapping the wrong version.
2. **Capture and align.** The browser requests permission to share tab audio, measures capture delay, and aligns audio chunks with the YouTube player's timeline.
3. **Analyse.** The worker estimates tempo, beats, meter, and note attacks. SuperFlux detects changes in the log-frequency spectrogram. Optional Demucs stem separation can help distinguish drums, bass, vocals, and other instruments.
4. **Generate and shape charts.** Ensomi R2 supplies the trained chart; beat/onset alignment, lane assignment, repeated-phrase and section handling, and difficulty thinning shape the four charts. If trained mapping is unavailable or fails, the onset mapper supplies the charts.
5. **Save.** The API receives chart data, song metadata, and the mapping report. Captured audio is discarded.

### Frontend architecture

The browser owns interaction, audio timing, mapping, and real-time gameplay. The diagram groups those responsibilities rather than showing every internal component.

```mermaid
flowchart LR
    UI["React UI"] --> Audio["Player and tab-audio capture"]
    Audio --> Worker["Mapping worker and models"]
    Worker --> Charts["Four charts"]
    UI --> Game["Gameplay engine"]
    Audio --> Game
    Game --> Stage["Three.js stage"]
    Charts --> API["Typed API client"]
    Game --> API
    API --> Server["Spring Boot or Vite mock API"]
```

- **UI:** search, song selection, settings, Music Bank, Practice, and results.
- **Mapping:** captures and analyses audio off the main UI thread.
- **Gameplay:** schedules notes from the player clock and judges input locally.
- **API client:** saves charts and sends run-input batches for server review.

### Backend architecture

The backend stores and serves song data, looks up external sources, and independently reviews gameplay runs. It does not perform audio mapping.

```mermaid
flowchart LR
    Client["Frontend API client"] --> API["REST controllers"]
    API --> Songs["Song and library services"]
    API --> Sources["YouTube and osu! services"]
    API --> Review["Run and score review"]
    Songs --> Store["SongStore"]
    Store --> Data["JSON file or Supabase"]
    Sources --> External["YouTube API / osu! charts"]
    Review --> Model["Java Song, Note, Queue, Score"]
```

- **Song services:** validate, search, and persist mapped songs and favourites.
- **Source services:** search YouTube and retrieve/convert osu! fan charts.
- **Run review:** checks submitted inputs and replays them against the selected chart and Java model.
- **Persistence:** local JSON by default; Supabase Postgres is optional.



## Final build: what changed from the specification

The original course design centred on a Java model and a planned Claude API chart generator, with
Easy, Medium, and Hard as the difficulty levels. The final application grew well beyond that
initial scope. The table separates changes to the original MVP from features that were explicitly
listed as stretch goals.

### Changes beyond the original MVP specification

| Area | Original specification | Final product | Why it changed |
|---|---|---|---|
| Mapping | The Java `SongWriter` was planned to use the Claude API to generate charts. | The browser captures the selected recording and uses beat tracking, onset analysis, and Ensomi R2 to build charts locally. | Listening to the actual recording gives the mapper timing evidence and avoids relying on generated notes that may not match the music. |
| Difficulty ladder | Easy, Medium, and Hard. | Easy, Medium, Hard, and **Ultra**. | Ultra was added as the fourth, densest difficulty and gives experienced players a higher ceiling. |
| Song discovery | A simpler song prompt / generation flow. | Search mapped songs, search YouTube, preview candidate uploads, and choose which recording to map. | Users need to select the correct version of a song before mapping it. |
| Audio and playback | A basic rhythm-game playback flow. | Real YouTube audio, browser tab capture for mapping, synchronized playback, and an osu! fan-chart fallback. | This lets the game work with real music and provides an alternate mapping path when tab capture is unavailable. |
| Game systems | The core note/queue/score model and basic play loop. | Holds, chords, timing grades, signal/health, stray-input penalties, Overdrive, Practice mode (the D4 change), and replay validation. | Play-testing exposed the need for more expressive note patterns, clearer feedback, challenge, and trustworthy scores. |
| Presentation | A functional game view. | A reactive 3D stage, animated backgrounds, hit effects, section cues, and song-specific visual palettes. | The visual experience became part of how the game communicates rhythm and major musical moments. |
| Service and persistence | A course-scale Java application. | A Spring Boot API, searchable song bank, favourites, optional Supabase persistence, and server-side run review. | The application needed to support saved maps and reliable play across sessions, not only a single local run. |

### Specified stretch goals

These were named as non-essential features in the project specification, rather than additions invented
during implementation:

| Stretch goal | User benefit in the specification | Final implementation |
|---|---|---|
| **Keybinds** | Let each player choose the inputs that feel comfortable for them. | Players can rebind the four lanes and Overdrive in Settings; assigned keys swap to avoid duplicate bindings. |
| **Music Bank** | Save mapped songs so users do not wait for another mapping pass and get a consistent chart. | The Bank stores and searches mapped songs A–Z and loads an existing chart instead of mapping the song again. |


### Reflection

- **Separation of concerns — now versus Week 10:** We now see it as more than putting code in
  different files. Each part should own a clear responsibility and communicate through a stable
  boundary. The Java model owns notes, queues, songs, and score rules; the browser owns real-time
  input, playback, mapping, and rendering; the backend owns persistence and independent run review.
- **Where separation paid off:** The Java `Song` and `Queue` can represent charts without knowing
  about React or Three.js. When Practice Mode was added, the model only needed one new method,
  `Song.getChartBetween`, to hand out part of a chart as its own `Queue<Note>`; the view and the
  controller built the loop and the speed on top of it without changing how notes are stored. Likewise, the stage and controls could evolve without
  changing the model's queue operations.
- **Where MVC felt like overhead:** Real-time rhythm gameplay cannot sensibly send every key press
  or frame through a server/controller round trip. The browser therefore judges hits immediately
  in `frontend/src/game/controllerLink.ts` and the gameplay engine; the backend's
  `PlayController`, `InputReview`, and `RunReplay` review submitted input batches separately.
  This keeps the responsive game loop local while preserving an independent score check.
- **What D4 revealed:** Adding Practice Mode showed how much of the game assumed a run is the
  whole song, from start to finish, at full speed: the clock, the controller's run, score saving,
  and failing all had to learn about a looped stretch at a slower rate. Keeping the stretch in the
  model (`getChartBetween`) meant the server could play a practice run through the same `Main`
  and `Queue<Note>` as a normal one. If starting over, we would treat "which part, how fast, and
  does it count" as a first-class description of a run from the beginning, so new ways of playing
  plug in rather than being threaded through existing code.
- **What changed from the original plan:** The planned Claude API chart-generation approach was
  replaced with browser-side audio capture and mapping. That made the browser responsible for
  analysis and synchronization, while the Java model remained focused on representing and
  validating the resulting chart.

### D4 change feature: Practice Mode

- **What it is:** a player can loop one part of a song instead of playing it start to finish. On the start card they choose **Practice a part**, drag the loop's start and end (at least three seconds) or click a section of the song map, and pick a speed: 50%, 75%, or 100%. The part loops until they pause and stop.
- **Why:** hard passages are learned by repetition. Practice lets a player drill the bar they keep missing, slowed down, without replaying the whole song or losing a run to it.
- **Model:** `Song.getChartBetween(difficulty, from, to)` returns the notes inside the stretch as a new `Queue<Note>`, in time order, without changing the song's full chart.
- **Controller:** a practice run is still played through `Main` on the server: `POST /api/play` takes `from` and `to`, and `PlayController` builds the run from `getChartBetween`. Bad stretches are rejected with a 400.
- **View:** the start card's loop picker and song map, the speed choice (the same speeds YouTube's player supports, so YouTube songs stay in sync), and the playback rate passed to the game clock.
- **Rules:** practice runs cannot fail and are never saved as bests.
- Practice Mode is **not** one of the two specified stretch goals.


### Next steps

The final build delivers the core playable loop, four difficulty levels, Practice Mode, song mapping, saved charts, and run review. Remaining improvements are focused on compatibility and quality rather than unfinished core gameplay:

- **Browser support:** investigate Safari and iOS audio capture and graphics limitations before enabling those platforms.
- **Mapping quality:** continue evaluating trained and onset-based charts across more genres, recordings, and audio conditions.
- **Performance and accessibility:** keep testing lower-end hardware, touch input, and readable visual feedback as the stage evolves.
- **Maintenance:** keep the model, backend, and browser test suites aligned when the chart format or run-validation rules change.

The two stretch goals specified in the project scope—**Keybinds** and **Music Bank**—are implemented. No additional stretch goal is being represented as a specified requirement.

## Individual writeups

The rubric requires a separate **½–1 page reflection from every group member**. Commit each
person's writeup to `writeups/` in the repository; do not upload the writeups to Canvas. Each
writeup should answer the individual questions in the assignment: what changed from the spec and
why; what separation of concerns means now versus Week 10; where keeping model and view apart paid
off; what D4 revealed and what the design would look like if starting over; where MVC felt like
overhead and how it was handled; and how GenAI use changed across the three projects.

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
| `InputReview` | Miles D'Antonio | Wrote it (GenAI-assisted); checks submitted gameplay inputs for invalid, duplicate, out-of-order, or implausible events. |
| `TileHeat` | Miles D'Antonio | Wrote it (GenAI-assisted); aggregates where players miss across reviewed runs. |
| `SourceController` | Miles D'Antonio | Wrote it (GenAI-assisted); exposes YouTube search and fan-chart routes. |
| `YouTubeService` | Miles D'Antonio | Wrote it (GenAI-assisted); looks up YouTube song videos. |
| `FanChartService` | Miles D'Antonio | Wrote it (GenAI-assisted); finds and retrieves osu! fan charts. |
| `Http` | Miles D'Antonio | Wrote it (GenAI-assisted); provides HTTP access used by source services. |
| `PlayController` | Miles D'Antonio; Darsh Sharma | Handles gameplay input and score-related API operations. |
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
| `backend/src/test/java/com/rhythmarchitect/backend/ApiTests.java` | Miles D'Antonio | Every route against a fresh song bank (GenAI-assisted). |
| `backend/src/test/java/com/rhythmarchitect/backend/PlayTests.java` | Miles D'Antonio | Playing through the controller: a press reaching Darsh's `Main`, the clock missing notes, practice's stretch, bad input turned down, a score kept only from a reviewed run (once), and the limits on starting runs and sending inputs (GenAI-assisted). |
| `backend/src/test/java/com/rhythmarchitect/backend/MappingTests.java` | Miles D'Antonio | Name matching (near misses too), the song check and the osu! port (GenAI-assisted). |
| `backend/src/test/java/com/rhythmarchitect/backend/RechartTests.java` | Miles D'Antonio | Older songs' charts made again on the new difficulty ladder: kept only when every tile was in their Ultra (GenAI-assisted). |
| `backend/src/test/java/com/rhythmarchitect/backend/songs/RunReplayTests.java` | Miles D'Antonio | A recorded run checked against the chart and counted again through `GameScore`, Overdrive's grace included (GenAI-assisted). |
| `backend/src/test/java/com/rhythmarchitect/backend/SupabaseTests.java` | Miles D'Antonio | The song bank in Supabase, against a stand-in for its REST API (GenAI-assisted). |
| `backend/src/test/java/com/rhythmarchitect/backend/songs/InputReviewTests.java` | Miles D'Antonio | The controller's review of a run's inputs: malformed, out of order, past the end, double presses, faster than real time, too many presses, hits nobody pressed for (GenAI-assisted). |
| `backend/src/test/java/com/rhythmarchitect/backend/HeatTests.java` | Miles D'Antonio | Where players miss: each checked run's tiles counted per tile, tiles that don't fit ignored (GenAI-assisted). |
| `backend/src/test/java/com/rhythmarchitect/backend/BackendApplicationTests.java` | Miles D'Antonio | The app starts (generated by Spring Initializr). |
| `backend/src/test/java/com/rhythmarchitect/backend/Reviewed.java` | Miles D'Antonio | Shared test fixture for reviewed-run scenarios. |
| `frontend/tests/unit/build-progress.test.ts` | Miles D'Antonio | Mapping progress and state transitions (GenAI-assisted). |
| `frontend/tests/unit/drops.test.ts` | Miles D'Antonio | Song-section/drop detection (GenAI-assisted). |
| `frontend/tests/unit/graphics.test.ts` | Miles D'Antonio | Graphics settings and rendering profiles (GenAI-assisted). |
| `frontend/tests/unit/shape.test.ts` | Miles D'Antonio | Chart-shaping behavior (GenAI-assisted). |
| `frontend/tests/unit/soundoff.test.ts` | Miles D'Antonio | Audio behavior when sound is disabled (GenAI-assisted). |
| `frontend/tests/unit/engine.test.ts` | Miles D'Antonio | The game rules: judging, holds, combo, score, each tile's result in chart order (GenAI-assisted). |
| `frontend/tests/unit/review.test.ts` | Miles D'Antonio | The controller's review, the mock backend's copy of the server's (GenAI-assisted). |
| `frontend/tests/unit/leadline.test.ts` | Miles D'Antonio | Every difficulty as the song's own lines: the singing where it's sung, the drums where it isn't, every note of a piano solo on Ultra, the easier charts the same rhythm simplified, a returning phrase charted alike, lanes that mirror the tune, a piano chord as a chord on Ultra, every chart ending on a chord (GenAI-assisted). |
| `frontend/tests/unit/sections.test.ts` | Miles D'Antonio | The song's form: the choruses found as the music that comes back loudest, the intro and the bridge, more density in the chorus and the most in the last, a fade charted with nothing but a quiet outro that keeps its beat played to the end (GenAI-assisted). |
| `frontend/tests/unit/lag.test.ts` | Miles D'Antonio | A lagging video: how far ahead it has loaded and how fast, when to count back in, when to show the connection card, Continue waiting after three (GenAI-assisted). |
| `frontend/tests/unit/heat.test.ts` | Miles D'Antonio | Where players miss, the mock backend's copy of the server's rules (GenAI-assisted). |
| `frontend/tests/unit/search.test.ts` | Miles D'Antonio | The song search's near misses ("once dance" finds One Dance), the same cases as the server's (GenAI-assisted). |
| `frontend/tests/unit/slow.test.ts` | Miles D'Antonio | Slow moments: what was set off when the frames fell (GenAI-assisted). |
| `frontend/tests/unit/notes.test.ts` | Miles D'Antonio | Basic Pitch hearing a melody note by note, at its pitch and length (GenAI-assisted). |
| `frontend/tests/unit/score.test.ts` | Miles D'Antonio | The score rules (`Score`'s, with the multiplier and holds), checked against `GameScore` (GenAI-assisted). |
| `frontend/tests/unit/automap.test.ts` | Miles D'Antonio | Tests the onset mapper's chart generation and note placement (GenAI-assisted). |\n| `frontend/tests/unit/automap-band.test.ts` | Miles D'Antonio | Benchmarks and tests the onset mapper's band-based note detection (GenAI-assisted). |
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
| `frontend/tests/e2e/app.spec.ts` | Miles D'Antonio | Browser workflows for the full game, including the listening flow, gameplay, results, and responsive behavior (GenAI-assisted). |

### GenAI note

GenAI was used as a development assistant, not as an unchecked source of finished code. The team
completed an initial specification drafted from a GenAI-generated template. Claude Code (Anthropic)
assisted with implementation, test creation, code review, debugging, and connecting components
across the Java model, Spring Boot service, and TypeScript frontend. This made it practical to
prototype and iterate on a much larger mapping and gameplay pipeline within the project schedule;
the team still had to understand the design, evaluate suggestions, run the code, and decide what to
keep. The attribution tables identify the classes and test files and describe that assistance.

**How our use changed across the three projects:** Early work relied more on broad prompts for
brainstorming, understanding unfamiliar code, and exploring architecture. By the later deliverables,
we used GenAI more as a collaborator on specific implementation and integration tasks: generating
test cases, tracing behavior across components, comparing approaches, and helping debug failures.
By Deliverable 5, prompts were much more diagnostic. We supplied the exact error, relevant code,
environment, browser/device, and expected behavior, then checked the proposed fix against the
repository and actual results. The shift was from asking for large pieces of a solution to using
small, testable requests and reviewing each result.

**What went well:** GenAI helped us move between Java, Spring Boot, TypeScript, audio-processing
code, and browser tooling; it also helped generate test ideas and narrow down bugs faster than
working through every unfamiliar API from scratch. **What went poorly:** suggestions sometimes
assumed files, APIs, or behavior that did not exist, and a change that appeared correct in one
environment could fail in another. Generated code could also be overly broad or introduce
unnecessary complexity. We learned to treat outputs as hypotheses, inspect the actual repository,
run focused tests, and verify behavior instead of accepting a plausible explanation.

The application also uses AI models at runtime: Ensomi R2 and the Beat This! beat tracker run in the
player's browser. The earlier Claude-based chart-generation experiment was removed. Third-party
models and code are credited in [NOTICE.md](NOTICE.md).

For the presentation's **Exceeds** evidence criterion, include one real prompt and the corresponding
output or code change in the slide deck. The README records the team's process; the slide should
show a concrete example rather than a reconstructed or invented prompt.
