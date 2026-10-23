# Platform 01 audit — 16 October 2026

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

The current build passed the automated and native Canvas checks below. Two input/display defects were reproduced with failing tests and corrected. This is not a claim that every possible device or browser is verified.

## Corrections

- **Touch sprint:** a second finger could release another finger's sprint, and lost pointer capture could leave sprint held. Sprint now tracks its owning pointer, ends on capture loss/cancel/release, clears when leaving gameplay, and ignores presses on inactive screens.
- **Tall displays:** the renderer clamped aspect ratio to 1:2, stretching the image on narrower phone screens. It now preserves the viewport ratio and caps the internal portrait height near 640 pixels (integer rounding can produce 641), retaining the Low mode pixel reduction.

Changed production files: `main.js`, `renderer.js`. Added regressions in `tests/look-input.test.js` and `tests/camera-assets.test.js`. Rebuilt `Platform01.html`.

## Verification

| Check | Result |
| --- | --- |
| Syntax | 11 files passed |
| Regression suite | 96 passed |
| Independent reporter | 26 passed |
| Navigation | 42/42 routes passed |
| Simulated complete objective | Three fuses, generator, exit; won at 46.75 simulated seconds, 26.75 with creature active |
| Room/creature renderer | 734 complete frames with finite positive depth; 22 areas, 60/85/110 FOV, light/power/crouch combinations, ±80° pitch and oblique views |
| Viewport checks | 360×800, 320×900, 390×844 and 1920×1080; Automatic and Low |
| Intro | 30 native scene frames; five chapters, three pan positions, desktop and portrait |
| Document persistence/removal | 36 native render states; repeatable N1/N4/N8 preserved, N5/N6 absent |
| Nearby indicators | All six current notes checked; read-state removal, distance, facing and occlusion checks passed |
| Hand | Equip, idle, run, crouch, off, empty battery, re-equip, portrait and wide fixtures passed |
| Standalone | Embedded script parses; no external module imports; build succeeded |

The regression suite includes yaw crossings, pointer lock and drag fallback event handling, pitch limits, fuse collection and wall blocking, bench routes, door collision, monster perception/search/forgetting, sprint/chase speed, no voiceover calls, note persistence, intro gating, saved settings and render frame caps. These are programmatic checks, not physical input-device tests.

Visually inspected the current 22-area contact sheet, booth front and oblique views, intro concourse, note marker, hand animation contact sheet, and portrait scene with the hand. No additional obvious clipping or occlusion failures were found in those inspected images. Other generated frames were checked programmatically; they were not all individually inspected.

## Rendering measurements

Native Canvas CPU time on this computer, measured without concurrent test/render jobs. These measurements exclude browser presentation, CSS, audio and low-end device behavior. Full resolution was 640×400; Low was 384×240.

| Scene | Full median | Low median | Low p95 |
| --- | ---: | ---: | ---: |
| Objects/booth | 32.37 ms | 12.89 ms | 15.34 ms |
| Monster, level view | 17.57 ms | 7.44 ms | 11.30 ms |
| Monster, pitched view | 35.26 ms | 14.95 ms | 17.81 ms |
| Floor paper | 26.24 ms | 9.84 ms | 10.55 ms |

Low mode reduced median CPU rendering cost by approximately 57–63% in these samples by rendering fewer pixels. Full-resolution pitched/object scenes exceed a 60 FPS frame budget on this host; automatic scaling and Low mode remain necessary. This audit does not establish a universal minimum device specification.

## Evidence and limits

- `qa/checks.json` and `qa/checks.log`: final suite/build results.
- `qa/evidence/full-audit/results.json` and `gallery.png`: room matrix and viewport evidence.
- `qa/evidence/note-performance/results.json`: measured CPU render times and note checks.
- `qa/evidence/intro-lore/results.json`: native intro frames.
- `qa/evidence/document-revisions/results.json`: document render states.
- `qa/evidence/round16-hand-checks.json`: hand fixtures.
- `qa/evidence/curfew/standalone.json`: rebuilt artifact checksum.

Live browser play, actual touch/pointer-lock behavior, browser DOM/CSS layout, audio listening, and low-spec hardware were not verified. Browser access had been blocked earlier in this task; no alternate route was used to bypass that restriction.

Final standalone: 5,929,775 bytes. SHA-256: `3091b7aaa3a41e3ec4097a0387a39273e892f40359f4b31381658a850d52abda`.
