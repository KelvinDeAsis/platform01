# Platform 01 deployment readiness

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Its hashes and staging verdict refer to the October 17 artifacts, not today's build or live host. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Audit date: 2026-10-17 (Asia/Manila).

Latest input/frame-cap revision: 110 regression tests, 26 reporter checks, syntax and standalone checks pass. `Platform01.html` is now 6,337,672 bytes, SHA-256 `ecf358715e82e8f4f847a501f11924bd732ddc75f9cb70daeb6b0358eb8f479c`. Pointer-lock coordinate warps are rebased without camera motion; locked clicks no longer capture a drag. Active rendering is capped at 60 FPS including dirty redraws. Synthetic checks cover 60/120/144/240 Hz displays and preserve 125–2000 Hz input. Real mouse/browser acceptance remains unverified. The extended soak and reproducibility results below apply to the preceding artifact hash; they were not repeated for this targeted input change.

Verdict: suitable for staging; public release is not fully verified. No failures were found by the automated checks below. This is not a claim that every possible bug has been eliminated.

## Verified on the current build

- `npm run qa`: 11 syntax checks, 108 regression tests, 26 reporter checks, and standalone build passed.
- `node qa/curfew-standalone.mjs`: bundled script parses, no external module imports, current intro implementation present.
- `node qa/full-audit.mjs`: 734 complete opaque frames with valid depth across 22 locations, FOV 60/85/110, pitch limits, lighting/power/crouch combinations, oblique views, and four desktop/portrait viewport sizes in Auto and Low modes. Reviewed the generated overview gallery. Native Canvas evidence, not browser screenshots.
- `node qa/export-interior-blueprint.mjs`: 42/42 routes accessible; automated escape completed with three fuses and power restored in 46.75 simulated seconds, including 26.75 seconds with the enemy active.
- `node qa/creature-audio.mjs`: both supplied MP3s decode through FFmpeg and exactly match their embedded bytes. Breath loop is 4.644 seconds; jumpscare is 7.632 seconds. This does not verify perceived volume or browser playback.
- Regression coverage includes intro gating, pause/resume, note behavior, collisions, creature perception, graphics settings, and synthetic 125–2000 Hz input at simulated 30/60/144 FPS. Physical 2000 Hz hardware is untested.

Release file: `Platform01.html`, 6,336,864 bytes.
SHA-256: `c8fc6ac30eec25bb8a2e8af96f3276691675fdceec24e0cbea56ab674b8cd28a`.

## Remaining release gates

1. Run the final file on the intended HTTPS staging host. Browser access was previously blocked by the browser tool's localhost security policy; this audit did not bypass that restriction. Verify cold load, console/network errors, intro skip/pause, pointer capture and recapture, drag fallback, settings persistence, audio unlock, notes, death/restart, and a complete escape.
2. Check current Chrome/Edge, Firefox and Safari as applicable, a real touch device, a low-spec device, and actual high-polling mouse hardware. Confirm long-session frame pacing, memory and audio quality. Native render checks do not establish browser FPS or universal low-spec compatibility.
3. Official source pages and published license evidence for both MP3s are now recorded in `assets/audio/game-sound-sources.md`. Track IDs and filenames match; original download history and remote byte identity were not independently established. Supplied reference-image ownership remains unverified. The bundled Caveat font includes its OFL notice.

## Static deployment configuration

Deploy only the generated standalone game as the host's `index.html`, or serve `Platform01.html` at an explicit game URL. The source `index.html` imports local modules and is not the standalone bundle. Do not upload the entire workspace: it includes development tools, archived assets and QA evidence.

Use a static HTTPS host with HTML served as `text/html`. Enable gzip/Brotli compression. An embedded game needs a frame policy that permits scripts and pointer lock. A restrictive CSP must account for the current inline module/styles and embedded data images, audio and font; it has not been validated against a production policy. `server.mjs` is a localhost development server, not a configured production service.

Keep the previous known-good standalone file for rollback. Roll back if cold start fails, controls cannot resume, required assets fail, or the fuse-to-exit sequence cannot complete. Verify the hosted file matches the audited hash before release. No deployment was performed by this audit.

## Extended verification — 2026-10-17

- Rebuilding produces byte-identical `Platform01.html`; all 55 HTML IDs are unique and every literal main-module element reference resolves. No external HTML resource links remain. Main/audio source contains no speech-synthesis API calls. Evidence: `qa/evidence/release/integrity.json`.
- The embedded flashlight PNG decodes with Pillow at 1254 x 1254 RGBA and its pixels exactly match the source image. Native Canvas initially misclassified its provenance metadata as SVG; the soak harness strips metadata from its test copy only. The shipped PNG is unchanged. This does not prove browser image decoding.
- Browser inventory exposed only an empty in-app browser and MCP Apps, with no existing game tab or second browser/device available. The prior localhost security restriction was not bypassed. No staging URL was supplied; hosted headers, CSP, iframe permissions and production startup remain untested.
- Official Pixabay track pages now confirm both named sound effects carry the Pixabay Content License. See the linked asset record for creators, URLs, terms and matching limits.

### Sustained test results

`node --expose-gc qa/release-soak.mjs` passed 108,000 simulation updates (3,600 simulated seconds) with 22 natural death/restart cycles, finite state, valid player collision positions and bounded battery. It also completed 1,800 mixed FOV/pitch/light/power render frames; sampled frames remained opaque with valid depth. This is accelerated synthetic time, not an hour of browser play.

Post-GC JavaScript heap samples ranged about 18.3–18.5 MiB. Process RSS ranged about 491–512 MiB and includes native Canvas, decoded assets, test setup and allocator retention. No claim of leak-free browser or GPU memory is made. Full measurements: `qa/evidence/release/soak.json`. Mixed Auto/Low timings use different view angles and cannot be compared as a speedup measurement.

The separate `qa/note-performance.mjs` audit passed six nearby-note marker checks, post-reading marker removal and obstacle occlusion. Recorded current full-resolution scene medians were 17.87–35.93 ms; Low medians were 7.15–14.36 ms. These native CPU measurements are not browser FPS and are host-load-sensitive (the synthetic simulation also ran during part of this benchmark). They do not support a universal 60 FPS or low-spec guarantee.

No gameplay source was changed during this extended audit. Added reusable soak tooling, source/license documentation and evidence. The release artifact hash remains unchanged. Public release remains conditional on hosted/browser/device acceptance and reference-asset provenance.
