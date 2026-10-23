# Creature audio — 16 October 2026

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Implemented in `audio.js`; `build.mjs` embeds the supplied MP3s into `Platform01.html`. Original files remain unchanged.

- `dragon-studio-beast-growling-463211.mp3`: decoded once, converted to mono for spatial playback, level adjusted with bounded gain, and crossfaded over a 60 ms overlap into a 4.644-second loop. Source stays attached to the creature's chest.
- `fuzzy-jumpscare-80560.mp3`: plays once at capture, replacing the procedural death sound when decoded. Full 7.632-second clip can continue over the ending screen. Restart stops its tail. A procedural fallback remains if decoding fails.
- Creature footsteps: heavier low impact plus tile noise, higher source gain than player footsteps, one impact per .635 m shuffle cycle. No impacts when idle or airborne, and no burst of missed footsteps after a slow update.
- Two HRTF positional sources use player yaw, pitch and crouching height. Distance attenuates sound; sounds fade at 17–20 m and stop beyond 20 m. Walls/solid obstacles reduce gain to 30% and low-pass at 650 Hz, with visibility sampled at most every .12 seconds.
- Creature sounds stop during intro, notes, pause, death, victory, mute, zero volume and the initial AI grace period. Restart clears existing effects. The existing volume control and limiter apply to the new sounds.

Verification: 102 regression tests, 26 reporter checks, syntax checks and standalone build passed. Six new audio tests cover one-time decode, loop construction, directional routing, movement-triggered footsteps, occlusion, inactive states, sample-load fallback, duplicate death events, restart and disposal. These use mocked Web Audio nodes.

`node qa/creature-audio.mjs` verified the embedded MP3s match the original files byte for byte and decoded both with FFmpeg. The loop peaks at 0.8000 and its boundary sample difference is 0.000352, with no nonfinite samples. Evidence: `qa/evidence/creature-audio/results.json`.

Standalone script parses with no external module imports. Final artifact is 6,341,678 bytes. SHA-256: `5131ed2add37547a85d4ff0cecda41b4ebb542ebe9d4839c83d1a59268e0cdb7`.

Live browser audio playback, headphone directionality and perceived loudness were not listened to or verified. No browser access workaround was used.
