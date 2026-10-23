# Shipped sound-effect sources

> Runtime paths reviewed 23 October 2026: both MP3s are in `assets/audio/` and embedded by `build.mjs`. Source and license findings below are the recorded 17 October research, not a fresh legal or remote-byte verification. See [audio inventory](README.md) for shipped versus archived audio and [current verification](../../qa/current-status.md) for testing limits.

Checked 2026-10-17. These are source-page records for the supplied filenames and track IDs, not a byte-for-byte comparison to a new remote download or a retained original download certificate.

| Embedded file | Source and credited creator | Page license |
| --- | --- | --- |
| dragon-studio-beast-growling-463211.mp3 | [Beast Growling — DRAGON-STUDIO](https://pixabay.com/sound-effects/beast-growling-463211/) | Pixabay Content License |
| fuzzy-jumpscare-80560.mp3 | [Fuzzy Jumpscare — Sapisvr (Freesound), distributed by freesound_community](https://pixabay.com/sound-effects/film-special-effects-fuzzy-jumpscare-80560/) | Pixabay Content License |

Both official track pages identify the Content License. The [license summary](https://pixabay.com/service/license-summary/) permits free use and adaptation, subject to its restrictions. The [full terms, section 5](https://pixabay.com/service/terms/) describe commercial and non-commercial use and prohibit distributing the media by itself. The game combines these clips with original interactive scenes and sound design; distribute the game rather than offering these source MP3s as separate downloads. Attribution is optional under the published terms; the creators are credited here for provenance.

Local SHA-256 fingerprints:

- Growl: `5174c382df04e35d9d190c55b19dcf919f2902463ed90aca404f82da81438839`
- Jumpscare: `6b0e86b43e61dc6c651c0908a26413c8ad420dadafbff182cdf0001f9e9dc21d`

`qa/creature-audio.mjs` confirms these local bytes exactly match the standalone game's embedded audio. Source-page matching establishes substantially better provenance than filenames alone; it does not establish the original download history or warrant third-party rights.
