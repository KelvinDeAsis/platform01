# Supervisor tape provenance

Status: archived development asset. N8 currently has no voiceover. This track
is not imported by the game or embedded in the standalone build. The current
written transcript has been revised since this recording was generated.

This track was generated for Platform 01 from its original supervisor dialogue.
No actor recording, celebrity imitation, cloned speaker, song, or downloaded
sound effect is used. The male voice is the `en+m2` formant voice of eSpeak NG
1.52.0, with varying pitch and pace. Tremor, breaths, tape hiss, and the ending
static are synthesized with NumPy using a fixed random seed.

eSpeak NG is a GPL speech synthesis tool. Only the rendered sound is embedded
in the game; the synthesizer is a development tool and is not bundled in Platform01.html.
The GPL output provision applies only when the output itself constitutes a
covered work; this dialogue and procedural sound are original game content.
This describes provenance, not a guarantee about copyright laws in every country.

Sources:
- https://github.com/espeak-ng/espeak-ng
- https://espeak.sourceforge.net/license.html

Reproduce with `qa/generate-supervisor-voice.py`, using the official extracted
eSpeak NG DLL and data in `qa/tools/espeak/eSpeak NG`. Encode its WAV to 64 kbps
mono MP3, then run `node qa/package-supervisor-voice.mjs` and `node build.mjs`.
`supervisor-tape.json` records duration, transcript, voice, and static timing.
