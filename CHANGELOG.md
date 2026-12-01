# Changelog

## v1.4.0 — Music & Atmosphere (local implementation)

- Independent background music player with original synthesized Stillwater and
  Soft Orbit loops and Rainfall ambience. No third-party recordings or services.
- Music Settings with track selection, bounded previews, volume, enable/disable,
  and local import/removal of browser-decodable tracks (30 MB each, up to 20).
- Persisted music preferences and a separate IndexedDB library; byte-based storage
  avoids WebKit file-backed Blob serialization failures.
- Unified glass focus bar with notification and music controls; expandable inline
  player with previous/next, play/pause, volume and disable controls. Collapsing the
  player does not stop music; reduced-motion and narrow-screen layouts are supported.
- Owner-only playback follows active focus sessions, including overtime. Pause,
  task completion/switching and leaving Focus Mode stop the source. Notification
  playback and the background deadline scheduler remain independent.
- EN/DE/RU localization, lifecycle regression tests and Chromium/WebKit workflows
  covering preferences, imported audio persistence/removal and mobile controls.

Music imports/preferences are separate from workspace JSON backup/reset. Browser
codec, autoplay, memory and storage limitations apply; real-device listening and
Safari background behavior still need manual verification. Publication and a
package-version bump are not included in this implementation.

## v1.3.0 — Notification Sounds (release preparation)

Implemented locally; not yet published. Final verification of the release revision
is pending. [English release draft](docs/release/v1.3.0.md).

### Added

- Silent, Chime and Alarm modes, four original synthesized short sounds and four
  melodies, persisted selections/volume, previews and a focus-mode mute/stop control.
- Browser-decodable audio imports up to 10 MB, a waveform fragment editor with
  draggable boundaries and numeric timing, preview/stop, optional peak normalization
  and a short end fade. Sound fragments are limited to 5 seconds; melodies to 30.
- Local IndexedDB storage for up to 20 processed audio files; no uploads or services.
- English, German and Russian notification controls; inline animated import editor
  and coordinated appearance of the focus progress bar and audio control.
- Chromium and WebKit browser setup and CI coverage.

### Fixed

- Deadline scheduling independent of visible UI polling, using a Dedicated Worker
  and one-shot fallback while preserving absolute deadlines and Web Lock ownership.
- Notification eligibility after timer reset/restart and duplicate prevention across
  recovery, ownership transfer and visibility restoration; overtime remains independent.
- Remembered-task menu focus handling in WebKit when deleting its last entry.
- WebKit E2E lock instrumentation now observes the API prototype rather than a
  temporary navigator.locks wrapper; ownership/hydration assertions remain intact.

### Known limitations

- Autoplay restrictions and suspended browsers/operating systems can prevent or delay
  sound. Playwright WebKit does not establish real Safari background timing guarantees.
- Supported import formats depend on browser decoding. The 128 MiB decoded-buffer
  guard runs after decoding; source duration has no separate cap.
- JSON backups include sound preferences but not custom audio binaries. Workspace
  reset preserves the separate audio library; clearing site data removes it.
- Background music and external audio integrations are not included.

### Verification evidence

Separate user-confirmed runs: 279/279 unit/integration tests, 25/25 Chromium E2E,
25/25 WebKit E2E, 6/6 repeated WebKit stability checks, TypeScript, ESLint, Oxlint,
Prettier and production build. These are not a combined final release-revision run.

## v1.2.0 — Localization & Settings — 2026-11-30

Officially published on 2026-11-30.

- German localization, persisted language preference, document language and backup support.
- Settings-local language confirmation with cancellation, Escape, focus restoration
  and reduced-motion handling; no application reload.
- Language-first Settings, ordered English, Deutsch, Русский.
- Redesigned Classic/Horizon previews, whole-card selection, applying/applied
  status and coordinated scene/card light transitions.
- Compact glass language and data-recovery controls and readable sidebar wrapping.
- Localization, confirmation and theme-state regression tests.

Notification sounds and music were not included in v1.2.0; they were scheduled for
v1.3.0 and v1.4.0 respectively.

## v1.1.0 — published

Officially published. The historical inventory below is retained; candidate and
preparation references describe work leading to that release.

### Added

- Progressive first-task onboarding, inline title completion with Tab, and a
  remembered-task picker inside the title field.
- Classic and Ember lighting with animated transitions between workspace modes.
- Settings sections for appearance, language, and data recovery, plus clearly
  marked Music and Notifications placeholders.
- English/Russian interface switching with a saved language preference.
- Validated JSON backup import, export, and confirmed workspace reset.
- Animated deletion notification with Undo and a countdown indicator.

### Improved

- Welcome composition, masked heading animations, and coordinated task-list arrival.
- Task creation/editing presentation, glass controls, responsive task-list scrolling,
  and initial-load stability.
- Timer duration synchronization after task edits.
- Chromium regression coverage for the progressive task workflow, settings,
  localization, recovery, and multi-tab behavior.

### Included in the release candidate

- A first-task hint leading to Start Focus, styled consistently with onboarding.
- Saved empty workspaces return to the task list after reload.
- Theme selection remains locked during onboarding, with a blurred overlay,
  lock indicators, and localized guidance.

### Release preparation

- Versioned SVG favicon URL to refresh cached browser icons and exact FocusFlow tab title.
- Independently constructed two-wave mark and removal of the unverified design collage.
- Repository-local Git noreply identity for future commits.

- Revised English README with actual UI screenshots and an onboarding recording.
- Repository/history, dependency, asset, and license readiness review.
- Public-viewing/no-general-license decision documented; earlier MIT proposal withdrawn.

### Known limitations

- Music, notification sounds, and German localization are upcoming.
- Local-only persistence, separate storage writes, planner wall-clock rollback,
  and Chromium-only E2E coverage remain limitations.
- See the release readiness report for dependency warnings and publication blockers.

## v1.0.0 — published

Officially published initial release. The inventory and limitations below describe
v1.0.0, not the current application.

### Application

- Task creation, editing, completion, deletion, priorities, and drag/keyboard ordering.
- Per-task focus countdowns with pause/resume, reset, extensions, explicit completion,
  overtime recording, and local restoration.
- Remembered task details and title suggestions, with optional adaptive duration
  estimates from reliable completed sessions.
- Session planning with priorities, time budgets, configurable breaks, proposal
  acceptance, and recalculation; productivity analytics from recorded history.
- A desktop-first interface with responsive styles, keyboard affordances, and an
  animated focus arc responding to focus state and workspace mode (PR #9, commit `44ae535`).

### Data integrity and recovery

- Exclusive Web Locks ownership prevents cooperating tabs from writing concurrently.
  Waiting tabs remain read-only, and takeover hydrates the latest workspace before
  enabling edits (PR #5, merge commit `5fb50e8`).
- Backward clock recovery preserves valid tasks, pauses suspicious running timers,
  and retains structurally valid future-dated history. Focus accounting excludes
  overlapping portions and marks affected sessions unreliable (PR #7, commit `278d489`).
- Conflicting observations and session records activate corruption protection,
  preserving original raw storage. Identical duplicates can be safely deduplicated.
- Existing versioned storage formats remain supported; recovery does not bypass
  workspace ownership or storage-error handling.

### Development and verification infrastructure

- Vue 3, TypeScript, Pinia, Vite, and SCSS application structure.
- Vitest, Vue Test Utils, and jsdom regression coverage for domain and component
  behavior, including persistence, clock recovery, and ownership.
- Playwright Chromium smoke tests against production assets, including concurrent
  tabs and ownership transfer.
- GitHub Actions quality gates for TypeScript, unit tests, ESLint, Oxlint, Prettier,
  production builds, and browser tests (CI introduced in PR #3; browser tests in PR #5).

### Known limitations

- **P2: planner wall-clock rollback.** Moving system time backward can increase
  the planner's remaining session budget and affect recalculation. This does not
  undo the separate task-timer recovery fix. Review the plan after correcting time.
- Local-only storage has no cloud synchronization or built-in backup/export.
  Separate storage keys are not transactional; older tabs without Web Locks must
  be closed or reloaded during upgrades.
- Wall-clock recovery cannot determine exact elapsed work, and browser automation
  currently covers Chromium only.

See [README.md](README.md) for setup, verification commands, architecture, and
additional limitations. Future roadmap items are not included in this release.
