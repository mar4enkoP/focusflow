# Recovery, deletion and production security

## Error handling

`errorRecovery.ts` installs an app-local Vue handler, browser error listener and
unhandled-rejection listener. Errors are logged locally; no diagnostics or user
snapshots are transmitted. The first failure opens `AppBoundary`'s fallback and
suppresses cascading log floods on that screen. Recovery requires an explicit
click and is limited to two attempts per application lifetime. There is no retry
timer or automatic reload.

Recovery remounts the interface only. Pinia, persistence scopes and Web Lock
ownership stay alive, retaining unsaved workspace changes after storage failures.
Unsubmitted component form drafts can be lost; the fallback explains this.
Recovery does not replay failed actions or roll back a partially executed action.
The export button remains outside the workspace boundary and catches download
errors locally. App unmount/HMR removes global listeners and workspace resources.

## Undo

The latest deletion can be undone for ten seconds. Another deletion replaces that
recovery record. Deletion is saved immediately; Undo is intentionally not persisted.
Reload, ownership loss and hydration generation changes discard the record, so a
stale tab cannot reintroduce a task into another owner's workspace.

The recovery record holds the original task, ID, ordering anchor, paused countdown
and measured session. Deletion does not remove observations, memory or planner
references, so those need no reconstruction. Undo restores the deleted session
paused and does not overwrite subsequent work on another task. Synchronous
multi-store changes use `access.batch`; persistence writes the completed state at
the outer boundary rather than intermediate timer/history/task combinations.
This is synchronous batching, not rollback or a cross-key LocalStorage transaction.

## Emergency export

Export is available during normal operation and on the fallback screen, including
read-only or storage-denied states. It never writes, deletes or repairs LocalStorage.
The JSON envelope has `format: focusflow-recovery`, `version: 1`, an export timestamp,
warnings, `current` in-memory snapshots and `stored` exact raw strings by storage
key. Current task/timer/history uses schema v2; memory and plan use schema v1.
Legacy v1 and damaged raw strings are retained verbatim when readable.

The archive is explicitly `validated: false`; it is not an automatically importable
workspace or a guarantee of complete recovery. Every failed capture/read adds a
warning. Review the separate current and stored copies before manual restoration;
never overwrite an original damaged snapshot with a partial recovered copy.
An exported file contains private task names and history; keep it locally or share
it deliberately. Blob URLs are revoked after the browser has consumed the download.

## Settings backup import and reset

Settings can export the recovery envelope and import its validated current snapshot.
Import checks tasks, timer, focus history, remembered entries, planner data, theme,
and optional language, notification mode and sound preferences before requesting confirmation. Imported running timers become
paused. Damaged or incomplete current snapshots are rejected even when raw stored
strings are present. Raw historical strings are retained for manual recovery.

Reset and import require the active writable tab and explicit confirmation.
Replacement stops persistence, updates only FocusFlow keys, and reloads the page.
A write error attempts to restore previous values. LocalStorage offers no cross-key
transaction, so storage failures can also prevent rollback. Keep exported backups.

## CSP and deployment

Vite adds a CSP meta tag only to production builds, before resource declarations.
It denies resources by default and permits same-origin scripts, CSS, fonts, images
and connections. Inline scripts, event attributes, eval, inline style attributes,
objects, forms and base tags are prohibited. There are no unsafe-inline/unsafe-eval
exceptions. Vue SFC CSS is extracted by Vite; menu and visualization positioning
uses individual DOM style properties, permitted by CSP (see
[MDN style-src-attr](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/style-src-attr)).
Task titles remain escaped Vue text interpolation; CSP is additional protection.
Development keeps Vite's style injection and HMR without applying the production
meta policy. Browser regression tests run against the actual production build.

At deployment also send the following response headers. `frame-ancestors` cannot
be enforced through a meta tag, and hosting configuration is outside this repository:

```text
Content-Security-Policy: default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; img-src 'self'; font-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
```

Serve through HTTPS (localhost is supported for development). Web Locks remains
required for safe editing. No schema migration or lock protocol change is introduced.

## Localization and appearance

English, Russian and German preferences persist; German sets document language to
de-DE. Language confirmation updates content before revealing Settings, without
reloading tasks or timers. Cancellation preserves the preference. Theme status,
card glow and scene transitions share timing and respect reduced motion.
These changes do not introduce a storage schema or ownership protocol change.

## Notification sounds — v1.3.0

Silent is the default for existing and new workspaces. Four original short chimes
and four finite alarm melodies use local Web Audio synthesis, without network
resources. Custom fragments play for up to 5 seconds (Sound) or 30 seconds (Melody). The optional
`focusflow.notifications.v1` preference is included in backups and reset; older
backups without it remain valid and default to Silent after import.

Only a hydrated, writable owner can notify, including in a background tab. The observer
reacts once to an explicit, in-memory zero-crossing event emitted by timer
reconciliation, including internal calls inside other actions. The event is not
persisted and restore never emits it. Overtime and task completion remain
unchanged. Restoring an expired timer never sounds, including recovery from a stale
running snapshot. Playback failure and Silent mode also consume the expiry. Future
deadlines recovered before expiry can still notify normally.

A reset followed by Start creates a new countdown and a new expiry event. Add time
also permits another expiry; overtime alone does not. Notification eligibility no
longer depends on visibility, a five-second tick gap, or comparing wall and monotonic
clocks. Those filters could silently discard legitimate completions. The owner
schedules the countdown deadline while hidden instead of continuously polling
analytics. Visibility changes reconcile the deadline again.
A throttled or sleeping browser may deliver the event late, when JavaScript resumes;
it is sounded once if the countdown was still running locally. A page reload or
ownership recovery still does not replay an already expired snapshot. Backwards
clock changes retain the timer's existing pause/recovery behavior.

Audio is unlocked on user interaction, including the actual Focus Start click. If
a previously unlocked context is suspended at expiry, playback makes one bounded
resume attempt (at most one second). Stop, reset and ownership loss
cancel it; a late resume never plays the missed event. A blocked or unavailable context reports
a localized Settings notice, also visible in Focus, instead of failing silently;
enabling audio never replays an earlier event. Sound
stops on ownership loss, session change/end or audio-context suspension. Only
Settings previews stop on hiding; timer alerts are not muted by tab visibility.
Scheduled node stops bound playback independently of JavaScript timers; a wall-time
guard also bounds stale playback after a wake-up. Delayed stop callbacks are scoped
to their playback generation, so an old sound cannot stop a later one. Stop sound is available beside the progress bar in Focus, without changing
timer, task or analytics data. There is no floating playback banner. Settings uses
per-row play/pause controls for preview only; pause ends that preview. The shared
mute bell persists Silent mode and restores the last audible mode when unmuted. Background music uses a separate player; see the v1.4.0 section below.

## Historical verification — 2026-11-13

These results describe the historical revision only, not v1.3.0.
No verification commands were run during this documentation synchronization.

- 170 unit/integration tests passed in 17 files.
- 11 Chromium production E2E tests passed, runner exit code 0.
- Production build including vue-tsc, ESLint, Oxlint, Prettier and git diff --check passed.
- Chromium was downloaded into the repository's ignored node_modules cache. The
  sandbox run completed all scenarios but stalled stopping the preview process;
  running outside that sandbox completed normally in 29.7 seconds.
- CI retains npm ci, production build, browser installation with OS dependencies,
  two workers, zero retries, and failure diagnostics. Missing browsers fail launch.
- No new dependencies or Git commits were introduced. Firefox/WebKit, deployment
  headers and exhaustive visual/accessibility audits remain outside these checks.

## Local notification library

Notifications now offer four synthesized chimes and four finite synthesized alarm
melodies. `focusflow.sounds.v1` stores volume and separate selections for both modes;
older mode-only preferences remain valid. Preview and countdown notifications share
one player, so they cannot overlap. Pending previews are invalidated by Stop,
mode changes, hidden documents, timer expiry and ownership loss.

Browser-decodable imports are edited and saved as PCM WAV to the origin-local
`focusflow-audio` IndexedDB database. Files must be playable in the browser and no larger than 10 MB; source duration
is unrestricted. The editor retains the decoded source while selecting a fragment;
only the processed fragment is saved and cached for playback. The library allows 20 imports. Custom chimes
are faded out at five seconds, alarms at thirty seconds at the latest. Decoded
selected sounds are prepared ahead of expiry; unavailable files report an error
without queuing late playback or changing the timer. No media URLs, network access,
external licenses or CSP exceptions are needed.

JSON workspace backups include sound preferences, not binary audio files. Missing
custom selections fall back to built-in sounds after import on another device.
Custom files remain in IndexedDB until individually deleted in Notifications or
browser site data is cleared; the existing workspace reset clears preferences but
preserves this separate sound library. Browser storage eviction/private browsing
can make local files unavailable. Real-device audio and visual checks remain manual; see the separate verification
status below.

## Workspace background deadline scheduler

The timer store exposes its existing absolute `deadline`; previously background code
read a property the store did not expose. A workspace-owned Dedicated Worker now
schedules a single wake-up for that deadline, independently of mounted UI and
`document.hidden`. A main-thread one-shot fallback covers unavailable/failed workers.
Tokens arbitrate both delivery paths and invalidate cancelled/replaced deadlines.
Pause, reset, duration changes and ownership generations synchronously reschedule;
only the hydrated Web Lock owner reconciles expiry and requests audio. The UI pulse
only refreshes visible progress/overtime. CSP permits same-origin workers explicitly
(`worker-src 'self'`), without blob workers or inline-script exceptions.

Scheduled Web Audio was considered: scheduling notes far ahead on the audio clock
can improve timing, but would let them start without rechecking the wall deadline,
clock recovery or Web Lock ownership if JavaScript is frozen. This implementation
retains the owner checkpoint before playback and the existing bounded context-resume
handling. There are no silent loops or keep-alives. A worker reduces ordinary window
timer throttling; it cannot guarantee execution while macOS/browser suspends the
whole process, nor override Safari autoplay/audio suspension. In those cases expiry
reconciles once execution resumes. Headless WebKit is not a real Safari/Space or
fullscreen-video timing measurement; manual macOS validation is still required.

The import editor decodes the complete source to select arbitrary start/end times,
with a 10 MB source-file limit and 128 MiB decoded-memory guard. This guard runs
after decoding and cannot prevent transient decoder allocations or earlier memory exhaustion. Waveform handles
and numeric fields select up to five seconds for Sound or thirty for Melody.
Optional peak normalization targets 95% full scale with no clipping; the saved WAV
contains a short end fade. Editor previews use the existing single player and are
cancelled on selection changes, closing, ownership loss or timer notification.
Existing imported files and selected preset IDs remain compatible.

## v1.3.0 verification status

The user confirmed the following separate successful runs before release preparation:

- 279/279 unit and integration tests.
- 25/25 Chromium E2E and 25/25 Playwright WebKit E2E.
- 6/6 repeated checks of the two corrected WebKit scenarios.
- TypeScript, ESLint, Oxlint, Prettier and production build.

These totals do not certify the final release revision. No test/build/lint cycle was
run during this release-preparation edit; the user will perform final verification.
The WebKit fixes address remembered-menu focus loss and test instrumentation of the
Web Locks API prototype. Production ownership guards and hydration requirements are
unchanged. Automated WebKit results do not guarantee Safari background playback.

## Music & Atmosphere — v1.4.0 implementation

`stores/music.ts` gates playback on a hydrated Web Lock owner, the Focus view and
`timer.isFocusing`. This includes active overtime. Pausing/completing a session,
changing tasks, leaving Focus or losing ownership stops the current source; a new
active session can start the selected track. Manual music pause is independent of
the timer. Collapsing the player does not change playback. Notification alerts use
their existing independent player and scheduler, without ducking or muting music.

Two original 16-second synthesized musical loops and synthesized rain/ocean textures
require no licensed recordings or network access. Imported tracks play their saved full or trimmed range;
shuffle selects another track within the current category; repeat keeps the current
track looping. With repeat disabled, natural completion advances to the next track.
There is no streaming integration. Music Settings previews last at most
15 seconds and stop on dismissal or document hiding. Tokens invalidate pending
resume/decode work, preventing dismissed previews or old owners from starting sound.
Audio resumes on user interaction, with a bounded 1.5-second attempt; failures and
context suspension show a localized retry message without modifying timer state.
No silent keep-alives or autoplay-policy bypasses are used.

`focusflow.music.v1` persists enabled state, selection and volume. The separate
`focusflow-music` IndexedDB database stores up to 20 tracks, at most 30 MB each, as
bytes rather than file-backed Blob handles (which WebKit can reject during storage).
Browser decoding determines format support. Full-source decoding uses the existing
128 MiB post-decode guard; it cannot prevent transient allocations before validation.
Only the current track's decoded buffer is retained by the music engine. Pausing
music retains its offset; task/view lifecycle changes restart the selected track.

Music preferences and imports are not part of workspace recovery JSON or reset.
Delete imports in Music or clear site data. Storage denial, eviction and private
browsing can prevent persistence. Missing selected files fall back to Stillwater.
Preferences default to disabled, and ownership acquisition reloads stored settings.
The CSP and production dependencies are unchanged. Real Safari/macOS sleep behavior
and subjective listening quality still require manual verification; browser tests
exercise playback state, decoding, storage and controls, not audible output quality.

Implementation verification on 2026-12-02: 286/286 unit/integration tests,
54/54 production E2E tests (27 Chromium and 27 WebKit), production build with
TypeScript, ESLint/Oxlint on changed source/test files, and Prettier checks on
changed source/test files passed. The two new browser scenarios include a real
PCM audio import/preview, reload persistence, deletion, focus player controls and
390 px layout. Mobile screenshots were inspected. These are automated playback
and UI checks, not a claim of manual listening or real Safari background testing.

Music library refinements: Music and Atmosphere are separate categories (including
Rainfall and Ocean synthesis). Imported files retain their category. ID3v2.3/2.4
TIT2/TPE1/APIC metadata is read within a 2 MiB bound; unsupported/compressed tags
are ignored, with filename fallback. Other metadata containers are not parsed.
Users can edit the title/artist and upload a JPEG, PNG or WebP cover up to 2 MB
and 8 million pixels. Artwork is stored locally as bytes and rendered on canvas,
without changing CSP. Missing artist fields are omitted; missing artwork uses the player’s built-in visual fallback.
Preset artwork is an original vector illustration, credited to FocusFlow.

## v1.4.0 release verification

Release preparation on 2026-12-02; Feature Freeze. Package/lockfile version: 1.4.0.
No commit, tag, deployment or publication was performed. Earlier totals above are
historical and must not be combined with this run.

Confirmed in this preparation:

- TypeScript type-check and production build passed.
- Repository-wide ESLint, Oxlint and Prettier check passed.
- 293 unit/integration tests passed in 32 files.
- 54/54 production E2E tests passed: 27 Chromium and 27 WebKit, zero retries
  (2.3 minutes). These cover onboarding, themes, recovery/CSP, timer deadlines,
  music import/player and multi-tab ownership. They do not measure real audible output.
- Local links in the release-facing documentation resolve to existing files.
- The HTTPS demo returned HTTP 200; hosted revision parity was not established.
- The current audio-editor screenshot is a real production Chromium capture.

The stabilization fix gates automatic music on completed library hydration after
ownership transfer and resets missing shuffle/repeat preferences. A regression
test holds the library promise pending to verify no premature playback.
The unused starter counter store was removed after checking references.
No timer/persistence schema or Web Lock protocol changes were made.

### Dependency audit

The live npm audit initially reported one critical and 13 moderate affected package
entries. Compatible dev-tool updates installed cross-spawn 7.1.2, ESLint 10.16.0
and typescript-eslint 8.74.0. The final audit reports **0 critical/high and 5 moderate**
affected dev-package entries; production-only audit reports **0**.

Remaining entries are @vue/test-utils, js-beautify, editorconfig, glob and minimatch.
These are transitive test-tool findings, not five independent vulnerabilities.
The registry suggests an incompatible Vue Test Utils downgrade for part of the chain;
no forced downgrade or major override was applied. Remaining advisories:
[glob cancellation](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4),
[glob](https://github.com/advisories/GHSA-qxr8-q827-836c),
[minimatch amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249),
[minimatch escaping](https://github.com/advisories/GHSA-c859-jr93-m5j4).
Accept this documented dev-tool risk or resolve upstream before publication.

### Manual publication checklist

- Listen to all notification presets and both music/atmosphere categories in real
  Chrome and Safari; test volume, Stop, simultaneous music/alert and device changes.
- Test countdown expiry in another tab, fullscreen video, another macOS Space and
  after sleep. Process suspension may delay delivery; expired reloads must not replay.
- Import real MP3/WAV/OGG and supported metadata/artwork; trim, preview, save, reload,
  delete; verify storage-denial/eviction notices. Codec support differs by browser.
- Check EN/DE/RU, both themes, keyboard-only navigation, reduced motion, browser zoom
  and small viewports. Automated tests are not a formal accessibility audit.
- Export/import workspace data, transfer ownership between tabs and verify that
  music binaries/preferences remain separate from workspace JSON/reset.
- Confirm hosted build parity, production CSP/headers, favicon and social text after
  an explicitly approved deployment. No current social-preview image is shipped.
- Review remaining dev-tool advisories, then approve the release candidate.

The code candidate passes the recorded automated gates, but final publication
readiness requires the manual checks and dependency-risk decision above.
