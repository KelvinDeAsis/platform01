# Document and recorder revisions

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

## Current follow up

N8 voiceover and its playback code have been removed from the game at the user's
request. The recorder remains in place and its transcript can be read repeatedly.
The message now uses personal, frightened speech while preserving the detainee,
held evacuation train, detection advice, and shared exit/containment circuit.
The old audio files remain archived locally but are not imported or bundled.
The following original implementation notes describe the previous voice version.

Follow-up verification: 87 regression tests, 24 reporter checks, syntax checks,
and the standalone build passed. Standalone size is 5376864 bytes; no external
module imports remain. The N8 event has neither audioText nor audioSource.

Implemented 15 October 2026.

- N1 station closure notice and N4 booth maintenance notice remain visible after reading and can be reread. Their existing text and positions are unchanged. N1's proximity indicator stops after the first read.
- N5 identity wallet and N6 surveillance photographs are removed, including their floor sheets and indicators. Their blueprint IDs are retired rather than reassigned.
- N8 retains its physical recorder and can be replayed on every visit. The written `[The reel ends in static.]` cue is removed; the original dialogue is preserved.
- N8 uses a bundled original formant-synthesized male track with tense pacing, pitch variation, tremor, procedural breaths, and tape hiss. No human speaker sample or cloned voice is used. It ends with 2.45 seconds of synthesized static. Generator and provenance are in `assets/audio/README.md`.
- The 28.118 second source is encoded as a 225740-byte MP3 and embedded in `recorder-asset.js` and `Platform01.html`. It requires no network or installed speech voice. It decodes once and creates a fresh source per replay. Closing the transcript, pausing, muting, setting volume to zero, losing focus, or disposing audio cancels playback and pending start requests.

## Verification

- Syntax: 11 modules passed.
- Regression suite: 90 passed, 0 failed, including persistence, removals, recorder revisits, decode caching, fresh playback sources, cancellation during decode, natural completion, mute, zero volume, exact dialogue, and embedded asset integrity.
- Independent reporter: 24 checks passed.
- Native Canvas: six scene views inspected, including front and oblique booth views; 36 complete-frame checks at 60, 85, and 110 FOV with flashlight on and off passed. Evidence is in `qa/evidence/document-revisions`.
- Navigation: 42 routes passed. Complete three-fuse escape with active creature AI: 46.75 simulated seconds.
- MP3: FFmpeg decoded the complete file without errors. Static begins at source time 25.488 seconds. Waveform peak remains below clipping.
- Standalone script parses without external module imports. Build is 5679417 bytes, SHA256 `35400059582d41ae889c783b2a72ba31503e7778fe2a814a414cdf9e54ca1cec`.
- Blueprint and artifact catalog refreshed with the same retained note IDs.

## Verification limits

Live browser playback and perceptual listening were not completed. Browser access had previously been denied in this session; no alternate route was used to bypass it. Voice character is synthesized through formants and procedural effects, not a claim of natural human acting. Native Canvas evidence does not establish browser FPS or audio output quality.
