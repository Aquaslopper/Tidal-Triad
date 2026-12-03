# Learn the Code — Tidal Triad

> **Purpose of this document:** a complete, friendly walkthrough of how this
> codebase works, so a new developer or AI agent can understand the project
> quickly and start contributing safely. Read it top to bottom once, then use
> the section headings as a reference.
>
> **Related documents in this repo:** `README.md` (setup, Windows build,
> verification checklist) and `MUSIC.md` (user-provided music feature).

---

## Table of contents

1. [What this project is](#1-what-this-project-is)
2. [Quickstart](#2-quickstart)
3. [The big picture](#3-the-big-picture)
4. [Repository map](#4-repository-map)
5. [Core design principles](#5-core-design-principles)
6. [Game rules engine (`src/game/logic.ts`)](#6-game-rules-engine-srclogicts)
7. [AI opponents (`src/game/ai.ts`)](#7-ai-opponents-srccgameaits)
8. [Game data (`src/game/cards.ts`, `exploration.ts`)](#8-game-data-srccgamecardsts-explorationts)
9. [Save system (`src/game/store.ts`)](#9-save-system-srccgamestorets)
10. [Settings & user music](#10-settings--user-music)
11. [Sound engine (`src/game/sound.ts`)](#11-sound-engine-srccgamesoundts)
12. [UI layer, component by component](#12-ui-layer-component-by-component)
13. [Styling & the PS2 look (`src/index.css`)](#13-styling--the-ps2-look-srccindexcss)
14. [Desktop shell: Electron (`main.cjs`, `preload.cjs`)](#14-desktop-shell-electron-maincjs-preloadcjs)
15. [Tests & CI](#15-tests--ci)
16. [How to extend the game](#16-how-to-extend-the-game)
17. [Common pitfalls & troubleshooting](#17-common-pitfalls--troubleshooting)
18. [Glossary](#18-glossary)

---

## 1. What this project is

**Tidal Triad** is an original, sunny island card game for one player against
the computer. It is inspired by classic 3×3 "flip the neighboring card"
battles, but all characters, creatures, artwork and text in this project are
original creations made for this game.

How a match works, in one paragraph: both sides bring five cards and take
turns placing one card onto a 3×3 grid. Every card has four numbers (top,
right, bottom, left; 1–9, plus "A" for 10). When your card touches an enemy
card, the higher touching number flips the enemy card to your color. Some
rivals also enable the **SAME** rule (two exactly matching sides flip both
neighbors) and the **PLUS** rule (two equal number-sums flip both neighbors);
cards flipped by those rules can chain-flip weaker neighbors as a **Combo** —
an independent rule flag that only does something when SAME or PLUS is on,
just like in FF8. A separate **Chain Attack** rule (FF15-style, on by
default in Free Game) additionally chains *basic* captures: every card you
flip keeps attacking weaker neighbors with its own number. In Free Game, a
**match settings window** opens after the five cards are picked so you can
toggle SAME, PLUS, COMBO, CHAIN ATTACK, SAME WALL and ELEMENTAL yourself
before the match starts. Because FF8-style chains are rare in random
matches, the settings window also has a **Combo demo**: a scripted board
where one placement always produces a SAME capture plus a three-card chain
(`src/game/demo.ts`, verified by the test suite).
When the grid is full, whoever controls more cards (board cards plus the one
left in hand) wins.

Around the matches there is a small adventure layer:

- An **island map** with 7 rivals, unlocked in sequence. Each rival has its
  own deck, AI personality, ruleset, dialogue and unlockable story chapter.
  Before each match you can pick a **difficulty**: Easy strips every special
  rule and softens the rival's mind, Normal plays them exactly as designed,
  and Hard always enables Combo and Chain Attack and sharpens them one
  rung (`src/game/difficulty.ts`).
- An **Explore tab** with 7 shore-find spots that grant exclusive cards.
- A **card binder** archiving all 60 cards.
- A **story journal** (Pilgrimage Chronicles) that fills in as you progress.
- A **tutorial** with illustrated rule pages and a practice match.
- **Options** for sound/music settings and user-provided background music.

The game runs in a browser **and** as a standalone Windows desktop app
(Electron). Both share exactly the same frontend code.

---

## 2. Quickstart

Requirements: **Node.js 22.12 or newer** and npm.

| Command | What it does |
|---|---|
| `npm ci` | Clean, reproducible install from `package-lock.json` |
| `npm run dev` | Play in the browser (Vite dev server) |
| `npm run build` | Production web build into `dist/` |
| `npm test` | Runs all unit tests (game logic + desktop shell tests) |
| `npm run desktop` | Builds the web game, then opens it in an Electron window |
| `npm run smoke:desktop` | Builds, then runs the automated Electron smoke test |
| `npm run dist` | Builds the Windows release (portable EXE + external `assets/img/`) into `release/` |
| `npm run dist:portable` | Same Windows release build (portable is the only configured target) |

A successful web build produces a single self-contained `dist/index.html`
(JavaScript and CSS are inlined into it) plus the image files in `dist/img/`.
The browser and the unpackaged desktop app serve that `dist/` folder directly.
The packaged Windows app is different: its images live outside the app bundle
in `assets/img/` beside the launcher EXE — see Section 14.

---

## 3. The big picture

```
┌─────────────────────────────────────────────────────────────┐
│  Electron shell (main.cjs)  ── desktop only                  │
│  · serves dist/ + external assets/img via tidal:// protocol  │
│  · owns the window, the music file picker (IPC)              │
├─────────────────────────────────────────────────────────────┤
│  React UI (src/components/*, src/App.tsx)                    │
│  · screens: title, map, deck picker, match, binder, ...      │
│  · drag & drop, keyboard play, animations, dialogue          │
├─────────────────────────────────────────────────────────────┤
│  Game core (src/game/*) — pure TypeScript, no React          │
│  · logic.ts    rules engine (flips, Same/Plus/Combo)         │
│  · ai.ts       rival personalities                           │
│  · cards.ts    60 cards, 7 rivals, starter deck              │
│  · store.ts    save schema, migration, match rewards         │
│  · sound.ts    synthesized sound effects + ocean ambience    │
│  · music.ts    user-provided looping music (IndexedDB)       │
│  · settings.ts persisted sound/music preferences             │
│  · backgrounds.ts  per-match background image picker         │
│  · exploration.ts  shore-find stops                          │
└─────────────────────────────────────────────────────────────┘
        persistence: localStorage (save + settings)
                     IndexedDB (user music file)
```

The single most important architectural idea: **all game rules live in plain
TypeScript under `src/game/` and never import React.** That is why the rules
can be unit-tested with plain Node, and why the same code runs unchanged in a
browser tab and inside the desktop app.

---

## 4. Repository map

```
tidal-triad/
├── index.html                  Browser entry; loads src/main.tsx
├── package.json                Scripts + electron-builder config
├── package-lock.json           Locked dependency versions (use npm ci)
├── vite.config.ts              React + Tailwind + single-file output
├── tsconfig.json               Strict TypeScript settings
├── main.cjs                    Electron main process (window, protocol, IPC)
├── preload.cjs                 Tiny secure bridge exposed to the renderer
├── asset-paths.cjs             Resolves the external image folder for packaged builds
├── scripts/
│   └── stage-windows-release.cjs  Stages EXE + assets/img into the release folder
├── README.md                   Setup, Windows build, verification checklist
├── MUSIC.md                    How the user-music feature works for players
├── build/
│   ├── icon.ico                Windows app icon (multi-size .ico)
│   └── icon-512.png            512×512 master icon artwork
├── public/img/                 All artwork (copied into dist/img at build)
│   ├── bg-title.jpg            Title-screen background
│   ├── bg-match-*.jpg          Four rotating match backgrounds
│   ├── bg-beach.jpg            Default sunny beach background
│   ├── map-island.jpg          Island map artwork
│   └── c-*.jpg                 Eight creature renders used by all 60 cards
├── .github/workflows/
│   └── windows-build.yml       CI: test → smoke test → Windows build
├── src/
│   ├── main.tsx                React root mount
│   ├── App.tsx                 Screen router + save owner (see §12)
│   ├── electron.d.ts           TypeScript types for the preload bridge
│   ├── index.css               Tailwind v4 + all hand-written PS2 styling
│   ├── utils/cn.ts             Tiny class-name helper
│   ├── game/                   ← pure game logic (no React imports)
│   │   ├── types.ts            Shared types: cards, rivals, board, rules
│   │   ├── cards.ts            Card catalog, rival definitions, starter deck
│   │   ├── demo.ts             Scripted combo-demo board (guaranteed chain)
│   │   ├── difficulty.ts       Easy/Normal/Hard rival scaling
│   │   ├── logic.ts            Placement + flip resolution
│   │   ├── ai.ts               Four AI personalities
│   │   ├── exploration.ts      Seven shore-find stops
│   │   ├── store.ts            Save schema, migration, rewards, shore claims
│   │   ├── sound.ts            Synthesized SFX + ocean ambience
│   │   ├── music.ts            User music storage/playback (IndexedDB)
│   │   ├── settings.ts         Persisted audio preferences
│   │   └── backgrounds.ts      Match background rotation
│   └── components/             ← React UI only
│       ├── StartScreen.tsx     Title menu, stats, quick sound toggles
│       ├── OptionsScreen.tsx   Settings, music management, save handling
│       ├── MapScreen.tsx       Island map: Rivals tab + Explore tab
│       ├── DeckPicker.tsx      Choose exactly 5 cards for a match
│       ├── MatchSettings.tsx   Free Game rule window (Same/Plus/Combo/…)
│       ├── ComboDemo.tsx       Scripted one-placement chain-flip demo
│       ├── GameBoard.tsx       The 3×3 match itself (largest component)
│       ├── Card.tsx            Card face rendering (all sizes/contexts)
│       ├── Collection.tsx      Card binder / archive browser
│       ├── StoryChronicles.tsx Story journal (rival tales + coast notes)
│       ├── Tutorial.tsx        Illustrated rules + practice match
│       ├── GameBackground.tsx  Background image + daytime color wash + glow
│       └── Pyreflies.tsx       Canvas drifting-light particle layer
└── tests/
    ├── game.test.mjs           Rules, save migration, rewards, coverage tests
    ├── rules.test.mjs          Elemental, Same Wall, Combo, original-ranks edge cases
    ├── desktop.test.mjs        Electron shell contract tests
    ├── asset-paths.test.mjs    External image folder resolution + traversal tests
    ├── startup-timing.test.mjs  Main-process timing file tests
    ├── startup.test.mjs      Renderer timing gate/dedupe tests
    ├── electron-smoke.cjs      In-Electron checks run by the smoke launcher
    └── run-electron-smoke.cjs  Launches the real app twice; checks persistence
```

---

## 5. Core design principles

1. **Logic/UI separation.** `src/game/*` knows nothing about React, the DOM,
   or Electron. Components import game functions and render the results.
   If a change is about *rules or data*, it belongs in `src/game/`; if it is
   about *pixels or input*, it belongs in `src/components/`.
2. **`App.tsx` is the single owner of the save.** Components never write to
   storage directly; they call callbacks (`onFinish`, `onCollectFind`, …)
   and `App` applies pure functions from `store.ts` and persists the result.
3. **Saves are normalized, never trusted.** Every load goes through a repair
   pass that drops unknown ids, de-duplicates progress lists and guarantees
   the player always has at least five playable cards.
4. **Relative asset paths.** Images are referenced as `./img/…` so the same
   build works from a web server root, from `file://`, and from the desktop
   app's custom protocol. Never reintroduce absolute `/img/…` paths. The
   packaged Windows shell maps those same `./img/…` requests to the external
   `assets/img/` folder beside the EXE, so the renderer needs no
   platform-specific URLs.
5. **The desktop origin is sacred.** The Electron app serves the game from
   the fixed origin `tidal://game`. Saves (localStorage) are tied to that
   origin. Changing the app name, identifier or origin starts a fresh save
   profile — treat those values as permanent.
6. **No network, no backend.** The game is fully offline. User music is
   stored locally (IndexedDB) and never uploaded anywhere.

---

## 6. Game rules engine (`src/game/logic.ts`)

This is the heart of the game. The main export is a pure function:

- **Input:** current board, cell index to fill, the card being placed, whose
  card it is, and the active ruleset (`{ same, plus, combo, chainAttack }`
  booleans, plus optional `elemental` and `sameWall`). Run rulesets through
  `normalizeRules` to enforce the FF8 dependencies (Combo needs Same or
  Plus; Same Wall needs Same) before handing them to the engine; Chain
  Attack has no prerequisites.
- **Validation:** placing into an occupied or out-of-range cell throws an
  error. Callers are expected to only offer legal cells.
- **Output:** a brand-new board array (the input board is never mutated),
  the list of flipped cell indexes, how many of those flips came purely from
  Combo chain reactions (`chained`), and which special rule fired
  (`'same'`, `'plus'`, `'same + plus'` or `null`) so the UI can show the
  right banner and play the right sound.

Resolution order inside the function:

1. **Basic flips** — for each orthogonal neighbor owned by the opponent, if
   your touching number is *strictly greater* than theirs, that card flips.
2. **SAME seeds** (if enabled) — if your placed card's touching numbers match
   two or more neighbors exactly, those enemy neighbors flip regardless of
   the basic comparison.
3. **PLUS seeds** (if enabled) — compute the sum of your number + each
   neighbor's touching number; any sum value that occurs two or more times
   flips the matching enemy neighbors.
4. **Chain reactions** — the engine collects chain seeds: cards captured by
   SAME/PLUS seed Combo chains (when `combo` is on), and basic captures seed
   Chain Attack chains (when `chainAttack` is on). Each chained card applies
   basic flips to *its* neighbors using its own numbers, which can chain
   further. This is what makes big swing turns possible, and `chained`
   counts the flips that came purely from these reactions.

**Elemental & Same Wall (optional).** When `elemental` is on, a card on a
matching element tile gets +1 to all ranks and a non-matching card gets −1
(0 and 11 are legal). These modifiers apply to basic captures and combos
only — SAME, PLUS and Same Wall always compare the original printed ranks,
exactly as in FF8. When no explicit element layout is passed, the engine
falls back to `DEFAULT_ELEMENTAL_BOARD`; the AI and the real placement share
that same layout. `sameWall` (only meaningful with `same`) lets an A facing
the board edge count as one Same match.

Helper functions in the same file:

- `countOwned(board, owner, handSize)` — board cards of that color **plus**
  the unplayed hand card. This is the final score in Triple-Triad-style
  counting, and it is why a 5–4 board can still be a 5–5 draw.
- `emptyCells(board)` — indexes of unfilled cells (used by the AI and UI).
- `rankLabel(n)` — renders 10 as `"A"`, everything else as the digit.
- `normalizeRules(rules)` — coerces a ruleset to be self-consistent:
  `combo` is forced off unless `same` or `plus` is on, `sameWall` is forced
  off unless `same` is on. The match settings window runs every toggle
  through it, and `App` normalizes the chosen Free Game rules once more.
- `describeRules(rules, separator)` — human-readable summary such as
  `Basic + SAME + CHAIN ATTACK`, shared by the match HUD, the map dialog, and
  the settings window so all three can never disagree.

Board representation: a plain array of 9 slots, row-major
(`0 1 2 / 3 4 5 / 6 7 8`). Each slot is either `null` (empty) or a
`BoardCard` (`{ card, owner, justFlipped? }`). Neighbor directions are
precomputed once into a lookup table mapping each cell to
`[neighborIndex, mySide, theirSide]` triples, where sides are
`0=top, 1=right, 2=bottom, 3=left`.

---

## 7. AI opponents (`src/game/ai.ts`)

One exported function picks a move (`{ handIndex, cell }`) given the rival's
personality style, the board, both hands and the ruleset. Every legal move is
enumerated, scored by simulating the rules engine, and the best-scoring move
wins (with a tiny random jitter so play does not feel robotic).

| Style | Behavior |
|---|---|
| `rookie` | Mostly random; occasionally (35%) takes the move with the most immediate flips. |
| `greedy` | Maximizes flips *right now*; prefers spending low-level cards. |
| `defender` | Values flips, but subtracts a penalty for each weak side left exposed to an empty cell ("exposure"). |
| `tactician` | One-ply lookahead: simulates the player's best reply to each candidate move and picks the move whose worst-case outcome is best. |

Note the AI only ever *suggests* a move. `GameBoard` applies it through the
same `placeCard` function the player uses, so the AI can never break the rules.

---

## 8. Game data (`src/game/cards.ts`, `exploration.ts`)

### Cards

`CARDS` is the master catalog: **60 cards**, grouped by level 1–8. Each card
definition contains:

- `id` — stable unique string (never reuse or rename an id; saves reference it).
- `name`, `flavor` — display name and a short piece of sunny flavor text.
- `art` — which of the eight creature renders to show (`c-fin`, `c-crab`,
  `c-bird`, `c-hound`, `c-golem`, `c-serpent`, `c-sprite`, `c-whale`).
- `filter` (optional) — a CSS filter string (hue-rotate, saturate, …) that
  recolors the shared render so variants look distinct.
- `level` (1–8), `ranks` `[top, right, bottom, left]` with values 1–10
  (10 is written `A` in data), `element`
  (`water/fire/thunder/ice/holy/wind/earth`), and `sphere`
  (`Power/Mana/Speed/Ability/Fayth`) used for badges in the UI.

`CARD_MAP` is a derived id→card lookup. `STARTER_DECK` is the nine-card
opening collection every new save begins with.

### Rivals

`OPPONENTS` defines the seven map rivals in unlock order. Each entry has a
name, title, location, AI `style`, `rules`, map coordinates (`x`/`y` in
percent), an emoji `avatarIcon`, a color, and three dialogue lines
(`intro`, `winQuote`, `loseQuote`) plus a story chapter (`chapterTitle`,
`chapterStory`) unlocked by beating them.

Every rival also has a `rematchDeck`: after the first win, the rival dialog
offers a **Rare Rematch** whose five dealt cards come from that second deck.
This is how the highest-level cards (including several level-8 cards) enter
the game. The tests enforce that every one of the 60 cards is obtainable
through *some* source (starter, rival deck, rematch deck, or shore find).

### Shore finds

`exploration.ts` defines seven optional exploration stops. Each stop has a
name, region, map position, a short travel vignette, and exactly one reward
card. A stop unlocks when a specific earlier rival has been beaten (the
first stop is open from the start). Claiming is handled by the store
(Section 9) with an anti-farming rule: one copy per stop, but a lost copy
can be recovered at the same spot.

---

## 9. Save system (`src/game/store.ts`)

All progression lives in one object, persisted to `localStorage` under the
key **`tidal-triad-save-v1`**:

| Field | Meaning |
|---|---|
| `collection` | Playable card copies (duplicates allowed). The deck picker reads this. |
| `seen` | Permanent archive of every card ever obtained. The binder shows these even if the playable copy was lost. |
| `defeated` | Rival ids beaten at least once. Drives map unlocks, rematches and story chapters. |
| `visited` | Shore-find ids already discovered. |
| `wins`, `losses` | Match counters shown on the title screen. |

Key functions:

- `normalizeSave(value)` — the migration/repair gatekeeper. Every load goes
  through it. It filters out unknown card/rival/find ids, de-duplicates
  lists, clamps counters to sane numbers, backfills `seen` from the current
  collection and visited finds, and tops the collection up to five cards if
  a damaged save would otherwise strand the player.
- `loadSave()` / `persist(save)` / `resetSave()` — storage I/O. Storage
  failures (private mode, quota) are swallowed so the game still runs for
  the session; only persistence is lost.
- `recordMatch(save, result, mode, opponentId, takenId?, lostId?)` — the
  single place where match rewards are decided:
  - **stake** match (map): a win adds the picked card to `collection` and
    `seen`, and marks the rival defeated; a loss removes the lost card
    (lending a basic Reef Darter if the collection would drop below five).
  - **tutorial** match: a win also keeps the picked card (a souvenir), but
    never marks a rival defeated.
  - **free** match: results only change the win/loss counters. No cards
    ever move.
  - **draw**: counters unchanged, nothing else happens.
- `claimFind(save, find)` — grants a shore-find card once; if the copy was
  later lost, visiting again recovers exactly one copy.

`App.tsx` persists automatically: a `useEffect` writes the save to storage
whenever it changes, so no component can forget to save.

**Desktop note:** in the Electron app these saves live under the app's
per-user profile (tied to the `tidal://game` origin). They do **not**
migrate from browser saves automatically. See `README.md`.

---

## 10. Settings & user music

Two small modules plus one screen:

- **`src/game/settings.ts`** — persisted audio preferences (sound effects
  on/off, ocean ambience on/off, music volume). Stored separately from the
  game save so resetting progress does not have to reset preferences.
- **`src/game/music.ts`** — the user-provided music player. The player picks
  an audio file (max 25 MB) which is stored in **IndexedDB** (per browser /
  app profile, never uploaded) and looped during play. Playback goes through
  an `<audio>` element with its own gain/volume, independent of the effects
  channel — except that the master **Sound Off** switch mutes music too.
  Autoplay restrictions are handled by starting playback on the first user
  gesture (e.g. choosing a menu item or pressing Play in Options).
- **`src/components/OptionsScreen.tsx`** — the Options UI: toggles, sliders,
  Add Music / Remove, and save handling (including a guarded restore path
  that validates before replacing the current save).

How the file reaches the app differs by platform:

- **Browser:** a standard file input reads the file directly.
- **Desktop:** the renderer asks the main process via IPC (`select-music`);
  `main.cjs` opens the native file picker, validates extension and size
  (25 MB cap), and returns the file as base64. The renderer then stores it
  in IndexedDB exactly like the browser path. The sender is verified to be
  the game's own page before the picker is allowed to open.

See `MUSIC.md` for the player-facing description.

---

## 11. Sound engine (`src/game/sound.ts`)

All sound effects are **synthesized live with the Web Audio API** — there are
no audio files in the project. A singleton named `sound` exposes methods such
as `cursor()`, `select()`, `cancel()`, `placeCard()`, `flip()`, `combo()`,
`victory()`, `defeat()` and `whistle()`, each built from oscillators and
filtered noise envelopes.

Design points worth knowing:

- The `AudioContext` is created **lazily** on first use and resumed inside
  user-gesture handlers, satisfying browser autoplay policies.
- Every effect routes through one **master gain node (0.42)** so the retro
  effects sit quietly under gameplay. To change overall loudness, change
  that single value.
- The ocean ambience is a looping white-noise buffer through a low-pass
  filter whose cutoff is modulated by a slow LFO (about a 6–7 second wave
  cycle), mimicking surf rolling in and out. It can be stopped cleanly
  (source, LFO and gain are all disconnected).
- `toggleMute()` flips the master mute and also silences the ambience gain.

---

## 12. UI layer, component by component

### `src/App.tsx` — the conductor

A small state machine. State: the current `save`, the current `screen`
(`start | map | collection | tutorial | deck | game | story | options`),
the current opponent, the chosen five-card deck, the match mode, a rematch
flag, and a match counter used as a React `key` so each match mounts fresh.
It renders exactly one screen component at a time and wires callbacks:
starting a challenge/free/tutorial match, confirming a deck, finishing a
match (via `recordMatch`), claiming a shore find, opening the story log
(with back-navigation memory), and resetting the save.

### Screens

- **`StartScreen`** — title, menu (Island Map, Free Game, Card Binder,
  Pilgrimage Chronicles, How to Play, Options), win/loss/card stats, quick
  sound toggles, and save reset. Menu items play cursor/select sounds on
  hover/click.
- **`MapScreen`** — the painted island map with two tabs:
  **Rivals** (seven pins, locked until the previous rival is beaten; each
  opens a dialog with dialogue, an Easy/Normal/Hard **difficulty selector**
  whose choice live-updates the previewed Play Style and Arena Rules,
  stakes, and buttons for a Classic Match and — after beating them — a Rare
  Rematch; the chosen tier is applied by `App` to the rival's rules and AI
  style when the challenge starts) and **Explore**
  (seven diamond shore-find markers; locked ones are inert, unlocked ones
  open a vignette dialog showing the reward card and an Add-to-binder /
  Find-again button). The header shows progress and links to the story log.
- **`DeckPicker`** — choose exactly 5 cards from the collection. Clicking
  toggles selection; the ribbon at the top shows the current hand; "Auto
  Best 5" sorts by level then total ranks and picks the top five. The Play
  button stays disabled until five are chosen. In Free Game, "Ready to
  Play" instead opens the **match settings window** (`MatchSettings`) as a
  modal on top of the picker: toggle SAME, PLUS, COMBO, CHAIN ATTACK, SAME
  WALL and ELEMENTAL, watch the "Active rules" summary update live, then
  start the match with those rules. "Back to Deck" (or Escape) closes the window and
  keeps the picked hand; the chosen rules are remembered for the next Free
  Game in the same session. "▶ Combo Demo" opens `ComboDemo`, a scripted
  overlay where tapping the glowing center space always triggers a
  SAME capture plus a three-card chain, with the COMBO banner and fanfare.
  Stake matches and the tutorial skip the settings window and use their
  fixed rule sets.
- **`GameBoard`** — the match itself (the largest component):
  - Score HUD (your count vs rival count, turn indicator, location, active
    rules, Quit button).
  - Your hand on the left, rival hand on the right (face-down backs, except
    in the tutorial where the coach's cards are shown).
  - The 3×3 sand arena in the middle. Cards are sized by CSS variables with
    height breakpoints so the board always fits between HUD and dialogue.
  - **Three input methods, all equivalent:** drag & drop (HTML5 drag with a
    custom MIME type, glowing drop targets, lift/tilt styling), click-to-
    select then click a cell, and full keyboard control (cards and empty
    cells are focusable buttons operable with Enter/Space).
  - A card inspector preview on very wide screens; hover/focus previews the
    card being considered. With a card selected, hovering or dragging over an
    empty space previews the flip result: amber rings mark enemy cards that
    would flip, and a purple ring with a ⚡ badge marks cards that would flip
    *only* through a Combo chain reaction.
  - Placement animation (pop-in), flip animation, SAME/PLUS banners — plus a
    dedicated `COMBO!` / `CHAIN ATTACK!` banner, fanfare, and dialogue line
    whenever a chain reaction fires — rival dialogue lines reacting to big
    plays, and the end-of-match overlay:
    on a stake/tutorial win you pick one of the rival's five *dealt* cards;
    on a stake loss you see which card is taken; free games never move cards.
  - Timers are tracked and cleaned up on unmount so leaving mid-match never
    fires stray state updates. The match background is chosen **once** at
    mount (see `backgrounds.ts`).
- **`Card`** — the single source of card faces. Sizes: `sm`, `md`, `hand`
  (fills its hand slot), `binder` (fills a grid cell), `board` (fills a
  board cell), `lg`, `xl`, plus a face-down `hidden` back. Renders the
  artwork (with the card's CSS filter), the four-number rank cross in the
  top-left corner, an element badge, a sphere/level pip, and optionally the
  name plate. High-level cards (6+) get a golden shimmer ring.
- **`Collection`** — the binder. Shows archive progress (seen) separately
  from playable copies; undiscovered cards render face-down with a "?"
  back (their name/flavor stay hidden until found, but the detail panel
  reveals where to hunt for them). Filters by element and level, a
  "Missing only" toggle, copy-count badges, an "Archived" tag for
  seen-but-lost cards, and a detail panel (modal on small screens).
- **`StoryChronicles`** — the journal: a prologue plus one chapter per
  beaten rival and one coast note per visited shore. Locked entries stay
  locked with hints about how to unlock them.
- **`Tutorial`** — six illustrated pages (board, numbers, flipping, SAME,
  PLUS, spoils) with live card examples, ending in a practice match against
  the coach with on-screen hints and no stakes.
- **`OptionsScreen`** — audio toggles, music volume, Add/Remove music, and
  save actions (see Section 10).

### Backgrounds & particles

- **`GameBackground`** — full-screen image plus a bright daytime color wash
  and glow effects. It accepts a `theme` (`beach`, `blitz`, `temple`,
  `moonflow`) and an `image` path. All themes are deliberately *daytime* —
  the mood rule of this project is "always sunny".
- **`backgrounds.ts`** — the four match backgrounds
  (`bg-match-lagoon/temple/waterfall/village.jpg`) and
  `pickMatchBackground()`, which chooses one at random **once per match**
  (injectable random source for tests). The title screen uses
  `bg-title.jpg`.
- **`Pyreflies`** — a canvas overlay of slowly drifting, pulsing light
  motes (the signature particle motif). Purely decorative, `pointer-events`
  disabled, colors adapt to the scene theme.

---

## 13. Styling & the PS2 look (`src/index.css`)

The visual identity is "sunny beach, early-2000s console": pixelated
upscaled artwork, a CRT scanline + vignette overlay on every screen
(`.ps2-screen`), bevelled blue menu windows (`.win`), sand panels
(`.win-sand`), gold gradient buttons (`.btn`), and Georgia serif headings
with a hard drop shadow (`.ps2-title`).

Important rules encoded here:

- Card faces are 3:4; rank numbers are bold serif with a heavy multi-offset
  black outline so they stay readable over any artwork, sitting on a soft
  dark radial backing in the corner — deliberately small so the creature
  art stays the star.
- `.game-arena` exposes `--board-card-w` / `--hand-card-w` CSS variables;
  media queries step them down at shorter window heights so the board never
  slides under the HUD or the dialogue box.
- Drag states: `.card-draggable` (grab cursor, hover lift),
  `.card-dragging` (dimmed, tilted, glowing), `.cell-drop-ready` /
  `.cell-drop-hover` (target highlighting), and `.card-placed` (pop-in
  keyframes on landing).
- The binder/deck grids use `auto-fill` with a minimum column width so
  cards stay large but never overflow narrow windows.

If you change card sizing, re-check at 1920×1080, 1280×720, 390×844 and a
short window (e.g. 1280×600): the board must remain fully between the HUD
and the dialogue bar at every size.

---

## 14. Desktop shell: Electron (`main.cjs`, `preload.cjs`, `asset-paths.cjs`)

The desktop app is a thin, hardened shell around the web build:

- **Custom protocol.** The main process registers a privileged `tidal://`
  scheme and serves the `dist/` folder from it, with an explicit
  path-traversal guard (requests escaping the served folder get a 404). The
  game is loaded from the fixed URL `tidal://game/index.html`. Because the
  origin never changes, `localStorage` saves are stable even when the
  portable build unpacks to a different temp folder on each launch.
- **External image assets.** In the packaged Windows app, image requests
  (`/img/...`) are served from `assets/img/` beside the launcher EXE instead
  of from the app bundle. `asset-paths.cjs` resolves that folder: the
  portable launcher extracts the app to a temp directory, so
  `process.execPath` points at the disposable copy and electron-builder's
  `PORTABLE_EXECUTABLE_DIR` is the reliable anchor; non-portable packaged
  builds fall back to the executable's directory. `pathToFileURL` keeps
  install paths with spaces working, and the same traversal guard applies.
  Unpackaged runs (`npm run desktop`, smoke tests) return `null` from the
  resolver and keep serving `dist/img/`. If the external folder is missing,
  the app shows an error dialog naming the expected path and image requests
  return an explanatory 404; the title-screen shell itself still loads.
- **Window.** 1280×800, minimum 900×600, menu bar removed/hidden, dark
  beach-toned background while loading.
- **Security posture.** `nodeIntegration` off, `contextIsolation` on,
  sandbox on. The renderer can only reach the main process through the tiny
  preload bridge (`preload.cjs`), whose shape is declared for TypeScript in
  `src/electron.d.ts`. Navigation is locked to the game URL and new-window
  requests are denied.
- **Music picker IPC.** The single IPC channel (`select-music`) validates
  that the request comes from the game's own page, opens the native file
  dialog with an audio-extension filter, enforces the 25 MB cap, and
  returns the file's name + base64 data to the renderer.
- **Startup timing (test-only).** Setting `TIDAL_STARTUP_TIMING=1` before
  launching the packaged app writes JSONL with `electron-ready`,
  `window-created`, `renderer-navigation-started`,
  `renderer-navigation-finished`, `title-rendered` and
  `title-background-loaded` marks. `TIDAL_STARTUP_TIMING_FILE` chooses the
  path; otherwise it lands in the app's user-data directory. The preload
  bridge only exposes the timing reporter when the main process passes the
  `--tidal-startup-timing` argument, so ordinary runs are unaffected. The
  renderer marks the title via `src/game/startup.ts` and `StartScreen`;
  `GameBackground` reports when its image is ready.
- **Packaging** is configured in the `build` key of `package.json`
  (appId `com.tidaltriad.app`, product name "Tidal Triad", icon from
  `build/icon.ico`). `dist/**` is bundled except `dist/img/**`, and
  `asset-paths.cjs` is included alongside `main.cjs`/`preload.cjs`.
  electron-builder writes its intermediate portable output to
  `release/portable/`; `scripts/stage-windows-release.cjs` then assembles
  the distributable folder `release/Tidal-Triad-<version>/` containing
  `Tidal-Triad.exe` and `assets/img/`, verifies every source image was
  copied, and removes the intermediate output. Zip that folder for
  distribution. **Portable-target limitation:** the launcher is a single
  self-extracting EXE, so it cannot carry sibling files itself — the
  `assets` folder must always travel with it, and moving the EXE alone
  loses the artwork. See `README.md` for the build command and verification
  checklist. **Never change the appId, product name or protocol origin
  after release** — that is what keeps existing players' saves attached to
  the app.

---

## 15. Tests & CI

Run everything with `npm test` (game, rules, and desktop contract tests). The
suite uses Node's built-in test runner and bundles the TypeScript game modules
with esbuild on the fly — no extra test framework to install.

- **`tests/game.test.mjs`** — the rules/save contract:
  - all 60 cards exist, have artwork files, and are obtainable;
  - shore finds unlock in order, cannot be farmed, and can be recovered
    after a loss;
  - stake/tutorial/free reward rules are distinct;
  - a loss never leaves fewer than five playable cards;
  - old and damaged saves migrate safely;
  - save → reload → reset round-trips;
  - basic flips require a strictly higher number; SAME and PLUS flip and
    chain correctly (these tests use tiny hand-made cards, so they pin the
    *rules* themselves, not the catalog);
  - every AI personality returns a legal move.
- **`tests/rules.test.mjs`** — elemental modifiers on both cards, Same Wall
  edge matching, the original-printed-ranks rule for Same/Plus under
  Elemental, and AI/placement elemental consistency.
- **`tests/desktop.test.mjs`** — contract tests for the Electron shell
  (protocol, window, IPC behavior) without launching a GUI. It also checks
  that a packaged portable run serves images from `assets/` beside the
  launcher EXE, that a missing assets folder produces an error dialog, and
  that images stay excluded from the app bundle. It also exercises the
  test-only startup timing phases and the preload timing gate.
- **`tests/asset-paths.test.mjs`** — resolution rules for the external
  image folder: unpackaged vs. portable vs. non-portable packaged runs,
  `PORTABLE_EXECUTABLE_DIR` handling, paths with spaces, and traversal
  rejection for both POSIX and Windows path semantics.
- **`tests/startup-timing.test.mjs`** — the main-process timing file:
  disabled runs never write, enabled runs emit ordered JSONL.
- **`tests/startup.test.mjs`** — the renderer timing gate (browser/normal
  runs are silent) and once-per-phase dedupe.
- **`tests/run-electron-smoke.cjs`** — launches the real desktop app twice
  against a temporary profile and verifies the title screen, all fifteen
  images, and that saves persist between launches.
- **`.github/workflows/windows-build.yml`** — on push: installs, runs the
  tests and smoke test, builds the Windows distribution folder, verifies it
  contains the EXE and all 15 images, and uploads it as the
  `tidal-triad-windows` artifact for manual verification.

When you change rules, rewards or the save schema, expect these tests to
fail first — that is them doing their job. Update the test only when the
behavior change is intentional, and say so in your commit message.

---

## 16. How to extend the game

### Add a card

1. Add an entry to `CARDS` in `src/game/cards.ts` with a new unique `id`.
2. Reuse one of the eight existing `art` keys, optionally with a new CSS
   `filter` to differentiate it (adding a brand-new image also works: drop
   it into `public/img/` and reference its key).
3. Give the card at least one obtainable source: starter deck, a rival
   `deck`, a rival `rematchDeck`, or a shore find — the coverage test will
   fail until you do.
4. Run `npm test`.

### Add a rival

1. Append an `Opponent` to `OPPONENTS` in `cards.ts` (unlock order is array
   order — the previous rival must be beaten first).
2. Fill in deck (≥5 ids), rematchDeck (≥5 ids), style, rules, map `x`/`y`,
   color, `avatarIcon`, dialogue lines and story chapter fields.
3. Make sure the new rival's deck does not make earlier progression
   impossible, and that any brand-new cards in it satisfy the coverage test.
4. The map pin, dialog, rematch button, story chapter and background
   handling all pick the new rival up automatically.

### Add a shore find

1. Add a `ShoreFind` to `exploration.ts` with a unique reward card (create
   the card first, per above), a map position, and optionally
   `unlockAfter` set to the rival id that must be beaten first.
2. The Explore tab, binder source hints and story coast notes update
   automatically.

### Add a match background

1. Drop the image into `public/img/` (e.g. `bg-match-cove.jpg`).
2. Add its relative path (`./img/bg-match-cove.jpg`) to `MATCH_BACKGROUNDS`
   in `src/game/backgrounds.ts`. It will join the per-match random rotation.

### Change rules or AI

Edit `logic.ts` / `ai.ts` only, then run `npm test`. The hand-made-card
tests in `game.test.mjs` describe the current rules precisely; if you change
behavior intentionally, update those tests in the same commit.

### Change the save shape

Add fields in `types.ts`/`store.ts`, teach `normalizeSave` to default them
for old saves, and add a migration test. Never bump the storage key unless
you truly intend to wipe progress — and if you do, migrate the old data
forward instead of discarding it.

---

## 17. Common pitfalls & troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Blank window in Electron | `dist/` missing or stale — run `npm run build` (the `desktop`/`dist` scripts do this for you). Check the protocol handler serves `tidal://game/index.html`. |
| Broken images | Browser/dev: absolute `/img/…` paths crept back in, or a referenced file is missing from `public/img/` — keep paths relative (`./img/…`) and ship `dist/img`. Packaged Windows: the external `assets` folder is not beside `Tidal-Triad.exe` — restore it from the release folder. |
| "Missing image assets" dialog | The packaged app could not find `assets/img` next to the launcher EXE. Keep the whole distribution folder together; portable builds locate it through `PORTABLE_EXECUTABLE_DIR`, not the temp extraction. |
| No sound at first | Autoplay policy: audio starts after the first click/menu choice. This is by design; verify the toggles on the title screen. |
| Saves "disappeared" | Browser saves and desktop saves are separate profiles by design. In the desktop app, changing appId/origin/product name also starts a new profile — don't change them after release. |
| Board covers the HUD/dialogue | Card-size variables in `index.css` were changed. Re-check the height breakpoints at several window sizes (Section 13). |
| A card shows as "?" forever | It is undiscovered: check its source hint in the binder (rival, rematch, or shore find) and obtain it there. The coverage test guarantees a source exists. |
| Tests fail after a data edit | Usually a new card/rival/find broke an invariant (duplicate id, unobtainable card, deck < 5). Read the failing test name — they are written to point at the broken rule. |
| SmartScreen warning on the .exe | Builds are unsigned. Expected for personal distribution; code signing is the fix for a public release. |
| Music won't play in browser | Format support varies by browser; also playback may need one click first (autoplay). The desktop build accepts more formats via the native picker. |

---

## 18. Glossary

- **Stake match** — a map match where cards change hands (win → pick one of
  the rival's dealt cards; lose → forfeit your strongest card).
- **Free match** — casual match from the title screen; counters only, no
  cards ever move.
- **Tutorial match** — practice against the coach; no stakes, but a win
  keeps the picked card as a souvenir.
- **Seen / archive** — cards the binder remembers forever, even if the
  playable copy was lost. `collection` is what you can actually deck-build
  with right now.
- **Shore find** — a one-time exploration reward on the map's Explore tab;
  a lost copy can be recovered at the same spot.
- **Rematch deck** — a rival's alternate card pool, dealt in "Rare Rematch"
  matches after their first defeat; the source of the rarest cards.
- **tidal:// origin** — the desktop app's stable local origin
  (`tidal://game`). It is what makes desktop saves persistent; treat it as
  permanent API.
- **Exposure** (AI term) — how many weak card sides a placement leaves
  facing empty cells; defenders minimize it.

---

*Happy sailing. Keep it sunny, keep the logic pure, and let the tests guard
the rules.*
