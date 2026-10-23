# Nearby notes and low-spec rendering

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Unread notes display a paper icon and READ cue within 2.1 world units. The recorder uses RECORD. Markers are projected using the same pitch and FOV as the scene, then checked against the finished depth buffer. The booth marker uses the physical glass notice's position. Persistent papers stay visible after reading, with their marker removed. Floor papers below the view display NOTE BELOW only when nearby and along an unobstructed floor route.

The renderer caches pickup lookups, removes per-scanline triangle edge allocations/divisions, and records visible creature depth for marker occlusion. Automatic quality considers sustained render time and browser frame cadence, scales resolution down to 40 percent with a minimum 160-pixel width, and can cap rendering at 30 FPS under continued heavy load. A recovery delay prevents rapid quality switching. Simulation, input, notes and HUD remain independent of the render cap.

Pause > Graphics > LOW / 30 FPS caps scene resolution at 60 percent and caps scene rendering at 30 FPS. It is saved alongside existing settings and can still scale lower under load. AUTOMATIC restores adaptive quality up to the original resolution.

`node qa/note-performance.mjs` compares the pre-change renderer saved in `artifacts/renderer-before-note-performance.js` against the new renderer on the same scenes, then measures Low mode. It prepares the actual creature atlas, checks scene-pixel agreement and all six record markers, verifies reading/occlusion, and saves native Canvas screenshots and timings in `qa/evidence/note-performance`.

These measurements are CPU render costs on this machine, not measured browser FPS or validation on low-spec physical hardware. Browser presentation and audio listening are not covered by native Canvas checks. Performance cannot be guaranteed for every browser and device.
