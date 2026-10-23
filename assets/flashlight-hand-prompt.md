# Platform 01 hand and flashlight reference asset

> Provenance reviewed 23 October 2026. The prompt below is preserved verbatim from generation. The source PNG remains embedded through `torch-asset.js`; later cached shading and animation are described in [current implementation](../docs/current-state.md). Older “LRT” wording in the original prompt is historical.

Mode: built-in image_gen image edit, transparent background enabled.

Edit target: the user's attached `codex-clipboard-d5907431-1d72-4a6c-b4a4-5b8f1410373f.png` reference.

Saved project asset: `assets/flashlight-hand-reference.png`, 1254 × 1254 RGBA PNG, 933,763 bytes. The original generated alpha is preserved. `torch-asset.js` embeds the PNG for source-module and standalone play. No network fetch is required.

## Final prompt

Use case: background-extraction. Asset type: first-person hand-and-flashlight overlay sprite for the browser horror game LRT. Input image 1 is the edit target and exact pose/material reference. Extract only the complete right hand, forearm, and black cylindrical flashlight from the supplied image onto a genuinely transparent background. Keep the same anatomy, curled fingers around the top of the barrel, thumb below, pale bare skin, scratched black metal, head pointing diagonally away toward upper-left, circular tail cap facing the viewer toward lower-right. Preserve the reference perspective and pose; do not change to an upright torch or cartoon hand. Crop the result tightly around this single connected hand/flashlight/forearm silhouette, preserving the whole flashlight head, fingers and the forearm reaching the bottom right image boundary. Forearm may exit bottom boundary naturally. Keep the restrained, dim horror-game lighting with subtle surface detail and no strong purple/orange outlines. Remove the grey environment entirely; transparent pixels, no floor, no shadows floating outside the asset, no text, no beam, no extra fingers or objects. Use a compact approximately square canvas for the isolated asset.
