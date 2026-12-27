# Platform 01 assets

Every picture, sound and font the game uses, and where it comes from. `node build.mjs` packs the shipped ones into `Platform01.html`; nothing is downloaded while playing.

| Folder | Shipped in the game | Made by |
| --- | --- | --- |
| [`textures/`](textures/) | Seven wall tiles, floor, ceiling, lamp fitting, track, locker door | `tools/bake-station-art.py` |
| [`ui/`](ui/) | `locker-view.webp`, the view out through a locker door | `tools/bake-station-art.py` |
| [`audio/`](audio/README.md) | Creature breathing, jumpscare, station alarm | Recorded effects; the alarm comes from `tools/make-alarm.py` |
| [`fonts/`](fonts/) | `Caveat.ttf` | [Licence](fonts/OFL.txt) |
| [`creature/`](creature/README.md) | The sprite atlas, embedded through `creature-asset.js` | See its README |
| [`cinematics/`](cinematics/prompts.md) | None. Archived concept images | Image prompts |

To change a surface, replace its file with one of the same size, then rebuild.

| File | Size in pixels | Covers in the station |
| --- | --- | --- |
| `wall-*.webp` | 256 × 512 | One wall panel, floor to ceiling |
| `floor.webp`, `ceiling.webp` | 512 × 512 | 2 × 2 cells |
| `ceiling-lamp.webp` | 256 × 256 | One cell; the tube sits at 43–55% across, 12–88% down |
| `track.webp` | 640 × 128 | The full track width, one cell long |
| `locker-door.webp` | 256 × 768 | One door; the number is lettered on by the game |
| `ui/locker-view.webp` | 1280 × 720, transparent gaps | The whole screen |

`bake-station-art.py` needs Python 3 with NumPy, SciPy and Pillow. It draws everything from code with fixed seeds, so no outside artwork is used.

Not shipped: `station-tile.png` (the earlier wall tile, from `tools/render-station-tile.py`), `flashlight-hand-reference.png` and `curfew-opening.jpg`.
