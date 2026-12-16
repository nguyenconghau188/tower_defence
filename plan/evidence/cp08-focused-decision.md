# CP08 focused acceptance decision — 2026-11-11

**BLOCKED / NOT ACCEPTED.** No runtime creature integration, CP09 or M2 work. The strongest acquired alternatives have now been examined, not just searched. Do not treat successful conversion or the baseline test suite as creature acceptance.

## Shell Bug: real camera, scale, yaw and material evaluation

Reproduction: run the existing Vite server on 127.0.0.1:3000, then `node plan/evidence/cp08-focused-preview.mjs C:/Users/Admin/AppData/Local/Temp/opencode/cp08-other/shellbug.glb`. Uses actual Babylon, existing `createCamera`, existing world terrain, 1280×900 Chrome screenshots. No camera zoom, crop, hidden mesh, fake silhouette, or retouched screenshot. Every test uses a paused middle pose of the genuine RUN clip.

- Tested four headings (0/90/180/270 degrees) at 1.05 and 1.5 world-unit horizontal length. Existing map tiles are approximately one world unit. 1.5 is a generous diagnostic size, not an approved swarm-unit footprint.
- **Important correction:** imported glTF root has a rotation quaternion. Assigning `root.rotation.y` without clearing it did not change the actual heading. Earlier `cp08-preview.mjs` yaw claims therefore cannot establish the proposed orientation. The new script explicitly clears the quaternion; do not copy the earlier orientation code into runtime.
- Front/side views at 1.5 show two hooked forelimbs and are considerably better than the original camera evidence. Rear-facing views still read primarily as one smooth tall oval shell with small appendages. This is not an assertion that no legs exist: they demonstrably do. It is a failure of consistent predatory-body visibility at the fixed camera and plausible swarm size.
- `cp08-export-shellbug.py -- <output.glb> --contrast` additionally produces a reversible temporary texture palette study. Source blend/PNG are not overwritten. Gray/brown shell and differentiated limb/underside colors, same geometry/rig/actions/normal map, no neon. This darkens the shell but does not solve its occlusion or add actual segmentation. The result is not accepted merely because the palette is more serious.
- Evidence: `cp08-focused-shellbug-{1.05,1.5}-{0,90,180,270}.png` and corresponding `shellbug-contrast` files. JSON records actual horizontal dimensions and seven imported clips, with zero page errors.
- No mesh refinement was committed. Fixing rear-view readability convincingly would require actual art authoring (shell profile/segmentation and exposed limb mass), followed by deformation and death-pose review; it cannot honestly be claimed as solved by material tint or selected flattering yaw. CC0 permits this work, but it is not completed here.

## GuieA_7: actual actions and browser conversion

- Original https://opengameart.org/content/spider-3d ; author Guillaume "GuieA_7" Englert; source page grants **CC-BY-SA 4.0**. Actual archive https://opengameart.org/sites/default/files/spider.zip has no internal license file.
- Inspected actual `Spider/spider_noIK.blend` with verified portable official Blender 4.5.16: one mesh, 31-bone armature, actual actions `attack` 1–48, `die` 1–25, `fallasleep` 1–26, `neutral` 1–1, `sleep` 1–100, `wakeup` 1–20, `walk` 1–25; all have 127 curves.
- Converted using `cp08-export-spider.py`: remove camera/lights, validate mesh, replace legacy material with PBR using supplied `spider.png`, preserve rig/actions, sampled ACTIONS export. Blender warns unused legacy vertex color is not exported. No mesh deformation or rig changes.
- Babylon loaded all seven named actions; actual walk-middle screenshots at both scales and all four headings are `cp08-focused-spider-*.png`, zero page errors. Bounding dimensions before scale approximately 14.5097 × 4.9567 × 14.4899; preview scales uniformly by target length / max(x,z), grounds from hierarchy minimum Y, positions at (7,ground,4); rotation quaternion cleared before yaw. These are preview transforms only.
- Visual decision: much clearer splayed legs, but narrow filament-like limbs and small smooth abdomen read as an ordinary spider, not an armored biological assault creature. Not accepted as a quiet substitution for the requested style.
- **License is not categorically banned.** Distribution of an adapted model would require attribution, license link/change notice and applicable BY-SA 4.0 share-alike for the adaptation. It does not automatically mean all game code is BY-SA; adapted-asset boundaries and packaging would need an explicit compliance decision. No accepted/distributed derivative is being declared here.

## jacob777 beetle: confirmed access barrier, not invented actions

`cp08-beetle-download.mjs` visited https://blendswap.com/blend/22612 and actually clicked Download to https://blendswap.com/blend/22612/download. Result explicitly says **"Sign in to download"**, **"Free under CC-BY. Please credit jacob777 when you use it."** The full-license link leads to site `/terms`, not a versioned Creative Commons deed. Evidence saved at temporary originals `beetle-download.json`.

The page advertises idle/walk/attack/death, 31 bones and 3,628 vertices. **No beetle archive was downloaded or inspected**; those remain author claims. No account was created, credentials sought, access controls bypassed, or license version invented.

## Provenance hashes (SHA256)

Originals and temporary conversions remain under `C:/Users/Admin/AppData/Local/Temp/opencode/cp08-other/` (not public runtime assets).

| File | SHA256 |
| --- | --- |
| `guiea-spider.zip` | `d6ce3bff4d4610feef329bb93450f5f316de8d03422d4b18ca58465e9411fd69` |
| `guiea-spider/Spider/spider_noIK.blend` | `a297698af17aae9faa891d1fc9d04204c265bcc42f294711382fbc141fe5e5fd` |
| `spider.glb` | `6561b275bdc88795d48635658a00cf8b257116862c276b5e56f5b691c356c370` |
| `shellbug.glb` | `590480954bfe2cfc4f7ec0336d4031c1972a954724a6f238b0659ff086a66de9` |
| `shellbug-contrast.glb` | `dc3d6ae7c1f1710e6d592f9acfbe43d1b1a74a18c248149c80bec4cbc8d83703` |

Shell Bug source ZIP/blend hashes, source grant and official Blender hash verification remain in `cp08-alternate-sources.md`.

## Checks and precise stop condition

- `npm.cmd run typecheck`: PASS.
- `npm.cmd run test -- --run`: PASS, 129 tests / 17 files.
- `npm.cmd run build`: PASS, existing >500 kB chunk warning.
- Chrome actual model load and walk pose checks: PASS for both acquired candidates; existing Shell Bug RUN/DEATH matrix-sample evidence remains available. **Runtime independent cloned rigs, simulation-clock pause/death disposal and async restart are NOT implemented or validated.** No claim of runtime restart acceptance.

**Blocking choice:** supply the author-original jacob777 download with its license evidence through legitimate account access for the last strong fallback review, or explicitly approve a scoped original CC0 Shell Bug geometry/rig-preserving art pass before integration. Recommendation: evaluate the jacob777 original first if accessible; palette-only Shell Bug is not enough. Until then CP08 stays blocked. No further broad search loop, no lower-standard model installed, no CP09/M2.
