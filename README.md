# FocusFlow

### A little more focus. One task at a time.

A calm, browser-based workspace for planning your day, focusing on one task, and
understanding where your time goes. Built with Vue 3 and TypeScript, with
glass surfaces and animated lighting that follows your workflow.

**[Try the live demo →](https://focusflow-three-silk.vercel.app/)** ·
[Release changes](CHANGELOG.md)

[![CI](https://github.com/mar4enkoP/focusflow/actions/workflows/ci.yml/badge.svg)](https://github.com/mar4enkoP/focusflow/actions/workflows/ci.yml)

![FocusFlow v1.4.0 task workspace](docs/media/v1.4-tasks.png)

## From a thought to focused work

Start with a task title. Add an estimate, category, and priority, then open the
focus timer when you are ready. Your workspace stays in your browser, with no
account or backend required.

| Focus on one thing                                | Make the space yours                                    |
| ------------------------------------------------- | ------------------------------------------------------- |
| ![Current focus timer](docs/media/v1.4-focus.png) | ![Current theme settings](docs/media/v1.4-settings.png) |

Screenshots show the current local v1.4.0 release candidate with sample tasks.
The hosted demo may follow a different commit. [Capture details](docs/media/README.md).

## What you can do

- **Organize tasks** — create, edit, complete, reorder with drag or keyboard, and
  undo the latest deletion within ten seconds.
- **Work with a timer** — start, pause, resume, reset, add time, and explicitly
  complete tasks. Overtime can continue recording after the countdown reaches zero.
- **Reuse familiar work** — inline title completion with Tab, remembered task
  details, and editable duration suggestions from reliable completed sessions.
- **Plan a session** — select tasks, set a time budget and breaks, review a proposal,
  accept it, and recalculate the remaining schedule.
- **Review your activity** — recorded focus time, daily activity, categories,
  completions, and planned-versus-actual accuracy.
- **Personalize your space** — Classic and Horizon lighting; English, German (de-DE), and Russian.
  Settings opens on Language; a Settings-local confirmation preview applies the
  language without reloading tasks or timers.
  Theme selection unlocks after the first task is created.
- **Manage local data** — export recovery JSON, validate and import a backup, or
  reset the workspace with confirmation. Imported running timers resume paused.

- **Hear countdown notifications** — Silent, Chime or Alarm, with four original short
  sounds and four melodies, volume control and previews. Stop an alert beside the
  focus progress bar without interrupting overtime.
- **Use your own audio** — import browser-decodable files up to 10 MB, choose a
  fragment on a waveform (up to 5 seconds for Sound or 30 seconds for Melody),
  preview it, and optionally normalize its volume. Saved fragments include an end
  fade and stay locally in IndexedDB.

- **Set the atmosphere** — two original synthesized music loops and rain/ocean textures,
  with independent volume, 15-second previews and your own imported tracks. Music
  follows active Focus Mode (including overtime), pauses with the focus session,
  and stops when leaving Focus Mode. Expand the unified glass focus dock to switch
  tracks, play/pause, shuffle, repeat and adjust volume; collapsing it keeps music playing.

v1.4.0 — Music & Atmosphere is in Feature Freeze and release preparation; publication is not claimed.
Music and Atmosphere have separate libraries; Atmosphere offers built-in sounds only.
Music import uses a two-step editor for title, artist, cover and waveform trimming.
ID3v2.3/2.4 metadata is supported; other containers fall back to the filename.
Sound/music editors and destructive confirmations replace the Settings interior.
Imported music is stored separately from notification sounds (up to 20 files,
30 MB per source, browser-decodable formats and a 128 MiB post-decode buffer guard).
Music preferences and binary files are not included in workspace JSON backups or
cleared by workspace reset; delete tracks in Music or clear site data.

## Music & Atmosphere

![Current expanded FocusFlow music player](docs/media/v1.4-player.png)

| Music library                                | Notification sounds                                         |
| -------------------------------------------- | ----------------------------------------------------------- |
| ![Music settings](docs/media/v1.4-music.png) | ![Notification settings](docs/media/v1.4-notifications.png) |

Actual Chromium captures of the local v1.4.0 build, 1440×900. No composited or invented interface elements.

## Built with

**Vue 3 · TypeScript · Pinia · Vite · SCSS**

Vitest and Vue Test Utils cover domain and component behavior. Playwright covers
Chromium and WebKit workflows. ESLint, Oxlint, Prettier, and TypeScript run in GitHub Actions.

## Run locally

Use Node.js `^22.18.0 || >=24.12.0` and npm. CI uses Node.js 24.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Workspace editing requires Web Locks support and
HTTPS or localhost.

```sh
npm run build
npm run preview
```

The build type-checks the application and writes static assets to `dist/`.

### Verify

```sh
npm run test:unit -- --run
npx eslint .
npx oxlint .
npx prettier --check .
npm run build
npm run test:e2e:setup
npm run test:e2e
```

The setup script installs Chromium, WebKit and required OS dependencies. The E2E suite starts
a production preview on port 4173. [Browser test guide](src/e2e/README.md).

## Architecture and reliability

| Area                                                                     | Responsibility                                                           |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `src/components/`                                                        | Task flows, timer, settings, planner, analytics, and lighting            |
| `src/stores/`                                                            | Shared task, timer, history, planner, and ownership state                |
| `src/planning.ts`, `estimation.ts`, `analytics.ts`                       | Scheduling and derived metrics                                           |
| `src/workspace.ts`, `workspaceOwnership.ts`                              | Exclusive Web Lock and page lifecycle                                    |
| `src/persistence.ts`, `workspaceTransfer.ts`                             | Validated storage, backup import, and reset                              |
| `src/audio/`, `src/stores/notifications.ts`, `src/timerNotifications.ts` | Local sounds, preferences, imports and owner-only deadline notifications |
| `src/visuals/`, `src/assets/`, `src/i18n.ts`                             | Motion helpers, styles, and translations                                 |

One cooperating tab owns workspace writes. Waiting tabs are read-only and hydrate
the latest saved data before becoming editable. Storage validation protects
recognized damaged data from overwrite. Detectable backward clock changes pause
affected countdowns, and unreliable history is excluded from duration learning.

The interface includes keyboard controls, focus restoration, and reduced-motion
handling. These affordances have automated coverage, with no claim of a formal
accessibility audit. [Reliability details](RELIABILITY.md).

## Scope and limitations

- Data is local to this browser profile and origin. There is no cloud sync.
  Clearing site data removes it, so export a backup before moving devices.
- Storage keys are separate writes, without database transactions. Storage denial,
  quota limits, and damaged backups can prevent saving or import.
- The planner uses wall-clock time. Moving the clock backward can increase its
  remaining budget. Review and recalculate after correcting system time.
- Exact elapsed work cannot always be reconstructed across clock changes.
- Automated browser coverage targets Chromium and Playwright WebKit. Real Safari,
  macOS Spaces/fullscreen video, accessibility and broader visual reviews remain manual.
- Audio requires browser permission/user interaction. A Dedicated Worker schedules
  absolute deadlines, but OS/process suspension can delay notifications until execution
  resumes. There are no silent keep-alives or guaranteed background alarms.
- Audio decoding depends on browser codecs. The importer checks a 128 MiB decoded
  buffer limit after decoding; very large decoded sources may exhaust memory earlier.
  Up to 20 custom files are stored locally. JSON backups include preferences, not
  audio binaries; workspace reset preserves the separate audio library.
- Close or reload older tabs when upgrading so every tab uses the ownership protocol.

v1.2.0 — Localization & Settings was published on 2026-11-30.
The local release history includes the v1.3.0 tag. v1.4.0 is a release candidate,
not a published release. See the [English release notes](docs/release/v1.4.0.md),
[current verification](RELIABILITY.md#v140-release-verification) and
[Feature Freeze roadmap](ROADMAP.md).

## License and reuse

This repository is available for public viewing and portfolio review. No general
license to use, modify, redistribute, or commercially reuse the project is granted.
Separate permission from the copyright holder is required, subject to applicable
law and GitHub's platform terms. Third-party dependencies retain their own licenses.

The intended copyright holder is Pavlo Marchenko, with the spelling pending
confirmation against identity documents.

See the [publication review](docs/release/FINAL-REVIEW.md) for asset provenance,
dependency findings, and remaining release decisions.
