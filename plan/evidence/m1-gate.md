# CP09 — M1 evidence gate (2026-11-12)

## Optimization re-run (CP-09 second pass, 2026-11-12) — thresholds met; M1 NOT declared passed

This section records the post-optimization re-run. Raw files are in `plan/evidence/cp09-opt/`. The original failed first-pass evidence below, and its raw files in `plan/evidence/cp09/`, are preserved unchanged as the historical baseline. M1 is **not** marked passed here: this is implementer evidence, `IMPLEMENTED — PENDING INDEPENDENT REVIEW`. CP-10/M2 has not started.

### What changed (legitimate optimization, no quality reduction)

| Area | Change | Preserved |
| --- | --- | --- |
| Shell Bug GLB | `plan/evidence/cp09-merge-shellbug.py` (portable Blender 4.5.16) joins the 38 armature-skinned mesh objects into 4 by material: ridges 20→1, chitin 7→1, hooks 10→1, ventral 1→1. Output `public/assets/creatures/shellbug-refined.glb` (232,616 B, sha256 `9540e23c…62f3af`), source copies `assets/source/shellbug-refined-merged.{glb,blend}` and `-merge-report.json`. | 32 bones, 417 vertices, 494 triangles (identical per material), unit-sum weights, world bbox, all 7 clips including RUN/DEATH. The script asserts all of these. Pre-merge GLB kept at `assets/source/shellbug-refined.glb`. |
| Visual fidelity | `cp09-compare-preview.mjs` renders pre-merge vs merged through the real camera, RUN mid-pose, scales 1.05 and 1.5, headings 0/90/180/270. | All 8 pairs are **byte-identical PNGs**, and identical to the approved CP08 `cp08-focused-refined-*` screenshots. |
| Terrain | `src/view/world.ts`: 96 tile boxes merged with `Mesh.MergeMeshes` into 3 static meshes (`terrain-tiles`, `path-tiles`, `blocked-tiles`), `isPickable=false`, frozen world matrix, disposed with `staticMeshes`. | Same coordinates/materials/visuals. Stress map (24x14 = 336 tiles) also collapses to 2 meshes. |
| Tank | `src/view/tankView.ts`: the two static tracks merged into one mesh. | Body deploy, 4 supports, turret rotation, elevation, barrel recoil remain independent meshes/nodes. 9 → 8 meshes per tank. |
| Per-frame work | `src/view/creatureView.ts`: RUN/DEATH groups and fps cached per rig at spawn (no `find`/`endsWith` scans per frame); previous-snapshot lookup via one `Map` per render instead of an O(n²) `find` per enemy; `other.stop()` loop only on clip change. | Independent cloned rigs, presentation clock, pause freeze, degraded fallback, disposal. |
| Tests | +2 tests (137 total / 18 files): merged creature has 4 skinned meshes/rig, 4 distinct materials, 32 bones, 7 clips, 12 skinned meshes and 3 skeletons for 3 rigs, and zero skeletons/animation groups/`creature-*` meshes after dispose; merged terrain vertex counts/bounds/materials/non-pickable, track merge, `scene.meshes`/`scene.materials` empty after dispose. | |

No rig count, tank count, shell/explosion, DPR, resolution or skeleton reduction. Stress workload is unchanged (same `runtime.ts`).

### Commands and results (run before browser work, no overlap with timing)

- `npm.cmd run typecheck`: PASS (`cp09-opt/typecheck.txt`).
- `npm.cmd run test -- --run`: PASS, **137 tests / 18 files** (`cp09-opt/tests.txt`).
- `npm.cmd run build`: PASS, exit code 0, existing large-chunk warning (~1.62 MB) (`cp09-opt/build.txt`). The wrapper `Tee-Object` reported exit 1 only because Vite writes the warning to stderr. I re-ran with redirection and `$LASTEXITCODE` was 0.
- Gameplay: clean Vite dev server (a stale server on port 3000 was stopped first), `node src/bench/gameplay.mjs`. Exit 0 with the new explicit assertions.
- Quick check (`cp09-opt/quick-check.mjs`, 3s warmup + 10s, not a gate measurement): **598 draw calls**, 698 meshes, mean FPS 103.6, p95 12.3 ms, p99 15.9 ms, exactly 100 rigs and 20 tanks.
- Full locked benchmark: `node src/bench/run.mjs` then `node src/bench/summarize.mjs`, otherwise idle machine, no concurrent commands. Dev server stopped afterward (0 listeners on port 3000).

### Browser gameplay (headless Chrome 157.0.8103.52, 1920x1080, DPR 1) — `cp09-opt/gameplay.json`

| Check | Result |
| --- | --- |
| Picking | PASS: canvas click world (4.5,1.5) builds tank at cell (4,1), money 300→200 |
| Defended win | PASS: `won` at tick 249 (2x), durability 10, money 365, one fixed tank |
| Natural loss | **PASS**: no defense, no injected state, `snapshot.phase === 'lost'` at tick 525, durability 0, money 300, 0 towers. Asserted by `gameplay.mjs` (`checks.naturalLossPhase`) |
| Splash | PASS: Impact hit sets `[2,3,5]`, `[6]`, `[10,11,12,13]`, `[15,16,18]` (multi-target in 3 of 4 shells) |
| Pause | PASS: paused wave-start input blocked (phase stays preparing); canvas world screenshots identical across 400 ms of RAF with the HUD overlay hidden. See caveat below |
| 2x | Exercised via the actual game clock (win run at speed 2) |
| Five restarts | PASS: five identical ready-state censuses: 15 meshes, 9 materials, 2 textures, 0 skeletons/bones/animation groups, 2616 vertices |
| Resize/zoom | Exercised at 1280x720 + wheel; canvas 1280x720, no page errors |
| Page errors | none |
| Manual GUI play / human visual approval | NOT RUN (headless automation only) |

Pause-check caveat: during this work the original raw "whole canvas element" screenshot compare returned `false` in my first optimized run (16,347 differing pixels, max channel delta 73, in HUD-overlapping regions). The probe `cp09-opt/pause-probe.mjs` showed the first two screenshots after pause differ there but later ones are byte-identical, and with the HUD overlay hidden the first two are identical, so the difference is the HUD DOM settling right after pause, not the 3D scene. The baseline run recorded `true`. `gameplay.mjs` now records both `pausePixelIdentical` (HUD hidden, asserted) and `pausePixelIdenticalWithHud`; the final run had both `true`. The earlier failing run's `gameplay.json` was overwritten by the final run. This is disclosed rather than hidden. The restart check also shows the post-restart scene is 15 meshes now vs 109 before, because the terrain is merged.

### Performance: PASS on all six completed trials (thresholds unchanged: mean FPS ≥58, p95 ≤20 ms, p99 ≤33.3 ms, no repeated >100 ms spikes)

Environment is the same as the baseline below: i5-12400F, ~31.84 GiB RAM, Windows 11 Pro 10.0.26200, headless Chrome 157.0.8103.52, WebGL2 on ANGLE NVIDIA GeForce RTX 2060 D3D11 (not SwiftShader), render target 1920x1080, DPR 1, hardware scaling 1, antialias on. Chrome's RAF is not capped to 60 Hz in this headless setup, so FPS above 60 is real throughput headroom, not a display rate.

| Speed / trial | Frames | Mean FPS | p50 ms | p95 ms | p99 ms | max ms | >100 ms | Sim steps | Sim ms/step | Baseline mean FPS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1x / 1 | 6422 | 107.01 | 9.0 | 11.8 | 14.6 | 25.9 | 0 | 1801 | 0.250 | 34.89 |
| 1x / 2 | 5921 | 98.66 | 9.5 | 14.4 | 19.4 | 35.4 | 0 | 1801 | 0.239 | 35.05 |
| 1x / 3 | 5852 | 97.51 | 9.6 | 14.7 | 20.3 | 36.5 | 0 | 1800 | 0.249 | 35.21 |
| 2x / 1 | 5834 | 97.21 | 9.9 | 13.0 | 16.1 | 45.2 | 0 | 3601 | 0.233 | 35.53 |
| 2x / 2 | 5505 | 91.72 | 10.4 | 15.1 | 18.8 | 33.5 | 0 | 3602 | 0.253 | 35.60 |
| 2x / 3 | 5920 | 98.64 | 9.9 | 13.4 | 15.3 | 20.3 | 0 | 3601 | 0.224 | 33.31 |

All six rows pass the analyzer's `thresholdPass` and `workloadCensusPass` (≥50 census samples, ≥100 rigs/skeletons, ≥3200 bones, ≥20 tanks, shells and explosions observed). Each measurement window was 60,002–60,011 ms after a 15 s warmup. Worst case: mean FPS 91.72 (≥58), p95 15.1 ms (≤20), p99 20.3 ms (≤33.3). The 2x trial 3 here is a normal continuous-sequence trial; no replacement/retry was needed. Sim cost per step is unchanged (~0.22–0.25 ms; p95 per step 0.40 ms).

Census envelope over all six trials (before → after): draw calls **4,326–4,352 → 572–598**; scene meshes/active meshes **4,426–4,452 → 672–698**; geometries 564–590 → 176–202. Unchanged: exactly 100 enemies/rigs/skeletons, 3,200 bones, 20 tanks, 700 animation groups, 13 materials, 102 textures, vertices 128,426–132,716, active indices 176,184–197,880, shells 4–28, explosion meshes 4–14, particles 0. Draw calls dropped about 7.3x with the same vertices and active indices, i.e. the same rendered geometry.

Caveats carried over from the baseline still apply: stress is a clustered, heavily overlapping single-lane crowd (not a spatially distributed benchmark; screenshots do not show 100 readable silhouettes); Vite dev-module path, not production bundle; headless automation, no GPU timestamps/CPU profiler; thresholds hold on this one machine only. The new budget conclusion is observational: this configuration (~700 meshes, ~600 draw calls, 3,200 bones, 20 tanks, 100 rigs) met the locked thresholds here. It is not a proven safe ceiling for other hardware or for the heavier M2 load, which must be re-measured at CP-16.

### Gate disposition after optimization (implementer view; independent review still required)

| Documented M1 item | Status | Reason |
| --- | --- | --- |
| Automated | PASS | typecheck, 137 tests / 18 files, build exit 0 |
| Browser gameplay (headless automation) | PASS | defended win + natural loss + splash + pause + resize/zoom + 5 restarts; manual GUI play NOT RUN |
| Asset | PASS prerequisite + merge verified | merged GLB keeps 32 bones/7 clips/silhouette; all 8 camera renders byte-identical to approved art. Not a fresh independent art approval |
| Stress workload / environment | Collected | real 100 rigs, 20 tanks, shells/explosions, 1080p DPR 1 |
| Performance thresholds | PASS (6/6 trials) | worst mean 91.72 FPS, p95 15.1 ms, p99 20.3 ms |
| Restart resource trend | PASS bounded observation | five identical censuses |
| Overall M1 / authorization for CP10 | **NOT YET DECLARED — pending independent review** | evidence collected; no M1 PASS claim and no M2 work started |

---

# Historical first-pass evidence (preserved; superseded by the section above for the current state)

Everything below is the original first-pass report, left intact as the failed baseline (`plan/evidence/cp09/`). The "Decision: NOT PASS" below described that earlier build, before the prototype balance fix and the optimization.

## Decision: NOT PASS — CP10/M2 must not start

CP08 independent PASS (133 tests) is the supplied prerequisite, not a new CP09 provenance claim. Existing source/license/rig evidence remains in `cp08-implementation-handoff.md` and related CP08 records. This task does not rewrite those historical reports.

The actual unchanged prototype cannot produce a losing playthrough: there are five scheduled enemies, each leaks one durability, while starting durability is ten. Browser no-defense playthrough completed both waves as **won, durability 5, money 300**, no towers. This fails the documented M1 browser win-and-loss requirement. No injected durability, alternate rules or fabricated loss is counted. This is a small M1 balance/content issue for a separately reviewed fix; CP09 changes remain in the benchmark/evidence scope.

No CP10 contracts, M2 weapons, extra content systems, dependencies, production renderer optimization, quality downgrade or gameplay workaround was introduced. A reviewer can decide the scoped prototype tuning needed to make an honest losing browser playthrough possible, then rerun gameplay and the gate. That does not remove any performance failure shown below.

## Reproduction

From `D:\tower_defence`:

```powershell
npm run dev -- --host 127.0.0.1
node src/bench/gameplay.mjs
node src/bench/run.mjs
npm run typecheck
npm run test -- --run
npm run build
```

Vite serves port 3000. Benchmark URL: `/src/bench/index.html`; gameplay URL: `/src/bench/index.html?game`. Benchmark runner accepts a base URL argument. Requires installed Playwright and local Google Chrome. The benchmark entry is deliberately a developer evidence harness, not an extra shipped production page. Run timing by itself, not alongside test/build/gameplay processes. The first attempted measurement was invalidated by a Vite hot reload while finishing the workload setup (execution context destroyed); it produced no accepted samples. The next run completed five trials, but trial 2x-3 was also invalidated by execution-context navigation. A replacement is collected by `node src/bench/retry.mjs`, with a fresh browser/scene, same config, full 15s warmup and 60s measurement. This restart differs from the original continuous-scene sequence and is disclosed in `cp09/replacement.json`. A shell inline retry also failed quoting before launching Chrome; no measurement came from it. Raw files are never spliced together.

## Method locked before accepted measurements

- Thresholds: mean FPS >=58, p95 <=20 ms, p99 <=33.3 ms; repeated >100 ms game spikes disallow PASS. No thresholds adjusted after seeing results.
- Each of three trials at each speed has 15 seconds real RAF warmup, then at least 60 seconds real wall-time measurement. Fixed sequence: 1x trials 1–3, then 2x trials 1–3. First five accepted trials share one continuously running stress simulation; interrupted sixth trial is replaced in a fresh browser/scene as noted above.
- 1920x1080 browser viewport and actual render target, DPR 1, hardware scaling 1, antialias enabled; unchanged real `createGameScene` / `createWorld` / `createCreatureView` / `createTankView` code paths. No low-poly replacement for the refined GLB, skeleton thinning or rig count reduction.
- Stress-only config: 24x14 map, 20 real modular tanks built through simulation commands, 100 real swarm spawns over 100 ticks; huge enemy HP prevents depletion and slow movement (0.01 world units/second) prevents escaping across all six trials. Tank range 40 keeps shots/explosions active. Original damage/cooldown/shell/explosion presentation retained. This is sustained rendering/combat load, not prototype balance or representative spatial coverage: creatures are clustered on one lane and overlap significantly. No claim of a spatially distributed crowd benchmark.
- Real fixed-step clock at 30 Hz, 1x/2x speeds. Snapshot/step/event draining included in sim timing. Each raw row is `[elapsedMs, frameIntervalMs, simSteps, simMsIncludingSnapshot, presentationAndRenderMs]`. Last column includes world reconciliation and CPU submission, **not GPU elapsed time**. Frame intervals are measured with `performance.now()` at RAF render-loop entry, not guessed from engine FPS.
- Full raw samples: `cp09/{1x,2x}-{1,2,3}.json`; final six-trial recomputation `cp09/analysis.json`; historical first-five summary/census `cp09/summary.json`; actual hardware/browser `cp09/environment.json`, replacement confirmation `cp09/replacement.json`. Census every ~1 second includes live rigs, tanks, shells/explosions, meshes, active meshes, materials, bones/skeletons, textures, animation groups, vertices, active indices, particles and engine draw calls. Explosions are meshes, not particle systems; zero particles is correct.
- Headless Chrome is automated real WebGL rendering, not a manual interactive GUI playtest. `--enable-unsafe-swiftshader` permits fallback but **the reported renderer is NVIDIA hardware ANGLE D3D11**, not SwiftShader. These results are specific to this headless machine and quality; no software-renderer result is presented as representative hardware.

## Browser gameplay evidence

### Actual measurement environment

- CPU: Intel Core i5-12400F, 12 logical processors exposed to Chrome.
- RAM: 34,185,895,936 bytes reported by Node OS API (~31.84 GiB usable); not an invented installed-DIMM capacity.
- OS: Windows 11 Pro, win32 x64, release 10.0.26200.
- Chrome: 157.0.8103.52, **headless**. User agent identifies HeadlessChrome.
- WebGL2: `WebGL 2.0 (OpenGL ES 3.0 Chromium)`.
- Renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 (0x00001F08) Direct3D11 vs_5_0 ps_5_0, D3D11)`; vendor `Google Inc. (NVIDIA)`.
- Windows driver: 32.0.16.1088. CIM `AdapterRAM=4293918720` is retained verbatim in environment evidence, **not interpreted as reliable physical VRAM capacity** (that legacy field can truncate/misreport).
- Benchmark backbuffer: 1920x1080, DPR 1, scaling 1, antialias on; standard existing material/light quality, no added shadows or post-processing.

`cp09/gameplay.json` contains browser version, actual state snapshots/event IDs, input locations, restart censuses and errors. Screenshots: `deployment.png`, `combat.png`, `win.png`, `resize-zoom.png`, `no-defense.png` in `cp09/`.

| Check | Actual result |
| --- | --- |
| Real canvas world picking | PASS: world (4.5,1.5) builds tower at cell (4,1), money 300→200; real 2x2 footprint |
| Deploy visible | PASS automation sample: qualifying intermediate progress sampled and pause applied **atomically in the same browser callback**, screenshot retained; fixed tank location |
| Pause | PASS: canvas screenshots byte-identical across >400ms RAF wait; wave-start input while paused leaves phase preparing |
| Full defended prototype | PASS: both waves, won at tick 131, durability 10, money 275; one fixed tank |
| Shell / splash | PASS: logged Impact hit IDs [2,4], then [6,7,8]; screenshot shows actual creatures and blast; event stream retained |
| 2x | Exercised through actual game clock, not extra dispatch/altered combat rules; deterministic 1x/2x regression is automated-test evidence, not an unrun second visual comparison |
| Five restarts | PASS bounded scene census: each ready one-tank paused state has meshes/geometries 109, materials 9, textures 2, vertices 2616, active indices 3924; no monotonic count growth. No creatures spawned in these five matched samples; CP08 owns stronger rig-specific disposal checks |
| Resize / zoom | Exercised at 1280x720 via viewport resize and real mouse wheel; canvas matched 1280x720; screenshot and no page errors |
| HUD click-through | Pause/start HUD button causes no extra build; not an exhaustive test of every overlay region |
| Full loss | **FAIL**: no-defense run instead won, durability 5. Loss unreachable with unchanged prototype content |
| Manual GUI play / visual approval | NOT RUN: headless browser automation and screenshots only; not represented as human play |

No production M1 code or CP08 script was changed. Atomic qualifying sample/pause pattern is used in the CP09 gameplay runner; historical CP08 degraded-evidence race is not silently rewritten.

## Automated checks

- `npm run typecheck`: PASS (strict TypeScript; includes `src/bench/runtime.ts`).
- `npm run test -- --run`: PASS, **133 tests / 18 files**.
- `npm run build`: PASS; existing large-chunk warning remains (main bundle ~1.62MB minified). Not a render/performance gate proof.

Captured command outputs are `cp09/typecheck.txt`, `cp09/tests.txt`, `cp09/build.txt`. The Vitest pass is the existing 133-test regression suite; this task adds browser evidence harnesses, not invented additional test coverage.

All six raw trials are now complete and recomputed by `node src/bench/summarize.mjs`. Sixth replacement contains 2000 frames across 60022.6ms; its metadata confirms the same NVIDIA hardware renderer and 1920x1080/DPR1 render target. No samples from interrupted trials were included.

## Performance: FAIL on completed trials

| Speed / trial | Frames | Mean FPS | p50 ms | p95 ms | p99 ms | >100 ms intervals | Sim steps | Total sim ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1x / 1 | 2095 | 34.89 | 27.80 | 35.20 | 43.50 | 0 | 1802 | 430.40 |
| 1x / 2 | 2105 | 35.05 | 27.30 | 34.60 | 62.90 | 0 | 1802 | 420.50 |
| 1x / 3 | 2114 | 35.21 | 27.40 | 34.90 | 45.80 | 0 | 1801 | 403.90 |
| 2x / 1 | 2133 | 35.53 | 27.60 | 33.10 | 37.80 | 0 | 3602 | 738.80 |
| 2x / 2 | 2137 | 35.60 | 27.60 | 32.60 | 37.10 | 0 | 3602 | 726.60 |
| 2x / 3 (replacement) | 2000 | 33.31 | 28.40 | 39.50 | 66.00 | 0 | 3603 | 786.70 |

Every row above fails mean FPS, p95 and p99; none has a >100ms interval. Each lasted 60005–60029ms after warmup. Mean sim cost per step by row: 0.239 / 0.233 / 0.224 / 0.205 / 0.202 / 0.218ms. Frame-batched per-step p95 is 0.40ms at 1x, 0.35ms at 2x. Max RAF interval across all six trials is 79.1ms. The observed sim cost is small relative to the frame interval; the workload submits over 4300 draw calls per frame. That is a measured optimization lead, not a profiler-proven sole cause. No silent merge/removal of refined creature geometry, skeleton count reduction or quality reduction was performed to get a pass.

Final six-trial resource envelope: exactly 100 enemies/rigs/skeletons, 3200 bones, 20 tanks, 700 animation groups, 13 materials and 102 textures; meshes/active meshes 4426–4452, draw calls 4326–4352, geometries 564–590, vertices 128426–132716, active indices 176184–197880, shells 4–28, explosion meshes 4–14, particles 0. Every trial passes the analyzer's workload census check (>=50 census samples, all with >=100 enemies/rigs/skeletons, >=3200 bones, >=20 tanks, and observed shells/explosions). Screenshots show heavy overlap of the real creatures near the spawn point and opaque blast occlusion; they do **not** show 100 individually readable silhouettes. The submitted mesh/draw counts are actual, not an assertion of 100 independently visible silhouettes.

Budget conclusion: current full workload of ~4.4k scene meshes / ~4.3k draw calls / 3200 bones is **not a qualified 60-FPS budget** on this machine. Preserve this envelope as a failed baseline. No safe passing mesh/material/bone/effect ceiling has been established; inventing one from failed data would be misleading. M1 requires a legitimate optimization and new measurements, or explicit user-approved target/config revision, before performance PASS.

## Gate disposition

| Documented M1 item | Status | Reason |
| --- | --- | --- |
| Automated | PASS | Typecheck, 133 tests / 18 files, build; captured outputs |
| Browser gameplay | FAIL | Defended win and operational checks collected, but full loss impossible in unchanged prototype |
| Asset | PASS prerequisite supplied | CP08 independent provenance/rig/failure-path PASS supplied by assigning session; CP09 uses actual refined asset, not a fresh independent art approval |
| Stress workload / environment | Collected, with limitations | Real 100 rigs and 20 tanks, active effects, actual 1080p hardware-backed headless WebGL2; clustered/occluded crowd disclosed |
| Performance thresholds | FAIL | Completed trials miss all three frame-rate/percentile thresholds; no passing budget established |
| Restart resource trend | PASS bounded observation | Five matched scene censuses identical; not exhaustive heap/VRAM analysis |
| Overall M1 / authorization for CP10 | **NOT PASS / STOP** | Loss and performance failures remain; no M2 work |

### Measurement caveats

This run measures the Vite development module path, not production-bundle startup. Raw RAF intervals include browser/OS scheduling and other machine activity, not only game code. No GPU timestamp query, CPU utilization profiler or game-vs-OS long-task attribution was collected. A frame over 100ms is conservatively reported, not automatically labeled a proven game-caused spike. Typecheck/test/build log-capture commands also ran while the background benchmark was in progress; those external processes are a potential source of contention. Any failed threshold is reported as failed rather than discounted. For qualification, rerun in an otherwise idle, interactive target environment as needed; do not subtract external overhead or change thresholds in post-processing.

Frame interval in a row ends at that row's RAF entry, while CPU sim/render cost in that same row is work submitted after entry. Thus a long interval cannot be attributed by directly comparing only the same row's cost. The preceding row, OS scheduling and GPU scheduling also matter. `analysis.json` retains every >100ms row without deleting outliers. Percentiles use nearest rank `ceil(n*p)-1`; mean FPS is 1000 divided by mean measured RAF interval (not mean of per-frame instantaneous FPS). Sim per-step p95 is computed from batched frame sim cost / step count for frames with steps, not claimed to be separately instrumented individual tick p95.

The resource envelope is observed range at ~1Hz censuses, not an asserted absolute peak between samples or a proven safe future budget. Texture counts are Babylon texture objects (including rig/bone textures where present), not a measured byte allocation. Scene vertex totals count mesh submissions/shared geometry use, not unique storage bytes. Stable restart object counts are not a heap/VRAM leak proof.
