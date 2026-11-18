# Platform 01 creature assets

Documentation reviewed 23 October 2026. Asset design revision: 15 October 2026. The current game uses the hunched, longer-legged revision of the original bloated creature. [Current gameplay behavior](../../docs/current-state.md) is separate from the historical asset validation reports.

## Runtime atlas

Verified against [game-sprite-metadata.json](game-sprite-metadata.json):

| Property | Current value |
| --- | --- |
| Viewing directions | 12 |
| Poses per direction | 24: 16 walking, 8 idle/breathing |
| Total tiles | 288 |
| Tile size | 112 × 160 px |
| Atlas size | 2688 × 1920 px |
| Decoded pixel buffers | 20,643,840 bytes (19.69 MiB), excluding canvas overhead |
| Stride distance | 0.635 world units per cycle |
| Idle cycle | 3.2 seconds |

The renderer caches depth-tested directional sprites baked from the skinned GLB. It does not load Three.js or animate a GLB at runtime. `creature-asset.js` embeds the atlas, face art, and metadata; `build.mjs` includes them in both standalone files.

Walking follows actual distance travelled. Sharp turns slow the creature; pause freezes locomotion and breathing. Creature/contact shadows remain. The removed scripted walking shadow near the booth was a separate effect.

Metadata `worldHeight: 2.65` is the sprite placement extent, including transparent margins/base adjustment; it is not the same measurement as the roughly 2.3 m visible creature height reported in the asset audit.

## Source model and inspection

The design report records 17,784 triangles, nine mesh parts, seven materials, 23 skin joints, and Walk/Idle clips. Its topology, skinning, UV, and validator evidence is retained in `validation/`. Those model audits were not rerun in this documentation pass.

[inspect.html](inspect.html) and the vendored `viewer/` files are development inspection tools, not game runtime dependencies. The viewer library's own license is retained in `viewer/LICENSE`.

## Rebuild

From the project root:

```powershell
node tools/polish-creature.mjs
blender -b --python-exit-code 1 -P tools/bake-creature-occlusion.py
node tools/bake-game-creature.mjs
npm run build
```

The polish tool requires the preserved baseline `artifacts/creature/before-design-polish.glb`, which is ignored local data and may not exist in a fresh clone. Establish that baseline before using this regeneration pipeline. The baker uses the current source GLB and offline development dependencies.

The original sculpt/rig builders remain historical tools; running them replaces the polished model with earlier proportions. A normal game build does not need to regenerate the creature.

## Evidence

[Creature polish](../../qa/creature-polish.md) records the 15 October asset revision. Earlier validation files may refer to earlier models; their dates/scope apply. [Current verification](../../qa/current-status.md) covers the game build, including later browser emulation. Native asset timings and browser emulation do not establish physical-device FPS.
