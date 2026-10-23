# Current verification status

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
