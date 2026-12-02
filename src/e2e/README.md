# Browser regression tests

The Chromium and WebKit regression suite runs against the production build served by Vite preview.
Each test gets an isolated browser context. Concurrent tabs share that context and
the same origin, so they use the real shared LocalStorage and Web Locks service.

Install dependencies with `npm ci`, then install Chromium and WebKit and run:

```sh
npm run test:e2e:setup
npm run build
npm run test:e2e
```

The setup script installs Chromium, WebKit and required OS dependencies (`--with-deps`). CI runs the suite
after the production build with two workers and no retries. Failure traces,
screenshots, and the HTML report are uploaded for seven days.

To keep browser downloads inside this repository on Windows, set
`$env:PLAYWRIGHT_BROWSERS_PATH='0'` in PowerShell before **both** installing both browsers
and running tests. CI also uses this setting. Generated reports and browser files
are ignored by Git.

## Current evidence scope

Settings scenarios cover theme locking/selection, backups and confirmed Russian
switching with persistence. Settings opens on Language; theme scenarios explicitly
select Appearance. Unit/component tests additionally cover German lookup,
preferences, confirmation/cancellation and theme status. This is not exhaustive
three-language browser coverage. Current run totals are recorded in RELIABILITY.md.

## What is checked

- Simultaneous startup exposes exactly one writable tab.
- Secondary task, timer, memory, and planning actions do not mutate stores or storage.
- Planner inputs remain guarded even when a synthetic input event is dispatched.
- Owner closure reloads all three latest keys before editing becomes available.
- Owner reload, navigation, and repeated tab creation preserve saved changes.
- Missing Web Locks support remains read-only.
- A populated former owner cannot mutate its stores or write when its stale timer
  passes its deadline. This uses explicit lifecycle events and a
  controlled clock, supplementing the real navigation tests.
- Task editing, ordering, completion, deletion, paused timer recovery, extensions,
  and forgetting remembered tasks still work.
- Production CSP rejects injected inline scripts without breaking task titles,
  floating menus or theme selection.
- Undo preserves task identity and order; reload commits deletion and drops Undo.
- Quota failure plus an unhandled rejection retains current state through a manual
  UI recovery and exports a recovery JSON without altering stored data.

A missing configured browser is a hard Playwright launch failure, never a skipped test. Run
the setup script before testing; the test command deliberately does not swallow
installation or launch errors.

Test-only initialization scripts observe native lock callbacks, LocalStorage
operations, and editable DOM controls. They fail on writes or editable controls
without ownership and three-key reads. Store-action checks inspect Vue's existing
mounted-app Pinia registry; no test hook is shipped in the application. A change to
Vue's internal registry may require updating that helper.

## Negative control

To verify that the concurrency assertions detect a broken protocol, deliberately
give each document a different lock name in the test instrumentation:

```powershell
$env:FOCUSFLOW_E2E_BREAK_LOCKS='1'
npm run test:e2e -- --grep simultaneous
Remove-Item Env:FOCUSFLOW_E2E_BREAK_LOCKS
```

This run **must fail**: both tabs become writable. It changes neither application
source nor the production build. Run the normal suite again after clearing the
variable. For POSIX shells, prefix the command with
`FOCUSFLOW_E2E_BREAK_LOCKS=1` instead.

## Secondary-tab snapshot limitation

A newly opened secondary tab displays a read-only waiting screen rather than the
saved task list. It loads the latest workspace only after acquiring the lock.
The browser suite captures this screen as `secondary-ux.png`.

The current restore path is not a pure snapshot decoder: it reconciles focus time,
seeds task memory, restores planner state, and installs persistence subscriptions.
Reusing it without ownership would require relaxing the guards this work verifies.
A safe viewer would require separating read-only decoding/presentation from owner
recovery across those stores. That exceeds a small Phase C integration fix, so this
suite preserves and documents the safe waiting behavior. No live synchronization
or read-only snapshot feature is claimed.

## Limits

Chromium and WebKit are configured. Navigation tests exercise real navigation and return,
but do not assert that a browser chose BFCache rather than reloading. Renderer
crashes, OS suspension, Firefox, real Safari background behavior, and exhaustive visual regression
coverage remain outside this smoke suite. Older application versions that do not
use the shared lock can still write; users must close or reload pre-fix tabs.
LocalStorage's three keys also remain separate writes rather than one transaction.

The separate pre-release results are recorded in [RELIABILITY.md](../../RELIABILITY.md#v140-release-verification).
They distinguish automated coverage from required real-device checks.
Music tests cover import/edit/preview/delete, reload persistence, ownership-gated
focus playback, stable editor headings and no sound-editor scrolling at
1440×900, 1280×720 and 390×600.
