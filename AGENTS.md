# FocusFlow development rules

FocusFlow is a minimalist, desktop-first productivity application. Follow
[ROADMAP.md](ROADMAP.md) for incremental scope and [DESIGN.md](DESIGN.md) for visual requirements.

- Keep architecture simple and maintainable; introduce abstractions only when needed.
- Use Vue 3 Composition API with TypeScript and reusable single-file components.
- Separate business logic from presentation: keep task, timer, and estimation logic in
  focused stores, composables, or plain TypeScript modules as appropriate.
- Use Pinia for shared state; keep component-only UI state local.
- Use scoped SCSS where appropriate; share design tokens and foundational styles centrally.
- Use the existing Vite, Vitest, ESLint, Oxlint, and Prettier tooling. Avoid unnecessary
  dependencies; prefer existing tools and browser capabilities.
- Preserve existing functionality and keep the application usable after each milestone.
- Run relevant tests and build checks for implementation changes:
  `npm run test:unit -- --run` and `npm run build` (includes type checking).
  Use `npm run type-check` when a separate type check is useful.
- Follow the existing lint and formatting configuration. `npm run lint` applies fixes
  and creates an ESLint cache; `npm run format` rewrites files under `src/`.
  Review their changes and avoid unrelated edits. Documentation-only changes need
  content and link review rather than an application build.
- Do not create Git commits automatically.
- Do not modify files outside this repository.
- Do not integrate paid APIs without explicit permission. Keep manual workflows usable
  when optional services are unavailable.

## Current architecture

This is an implemented local-first application, not a Vue starter.
Read the roadmap status notes before treating old requirements as future scope.

- src/main.ts creates Vue/Pinia and starts workspace ownership. Root.vue,
  AppBoundary.vue and errorRecovery.ts provide recovery boundaries.
- App.vue coordinates onboarding, tasks, focus, workspace panels and lighting.
- Pinia stores own tasks, timer, focus history, task memory, planner, deletion undo,
  appearance, notifications and workspace access. The unused starter counter store has been removed.
- workspace.ts, workspaceOwnership.ts, persistence.ts and workspaceTransfer.ts
  handle ownership, hydration, validated storage and backups. Preserve write guards,
  corruption protection and timer reliability.
- planning.ts, estimation.ts and analytics.ts contain domain calculations.
  composables/useTimerPulse.ts refreshes visible UI. timerNotifications.ts and the
  background deadline scheduler reconcile absolute deadlines independently of visibility;
  only the hydrated Web Lock owner may notify. Preserve cancellation and deduplication.
- components/ contains Vue presentation; assets/ contains SCSS tokens and shared
  styles; visuals/ contains geometry and motion helpers, including theme timing.
- i18n.ts uses English source-string lookup and Russian translations; i18n.de.ts
  supplies German. Preserve English defaults, language storage keys and user text.
- Settings opens on Language. Classic/Horizon retain their existing stored theme IDs.
  Notifications use an independent Web Audio synthesizer and an owner-only timer
  observer; keep audio failures separate from timer state. audio/soundLibrary.ts
  stores processed custom WAV fragments in IndexedDB; audio/audioFragment.ts handles
  decoding, waveform data, bounded trimming, normalization and end fades. Previews and
  timer alerts share one player. Backups include audio preferences, not binary files.
  Music is implemented independently in stores/music.ts and audio/musicAudio.ts.
  audio/musicLibrary.ts stores track bytes in separate IndexedDB storage to avoid
  WebKit file-backed Blob serialization failures. App.vue supplies focus-view state;
  timer.isFocusing and workspace access gate automatic playback. Preserve overtime,
  cancel pending previews on dismissal, and never couple music to notification audio.
  FocusControlBar/MusicControls/MusicSettings provide the UI. Music preferences and
  imports remain separate from workspace JSON backups and reset.

Tooling uses ESM, Vite's Vue plugin, the @ alias, TypeScript, Pinia, scoped SCSS,
Vitest/jsdom/Vue Test Utils, Playwright Chromium and WebKit, flat ESLint, Oxlint and Prettier.
Prettier uses single quotes, no semicolons and a 100-character print width.
Keep tests directly inside src/**/**tests**/ to match tooling patterns.
Use `npm run test:e2e:setup` to install both browsers and OS dependencies.
Historical audit totals and screenshots do not verify a new change. v1.2.0 was
published on 2026-11-30. v1.3.0 exists in local release tags. v1.4.0 is in Feature Freeze/release preparation;
current verification and manual limitations are recorded in RELIABILITY.md.
Do not add features during the freeze. Audio editors use SettingsSurface and a shared
AudioWaveform; preserve focus trapping, ownership guards and preview cleanup.
