# Platform 01 audio assets

Reviewed against `audio.js` and `build.mjs` on 23 October 2026. [Current game reference](../../docs/current-state.md).

## Shipped audio

| File | Runtime use |
| --- | --- |
| `dragon-studio-beast-growling-463211.mp3` | Creature breathing/growling |
| `fuzzy-jumpscare-80560.mp3` | Jumpscare effect |
| `station-alarm.mp3` | Alarm set off by the three noise makers: 960/760 Hz two-tone siren, 8 seconds plus echo |

`station-alarm.mp3` was added on 28 December 2026. It is synthesised by `tools/make-alarm.py`; no recording is used.

All three files are stored in this folder. Source play loads them from `assets/audio/`; the build embeds their bytes in both standalone HTML copies. [Recorded source/license information](game-sound-sources.md) identifies the two supplied effects.

Station hum, ventilation, rain, drips, footsteps, radio static, and generator sounds are synthesized by the audio module. Master, ambience, and effects gains are saved through the Sounds tab. There are no voiceovers.

## Archived supervisor recording

`supervisor-tape.wav`, `supervisor-tape.mp3`, and `supervisor-tape.json` are retained development assets. They are not imported by the game or bundled. N8 is a repeatable written transcript, revised after this recording was generated. `recorder-asset.js` is retained but absent from runtime imports and the build's module list.

The recording used eSpeak NG 1.52.0's `en+m2` formant voice, with pitch/pace changes and procedural breaths, tremor, hiss, and final static generated with NumPy. No human speaker sample was used. This is a record of the earlier asset process, not current audible behavior.

Tool provenance: [eSpeak NG project](https://github.com/espeak-ng/espeak-ng), [eSpeak license information](https://espeak.sourceforge.net/license.html). These links record the tool used; this pass did not re-audit licensing.

## Historical reproduction tools

`qa/generate-supervisor-voice.py` uses the extracted eSpeak DLL/data under ignored `qa/tools/espeak/eSpeak NG` and requires the relevant Python dependencies. The original process encoded the WAV to a 64 kbps mono MP3.

`qa/package-supervisor-voice.mjs` overwrites `recorder-asset.js` from the archived MP3. Do not run it as part of a normal game build: it regenerates an unused historical asset and does not restore playback. These tools are not required to run or build the current game.

Current automated checks and physical listening limits are in [verification status](../../qa/current-status.md).
