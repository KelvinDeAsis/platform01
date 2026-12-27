# Platform 01 verification workflow

Reviewed 23 October 2026. Run checks from the repository root. [Current status](current-status.md) records results; [current implementation](../docs/current-state.md) defines expected behavior. Earlier round reports and the issue ledger retain historical observations.

## Standard checks

```powershell
npm run qa
node qa/deployment-check.mjs
```

`npm run qa` checks syntax, runs Node regression tests and independent reporter assertions, and rebuilds both standalone files. It writes `qa/checks.json` and `qa/checks.log`. “Independent reporter checks” names the retained assertion suite; it does not mean a separate human or agent reviewed the current run.

The deployment check verifies matching `Platform01.html` / `github-public/index.html`, bundle integrity, and publishing configuration.

## Browser checks

The retained browser scripts currently import Playwright from:

`C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`

They launch Chrome at:

`C:/Program Files/Google/Chrome/Application/chrome.exe`

These are machine-specific development paths, not game runtime dependencies. On another workstation, configure the script imports/browser executable for that installation before running them. `npm run qa` alone does not install or run this browser harness.

```powershell
$env:PLATFORM_QA_OUTPUT = 'qa/evidence/local-browser-review'
node qa/ui-browser.mjs
node qa/hiding-browser.mjs
node qa/platform-update-browser.mjs
Remove-Item Env:PLATFORM_QA_OUTPUT
node qa/mobile-immersive-browser.mjs
```

The interface check opens every screen at seven window sizes and fails on text under 11 px, contrast under 4.5:1, controls under 44 px, anything off the sides, overlapping readouts, or a main button that is not on screen. It writes about 90 screenshots; keep only `results.json` as evidence.

The platform check covers both standalone files, desktop/mobile progression, inventory/reload, retry, settings, and unmodified offline-file startup. Its scenario matrix injects a test accessor; distinguish those integration checks from its unmodified startup checks and from unaided human play.

The mobile check covers 390×780, 844×390, 667×320, and 320×568, joystick thresholds, simultaneous pointers, interruption cleanup, contextual Use, fullscreen paths, and Reset Screen. It overwrites its designated evidence file; archive valuable prior evidence before rerunning.

Complete or deliberately seed intro completion in automated fixtures before asserting gameplay. First-run normal play must traverse all five five-second pages; Skip is only available after completion.

## Visual and performance comparisons

Run `npm start` and open http://127.0.0.1:4178/qa/visual-check.html for isolated asset views and the automated route. Keep ordinary gameplay observations separate from configured test scenes. Browser key-hold wall time can differ from simulated time when frames are throttled.

`qa/cleanup-browser.mjs` tests tabs, repeated reload input, multi-touch reload while moving, paused input, and restart. It also benchmarks `HEAD:Platform01.html` against the local file and writes `qa/evidence/cleanup/`. HEAD is now the updated game: rerunning does **not** reproduce the original pre-cleanup baseline. Preserve the historical output and explicitly select/document the intended baseline before making a new before/after claim.

Compare matching scenes, camera, resolution, warmup, sample size, and runtime. Report render milliseconds separately from measured device FPS; include active resolution and adaptive behavior. Native Canvas and headless timings do not establish physical-device performance.

## Fix and retest loop

1. Record commit/build, viewport, browser, input, expected behavior, actual behavior, and evidence.
2. Reproduce and isolate the problem. Preserve the failing scenario.
3. Apply a focused fix, add a regression check when it protects meaningful behavior, and run relevant checks.
4. Rebuild both standalone copies and replay the scenario against the new build.
5. Record pass/failure and remaining limits. Reopen failures rather than treating a source edit as proof.

Review roles may be filled by the same operator. Record who actually reviewed each result; do not claim independent review unless it occurred. The multi-agent roles and usage limits in October 13 round reports describe those historical runs, not a mandatory current process.

## Acceptance boundaries

Check mouse and touch, short landscape scrolling, saved settings, pause/notes/restart isolation, and the complete cassette-dependent escape path when relevant. Actual touch comfort, Safari behavior, audio listening, long-session hardware FPS, and thermal performance require physical-device evidence. Use [deployment instructions](../DEPLOY.md) for hosted acceptance; local passing checks do not verify a live deployment.
