# Release visuals

## Current v1.4.0 candidate

The README screenshots were captured on 2026-12-02 from the current local production
build in Chromium, 1440×900, English, with synthetic tasks and built-in music.
They are unmodified browser screenshots; animations were allowed to settle.

- `v1.4-tasks.png` — current task workspace.
- `v1.4-focus.png` — running focus session and unified dock.
- `v1.4-settings.png` — current Classic/Horizon selector.
- `v1.4-player.png` — expanded music player during a focus session.
- `v1.4-music.png` and `v1.4-notifications.png` — current audio settings.
- `v1.4-welcome.png` and `v1.4-language.png` — current onboarding and language selector.

Reproduce with `npm run build`, start `npm run preview -- --host 127.0.0.1 --port 4173`,
then run `node docs/release/capture-current.mjs` from the repository root.
The script uses a fresh browser profile and real UI interactions; it does not alter
an existing user's workspace or inject application state.

`v1.4-audio-editor.png` remains a separate real capture from the release E2E run,
using a generated one-second PCM test tone and a focused waveform handle.

## Historical v1.1.0 media

The following older assets do not represent the current v1.4.0 interface.

Captured from the local production build on 2026-11-20 using Chromium, 1440×900,
English, Classic lighting, and synthetic task data. Base commit c2d472b plus the
existing uncommitted onboarding/theme-lock changes. These are real rendered UI
captures, without compositing or invented controls.

- `tasks.png` — former README hero, first task and focus guidance.
- `welcome.png` — first onboarding step.
- `focus.png` — focus timer, before starting.
- `settings.png` — unlocked theme selection.
- `onboarding.webm` — onboarding, lighting transitions, focus view, and settings.

The recording is linked because GitHub README playback support varies by viewer.
A GIF conversion was not produced because no system ffmpeg was available.
The source recording is approximately 1.3 MB.

The historical docs/release/capture.mjs script is absent from this checkout and
current public master. Earlier instructions to run it are not actionable.
The previously proposed social-preview.png is also absent; no upload or new
asset decision is implied by this documentation update.
