# Historical release visuals

These assets show a v1.1.0 candidate, not the current v1.3.0 interface.
New screenshots of localization and redesigned Settings remain to be captured.

Captured from the local production build on 2026-11-20 using Chromium, 1440×900,
English, Classic lighting, and synthetic task data. Base commit c2d472b plus the
existing uncommitted onboarding/theme-lock changes. These are real rendered UI
captures, without compositing or invented controls.

- `tasks.png` — README hero, first task and focus guidance.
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
