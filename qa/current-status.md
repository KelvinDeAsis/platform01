# Current verification status

## Interface repair — 28 December 2026

Applies to branch `feat/ui-polish`. The section below records the station art, fixed locker camera and alarm.

| Check | Result |
| --- | --- |
| `npm run qa` | Passed: 11 syntax checks, 179 regression tests, 30 reporter checks, standalone build |
| `node qa/ui-browser.mjs` | Passed: 91 screens at 1440×810, 1024×640, 820×620, 844×390, 667×320, 390×780 and 320×568. The build before this change fails it. [Results](evidence/ui/results.json) |
| `node qa/deployment-check.mjs` | Passed: identical release copies, 6,892,478 bytes each |
| `node qa/hiding-browser.mjs` | Passed at 1280×720, 844×390 and 390×780. [Results](evidence/hiding/results.json) |
| `node qa/platform-update-browser.mjs` | Passed on both standalone files, desktop and mobile |
| HUD cost | One HUD update with layout: 0.22 → 0.27 ms, run several times a second, not every frame. Frame rate level within noise, headless Chrome on one PC |

Not verified: a real phone, Safari or Firefox, a screen reader, and human players. No independent audit was performed.


## Station art, fixed locker camera and alarm — 28 December 2026

Applies to branch `feat/hiding-and-lures`, after Kelvin's playtest. The section below records the first version of the lockers.

| Check | Result |
| --- | --- |
| `npm run qa` | Passed: 11 syntax checks, 174 regression tests, 30 reporter checks, standalone build |
| `node qa/deployment-check.mjs` | Passed: identical release copies, 6,894,142 bytes each |
| `node qa/hiding-browser.mjs` | Passed at 1280×720, 844×390 and 390×780. The view does not move for mouse, arrow key or swipe; the alarm recording loads and plays. [Results](evidence/hiding/results.json) |
| `node qa/platform-update-browser.mjs` | Passed on both standalone files, desktop and mobile |
| Frame cost against `97b1a25` | Five views at 711×400, power on, creature in view, headless Chrome on one PC. Tilted camera (most play): 33.0 → 24.5 ms. Exactly level camera: 16.3 → 17.1 ms, worst view +16% |
| Renderer start-up | 482 → 498 ms |

Not verified: the alarm by ear (only its level and spectrum were checked), a real phone, and difficulty with human players. No independent audit was performed.

## Hiding places and noise makers — 28 December 2026

Applies to branch `feat/hiding-and-lures`. Sections below this one record the October pass.

| Check | Result |
| --- | --- |
| `npm run qa` | Passed: 11 syntax checks, 170 regression tests, 30 reporter checks, standalone build |
| `node qa/deployment-check.mjs` | Passed: identical release copies, 6,480,606 bytes each |
| `node qa/hiding-browser.mjs` | Passed at 1280×720, 844×390 and 390×780: enter, look out, refusals, leave, set off a noise maker. No page errors. [Results](evidence/hiding/results.json) |
| `node qa/platform-update-browser.mjs` | Passed on both standalone files, desktop and mobile |
| Existing prompts | 26,274 sampled aim positions around existing objects, desktop and mobile aiming: no existing prompt changed |
| Frame cost, before and after | Within 0.1 ms in five views, headless Chrome on one PC |
| `node qa/mobile-immersive-browser.mjs` | **Fails, and fails identically on `6be0cf6`.** It has two out-of-date steps: it expects a run at 452.47 px without waiting a frame, and its own joystick movement walks the player away from the object before the 320×568 check. A temporary copy with those two steps corrected passes on both builds. The retained script is unchanged |

Not verified: a real phone, the sounds by ear, and difficulty with human players. Scripted players were caught less often (10 of 36 runs before, 2 of 36 after) but did not win clearly more often (4, then 5) because they stalled until the time limit. They hardly used the noise makers, so those are covered by tests and the browser check only. No independent audit was performed.

Updated 23 October 2026. Game source/build baseline: `d9df172` (rename and folder organization). This pass updates documentation and adds mobile UI concept images; it does not change gameplay or ship the proposed HUD.

## Checks rerun in this documentation pass

| Check | Result |
| --- | --- |
| `npm run qa` | Passed: 11 syntax checks, 152 regression tests, 30 reporter checks, standalone build |
| `node qa/deployment-check.mjs` | Passed: identical release copies, one publish file, embedded script parses, configuration matches |
| Standalone copies | `Platform01.html` and `github-public/index.html`, 6,377,311 bytes each |
| Documentation integrity | All 43 Markdown files indexed; 177 local links/anchors resolve; `git diff --check` passes |

The QA result is recorded in [checks.json](checks.json), generated `2026-10-23T14:31:57.849Z`. The reporter count refers to the retained assertion suite, not a new independent reviewer.

## Existing browser evidence

These artifacts were inspected during the documentation audit; browser scenarios were **not rerun** for this documentation-only change.

- [Renamed-build browser report](evidence/renamed-build/browser.json): both standalone files; desktop/mobile progression, early exit, install/lever separation, inventory/reload, evidence pickup, endings/retry, saved settings, and offline-file startup. The report explicitly identifies browser emulation and no physical-device testing.
- [Booth-fixes browser report](evidence/booth-fixes/browser.json): evidence for the booth overlap, floor/detail cleanup, and sign changes before the file rename.
- [Cleanup report](cleanup-update.md): repeat-key protection, simultaneous touch movement/reload, pause isolation, tab keyboard navigation, restart, and viewport screenshots at 1280×720, 390×780, and 667×320. Its recorded count of 151 applies to that earlier revision; the current suite is 152.
- [Platform update report](platform-update.md): original route/mobile integration evidence, including four mobile sizes and a complete route with active enemy AI. Battery pickup, lighting, Reduced Flicker, and the scripted shadow described in that snapshot were subsequently superseded by cleanup. Use [current implementation](../docs/current-state.md) for the final rules.

The integration matrix uses test accessors and scripted state setup. Its unmodified offline startup checks are identified separately. Neither is an unaided human playthrough or a physical-phone test.

## Performance evidence

[Cleanup timings](evidence/cleanup/timings.json) record fixed-scale headless Chromium render costs. They are retained as historical measurements, not rerun or relabeled as today's device FPS. Increasing each internal dimension by 15% costs roughly 32% more pixels; automatic quality must retain room to back down under load.

The regression suite checks adaptive ceilings/headroom/load response. Actual phone FPS, frame pacing, thermals, native Safari input/fullscreen behavior, touch comfort, and human audio listening remain unverified.

## Documentation audit

The active README, implementation reference, deployment instructions, QA workflow, and asset guides have been reconciled with the source. Older QA reports retain their original evidence under explicit historical notices. The storyboard and generated design images are labeled as concepts where unimplemented. [Documentation index](../docs/README.md) lists every Markdown document and its role.

The proposed mobile HUD needs implementation and browser/device acceptance before it can be reported as delivered. No new commit, push, or live deployment is claimed by this pass. See [deployment instructions](../DEPLOY.md) for hosted verification and [workflow](WORKFLOW.md) for reproducible checks.
