# Mouse-look spike fix - 21 October 2026

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

## Reproduction and change

A locked mouse event with unchanged client coordinates and a 500-pixel relative
delta previously rotated yaw by 74.4845 degrees at sensitivity 1. The player did
not change position. This synthetic reproduction demonstrates an input failure
path; it does not establish what a particular physical mouse reports.

Pointer-lock acquisition now uses its first event as a baseline. Subsequent
events are checked against their elapsed event time, with the existing viewport
ceiling retained. A 500-pixel spike after 0.5 ms is rejected; the next ordinary
packet responds immediately. An 800-pixel movement accumulated over 16 ms keeps
its full turn. Capture and control transitions reset the timing baseline.
Drag and touch retain their coordinate-based behavior.

## Verification

- New acquisition, spike, and timestamp cases failed before the change and pass
  afterward. Sensitivity 0.6, 1, and 2 and both turn directions are covered.
- All 123 regression tests and 30 reporter checks passed, including continuous
  yaw, pitch limits, 125-2000 Hz input, pause/resume, drag, and touch controls.
- Syntax, standalone build, deployment packaging, and whitespace checks passed.
  Both standalone outputs contain the same rebuilt game.
- After restarting the stalled local server outside the sandbox, the updated
  standalone returned HTTP 200 and its title screen loaded in the browser.
  This verifies startup, not physical mouse behavior.
- The timed limit is a heuristic. Extremely high-DPI rapid movement may need
  calibration against real hardware traces. Physical mouse testing remains open.
