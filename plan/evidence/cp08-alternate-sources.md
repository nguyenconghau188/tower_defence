# CP08 alternate-source investigation — 2026-11-11

This is acquisition/inspection evidence, **not asset acceptance**. Existing Ultimate Monsters rejection remains valid. No CP09 or M2 work.

Focused continuation and final blocking decision: see [cp08-focused-decision.md](cp08-focused-decision.md). It corrects the old glTF-root yaw test, records four actual headings/two scales/palette study, inspects/converts GuieA_7's actual rig/actions, and confirms the jacob777 sign-in gate by clicking Download. **CP08 remains blocked; no creature was accepted or integrated.**

## Actual acquisitions

Temporary originals are in `C:/Users/Admin/AppData/Local/Temp/opencode/cp08-other/`.

### Shell Bug — acquired, converted and previewed; not yet accepted

- Source: https://opengameart.org/content/shell-bug ; author **br-n518**, published 2018-11-20.
- Actual page read with Playwright Chrome after webfetch returned HTTP 403. Page explicitly licenses **CC0** and links https://creativecommons.org/publicdomain/zero/1.0/ . No account/payment.
- Source advertises 332 triangles, 512×512 diffuse + normal, idle/walk/run/attack/attack_2/take_damage/death.
- Actual ZIP downloaded: https://opengameart.org/sites/default/files/shellbug.zip . SHA256 `11419a3df5eb3d567868db9435d0c48d0fb26e9f952c5808c7d0775597c445b5`.
- Extracted files: `bug.blend`, `bug_diffuse.png`, `bug_normal.png`. **No license file inside archive**; legal grant is on original source page. Do not invent an archive license. `bug.blend` SHA256 `6f6bea62a74017ddc55611e41fc13552f80edd3f8d1ea1a3a7d7e04de0df436c`.
- Actual official preview downloaded and visually inspected: https://opengameart.org/sites/default/files/bug_preview.png . A shelled, angular ground creature with segmented underside and large pointed forelimbs. More promising than Ultimate Monsters; red eyes and face need camera review, not automatic acceptance.
- Blender Internal `.blend` is the only mesh source, no glTF. Free portable Blender 4.5.16 downloaded from official https://download.blender.org/release/Blender4.5/blender-4.5.16-windows-x64.zip for actual action inspection and glTF conversion. SHA256 `e258e90a1ebc14798ad65b3426bc5f11f5e0e013541c61cc7c3ee9bbf4ca0ce6` matches official `blender-4.5.16.sha256`. No installation or paid service requested.
- **Actual Blender file inspected:** one Shellbug mesh, one 32-bone armature. Actions ATTACK 0–16, ATTACK_2 0–16, DEATH 0–16, IDLE 0–15, RUN 0–7, TAKE_DAMAGE 0–15, WALK 0–15. These are actual actions with 233–260 curves, not just source-page promises.
- **Actual conversion performed:** `cp08-export-shellbug.py` produced temporary `cp08-other/shellbug.glb`. Blender warns that legacy mesh `Plane` is not valid and one action target `Aone_L.012` is missing; constraint baking warnings also occur. These require inspection, not silent dismissal. No runtime asset has been committed as accepted.
- **Mesh warning investigated and repaired:** Blender `Mesh.validate(verbose=True)` identified twelve deform weights slightly above 1 (1.019397/1.020797). Script now validates/repairs the copied mesh before export; repeat export no longer emits “Mesh Plane is not valid”. The original `.blend` remains unmodified. Stale missing-bone action target and constraint baking warnings remain. Browser pose inspection was repeated after repair with seven groups/32 bones/no page errors.
- **Actual Chrome/Babylon preview performed:** `cp08-preview.mjs` loads this GLB through Babylon, uses the real `createCamera` and prototype world grid, takes RUN/DEATH start/mid/end pose screenshots and saves full bone matrices. `cp08-shellbug-preview.json`: 2 meshes (loader root + visible mesh), 32 bones, seven real animation groups, 96 targets each, no page errors. RUN 17.5 Babylon frames, DEATH 40 frames at the imported clip timing. Bone matrices change across sampled poses. This verifies loaded animation poses, **not** runtime sim-clock control or clone ownership.
- **Current art/technical barrier:** at game-camera scale (1.05-world-unit long, 1280×900) the orange/brown shell dominates; the hooked front limbs and segmentation from the official close-up are largely hidden. The camera screenshot reads as a tiny rounded shell with short legs rather than an obviously armored predatory swarm silhouette. This is substantially closer than Ultimate Monsters, but not yet a visual acceptance. A focused alternate yaw/scale/material inspection is required before choosing it. It is **not** rejected merely because it is `.blend`: free conversion has now been demonstrated to work.

### Alien Bug Animated — downloaded, fails required death clip

- Source: https://opengameart.org/content/alien-bug-animated ; **CDmir**, 2022-08-28, **CC0**. Actual source page inspected in Chrome.
- Actual ZIP: https://opengameart.org/sites/default/files/alien-bug.zip ; SHA256 `12b53c99c31cdb4ddff1ccef7f79b1ad0c8dd4e55f6c95cd0fd361c5e168fc50`.
- Actual archive includes `alien-bug.glb`, `bug.blend`, textures. GLB JSON independently inspected: copyright `CC0`, Blender glTF generator 3.2.43, 30 joints, four clips **Attack.000 / Attack.001 / Idle / Run**, each 90 channels. **No death clip**. Not silently relabeling an attack as death. No runtime integration.

## Other original pages inspected

| Source | Rights / what was checked | Exact barrier |
| --- | --- | --- |
| [Spider - Animated, PantherOne](https://opengameart.org/content/spider-animated) | Original page read with Chrome; CC-BY 3.0, attribution `Panther-One`, 448 triangles, downloadable `.blend` | Author explicitly describes only 5-keyframe walk and 1-keyframe idle. No death; not acquired. |
| [Spider, br-n518](https://opengameart.org/content/spider-2) | Original page read with Chrome; CC0, 222 triangles, `.blend` | Lists Idle, Walk, Attack only; no death. Not acquired. |
| [Spider (3D), GuieA_7](https://opengameart.org/content/spider-3d) | Original page read with Chrome; CC-BY-SA 4.0, credit Guillaume "GuieA_7" Englert, 758 triangles, walk/attack/idle/sleep/die, IK `.blend` ZIP | Viable fallback for animation; BY-SA requires adapted-model share-alike compliance beyond plain CC-BY. Not rejected as universally unusable, but CC0 armored candidate takes priority. Archive/actual actions not yet inspected. |
| [Beetle (Game ready), jacob777](https://blendswap.com/blend/22612) | Original page read in Chrome despite malformed webfetch markdown; CC-BY, 31 bones/3,628 vertices, idle/walk/attack/death, Blender 2.7x 21 MB | Promising fallback; actual Download mechanism/license version/archive not yet verified. No claim that a login is required based merely on page header. |
| [MANDIBLADE, imaginais](https://imaginais.itch.io/mandiblade) | Actual itch page fetched, original mutant ant, walk/run/death advertised | **Paid $2.30 minimum** at inspection (not free despite search result ambiguity). No purchase. |
| [PSX Xeno Wasp, CursedLake](https://cursedlake.itch.io/ps1-psx-xeno-wasp) | Actual itch page fetched; free/commercial usage text, free vs pro listed | Free tier **unrigged FBX only**. Animated tier $3; flying creature also outside ground-only scope. No purchase/download. |

Search also surfaced BGE Spider by 3DHaupt under **CC-BY-NC-SA**, so it is not a commercial-compatible CC0/CC-BY substitute. Third-party mirror “free Unreal pack” claims were not trusted as rights evidence. No StarCraft rip source used.

GuieA_7 spider fallback was subsequently also acquired from its actual linked `https://opengameart.org/sites/default/files/spider.zip`: archive contains `Spider/spider.blend`, `spider_noIK.blend`, `spider.png`, `spider.xcf`. No internal license file. Source page supplies CC-BY-SA 4.0 grant. Actual rig/actions remain to be inspected if the CC0 candidate fails.

## Regression checks during continuation

`npm.cmd run typecheck`: PASS. `npm.cmd run test -- --run`: PASS, 129 tests / 17 files. `npm.cmd run build`: PASS with existing >500 kB bundle warning. No runtime source changes, no claim these baseline checks validate creature animation.

## Reproduction artifacts

- `plan/evidence/cp08-source-inspect.mjs` reads original pages using installed Playwright/Chrome and saves text + download/license links to the temporary originals directory.
- `plan/evidence/cp08-inspect-blend.py`: inspect actual object/rig/action metadata in free Blender.
- `plan/evidence/cp08-export-shellbug.py`: reproducible proposed GLB conversion (legacy material to PBR, source rig/actions unchanged).
- `plan/evidence/cp08-preview.mjs` + `cp08-preview-imports.ts`: actual isolated Babylon preview at existing game camera; **not runtime integration**. RUN/DEATH pose PNGs and `cp08-shellbug-preview.json` are actual browser outputs.
