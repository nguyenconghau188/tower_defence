# CP08 asset check — BLOCKED (2026-11-11)

> **Continued investigation:** see [cp08-alternate-sources.md](cp08-alternate-sources.md). Multiple original OpenGameArt / itch.io / BlendSwap sources have now been inspected and three additional archives acquired. CC0 Shell Bug was actually inspected in portable Blender, mesh weight errors repaired in the export copy, converted to GLB, and loaded in Chrome/Babylon at the real game camera with RUN/DEATH pose screenshots and bone-matrix evidence. It remains **unaccepted on camera readability** (shell hides the predatory limbs at game scale), not blocked on availability of free conversion tools. The original Ultimate Monsters result below remains historical evidence. No runtime primitive replacement, CP09 or M2 work was performed.

## Decision

**BLOCKED: no suitable creature selected.** Ultimate Monsters was genuinely downloaded, its archive license read, and all 50 official glTF files inspected. The official preview presents cute, conspicuously large-eyed fantasy characters, round blobs and flying creatures rather than the required serious ground insectoid / armored biological swarm silhouette. Recoloring does not solve the silhouette. No unsuitable model was integrated merely to make CP08 appear complete.

CP07 independent re-review **PASS**, per the task's explicit final-review handoff. CP08 is not implemented pending review; it is blocked at asset selection. CP09 and M2 have not started. Existing primitive enemies remain the unmodified CP06 prototype, **not** an accepted CP08 substitute.

## Source, download and license evidence

- Official page visited first: https://quaternius.com/packs/ultimatemonsters.html — author Quaternius, October 2022, 50 animated models, glTF listed, CC0, free personal/commercial use. No payment/account used.
- Official Download button leads to https://drive.google.com/drive/folders/18m4KpzpEzhC9wl7jzr6dUc0N8Jozr79C . Playwright Chrome used the public **Download all** and saved `Ultimate Monsters-20261111T161702Z-1-001.zip` on **2026-11-11**. 46,576,830 bytes; SHA256 `d4b5240b1071a6c04e55eba136bcd56306ef3296585ed8841ccc678bfb9ca9a5`.
- Archive and extracted originals retained at `C:\Users\Admin\AppData\Local\Temp\opencode\cp08\` (not served or checked into runtime assets). No archive copy is claimed in the repository.
- Actual `Ultimate Monsters/License.txt`, 374 bytes, copied verbatim to `assets/licenses/quaternius-ultimate-monsters.txt`; SHA256 `de990ef6fc68cffd7fd1ae342c4d0c823b541b8848d8f76bca5d3339f4de6f6e`. Text says CC0 1.0 Universal / Public Domain Dedication. Its heading says **Ultimate Platformer Pack**, not Monsters; this discrepancy is preserved, not silently rewritten. The official pack page independently states CC0. No attribution required under CC0; source author recorded voluntarily.
- Individual license `uc?export=download` returned HTML “Quota exceeded”, not license text. That failed response was not committed as a license. Public Drive preview displayed the license, then the successful archive provided the actual bytes.
- `cp08-source-download.png` is a Drive source screenshot, **not an engine animation screenshot**. `cp08-official-preview.jpg` is the actual preview copied from the archive, **not a game screenshot**.

## Actual model inspection

Reproduce: `node plan/evidence/cp08-inventory.mjs "C:\Users\Admin\AppData\Local\Temp\opencode\cp08\extracted\Ultimate Monsters"`.

`cp08-archive-inventory.json` records each of 50 real glTF relative paths, byte sizes, SHA256, generator, mesh/primitive/skin/joint counts and actual animation names/channel counts/input-accessor durations. These are source-file inspections, not engine validation. Big/Blob/Flying contain 16/17/17 glTF models respectively. Embedded image buffer views have no URI (represented as null in the inventory).

| Closest inspected candidate | Actual structure / clips | Reason rejected |
| --- | --- | --- |
| `Flying/glTF/Armabee.gltf` | 1 mesh, 1 primitive, 1 skin, 13 joints. Death, Fast_Flying, Flying_Idle, Headbutt, HitReact, No, Punch, Yes. | Cute round bee, enormous eyes, airborne silhouette; no Run clip; baseline prohibits flying enemies. |
| `Flying/glTF/Armabee_Evolved.gltf` | 1 mesh, 1 primitive, 1 skin, 13 joints; same eight clips. | Same cute flying-body problem, not a serious armored ground creature. |
| `Blob/glTF/GreenSpikyBlob.gltf` | 2 meshes/primitives, 1 skin, 4 joints. Bite_Front, Dance, Death, HitRecieve, Idle, Jump, No, Walk, Yes. | Rounded spiky blob with oversized eyes; no Run; spikes alone are not the required armored swarm silhouette. |
| `Big/glTF/Alien.gltf` | 1 mesh/primitive, 1 skin, 43 joints; includes Run and Death (full 14 clips in JSON). | Upright cute humanoid, explicitly outside direction despite usable clip names. |

Blender and Assimp are not on PATH (`Get-Command blender,assimp,python` found only Python 3.13). Conversion is **not** the demonstrated blocker: official glTF files exist and were downloaded. No conversion attempted. No alternate source was established as suitable in this attempt; a web search for free animated insect/spider glTF with run/death returned no results. This is not a claim that suitable free assets do not exist globally.

## Checks actually run

- `npm.cmd run typecheck`: **PASS**.
- `npm.cmd run test -- --run`: **PASS — 129 tests / 17 files** (unchanged baseline).
- `npm.cmd run build`: **PASS**, existing >500 kB bundle warning remains.
- `npm.cmd run dev -- --host 127.0.0.1`, then `node plan/evidence/cp08-baseline-smoke.mjs`: **PASS** on Chrome headless **157.0.8103.39**. Reuses existing smoke without overwriting CP07 evidence; projected canvas picking/build, wave, paused pixel-identical canvas, resize/zoom, five restarts; no page errors. Output: `cp08-baseline-browser.json`, `cp08-baseline-smoke.png`, `cp08-baseline-tank-paused.png`.
- Creature loading/error verification, actual running/death animation screenshots at game camera, rig clone independence, sim-clock animation, async disposal and death-presentation integration: **NOT RUN / NOT IMPLEMENTED**, because no model was accepted. Baseline smoke does not test a model loader.
- CP09 stress/benchmark and milestone M1/M2 gates: **NOT RUN**.

## Required unblock

Find a free, traceably licensed original serious ground insectoid/armored creature with actual locomotion and death clips; inspect its license and files, then verify it in the existing Babylon camera before implementing runtime rig ownership and primitive replacement. Do not relax the art direction, purchase tools/assets, use StarCraft rips, or claim a glTF metadata inspection proves animation works in engine.
# Current continuation — 2026-11-12

CP08 **IMPLEMENTED, PENDING INDEPENDENT REVIEW** after explicitly approved original CC0 Shell Bug geometry refinement. See [full current implementation handoff](cp08-implementation-handoff.md), runtime screenshots and actual checks. Older rejection/investigation below is historical evidence, not current implementation status. CP09/M1 gate/M2 not started.
