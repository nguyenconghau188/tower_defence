# CP-16 — M2 gate verification (2026-11-12)

## Overall: INDEPENDENT REVIEW PASS — M2 GATE PASSED (2026-11-12)

Independent review (`9router/ag/gemini-4-argon-medium`) verified scope boundaries (stopped at M2), `npm.cmd run typecheck`, `299 tests / 28 files`, `npm.cmd run build`, port 3000 cleanup, full playthrough logs/durations, browser automation checks, and 6-trial 1080p benchmark evidence with caveats disclosed below. Work stops at M2.

## Reproduce / actual commands

From `D:\tower_defence`:

```powershell
npm.cmd run test -- --run src/data/level1.playthrough.test.ts
npm.cmd run dev -- --host 127.0.0.1
node src/bench/gameplay-m2.mjs
node src/bench/run.mjs --m2
node src/bench/summarize.mjs --m2 --out=plan/evidence/cp16
# Stop the owned Vite process; verify Get-NetTCPConnection -LocalPort 3000 -State Listen returns none.
npm.cmd run typecheck
npm.cmd run test -- --run
npm.cmd run build
```

Final automated commands executed sequentially after Chrome closed and Vite stopped; logs `cp16/{typecheck,tests,build}.txt`: **PASS**, exits **0 / 0 / 0**, **299 tests / 28 files**. Existing >500 kB production chunk warning remains (main ~1.67 MB minified). Earlier JSON test diagnostics (`vitest.json`) record a superseded 297/298 result: hidden effect templates were initially pickable; corrected without changing the existing contract test. Final test text is authoritative. No tests/builds ran concurrently with final timing trials.

## Configuration — PASS

Existing content/contract tests retained: seven tower IDs `gatling,tank,missile,pulse,railgun,flame,laser`, each levels 1/2/3; seven enemies `swarm,runner,beast,armored,regenerator,electricResistant,splitter`; splitter children reuse swarm (zero child bounty), no eighth enemy. Exactly 30 valid waves and gradual introductions (`pulse` w4, `missile` w6 — adjusted post-gate from w7 to counter `armored` introduced at w6, `flame` w10, `rail` w13, `laser` w16; `cp16/gameplay.json` predates this w7→w6 adjustment while `typecheck`, `299 tests / 28 files`, `build`, and `cp16/playthroughs.json` were re-verified after the change). General validator not weakened. `prototypeConfig`, `coreTowers`, `coreEnemies`, `allTowers`, `allEnemies` unchanged.

Balance changes exclusively in `level1Config`: all authored spawn offsets multiplied by 3.2 and rounded to integer ticks; Level-1 armored copy has HP 1000 / armor 100 instead of 300 / 18. Economy, prices, starting money 300, base durability 20, enemy counts and introductions unchanged. Longer attacks have quiet gaps; this is sparse sustained pacing, not added intermission time. The opening wave is still accessible for upgrades (98 money for gatling L2), with later armor forcing specialized damage.

## Full deterministic playthroughs — PASS within tested policies

`src/data/level1.playthrough.test.ts` calls **createSimulation(level1Config, seed)** from tick 0, dispatches legal commands, drains each step, automatically starts the next wave without waiting, and records every exact command with `beforeTick` and result. Raw `cp16/playthroughs.json` includes per-wave economy/durability and cumulative active ticks, final layouts, role sets, level transitions, sales and escaped waves. No injected money/HP/unlocks, altered sim speed, fabricated terminal state, or spawn-table duration estimate.

Active combat ticks count a step if phase before OR after is combat, including start and terminal combat steps; preparing/intermission command ticks and all player wait/pause excluded. One step = 1/30 second; these are accelerated headless deterministic **1× simulation-time** runs, not 52 minutes of real-time human/browser play.

| Run / seed | Outcome | Waves completed | Active ticks | Active 1× min | Money | Durability | Built / upgraded / sold |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| A / 1601 | won | 30 | 50,278 | **27.932** | 6273 | 4 | 17 / 34 / 1 |
| B / 1602 | won | 30 | 43,190 | **23.994** | 5250 | 8 | 17 / 34 / 1 |
| Gatling only / 1603 | lost, wave 30 | 29 | 44,352 | 24.640 | 8490 | 0 | 16 / 32 / 1 |
| Tank only / 1603 | lost, wave 7 | 6 | 8,403 | 4.668 | 93 | 0 | 8 / 1 / 0 |
| Pulse only / 1603 | lost, wave 2 | 1 | 2,096 | 1.164 | 300 | 0 | 0 / 0 / 0 |

**A**: gatling + pulse + flame + railgun + laser killbox, prioritized cells (3,4), (5,6), (8,4), (10,3), (11,6). **B**: gatling opening support followed by tank + missile + pulse + railgun + laser artillery/AP, prioritized cells (5,4), (7,5), (10,3), (10,6), (2,4); explicitly saves during w4–6. Layouts/footprints/role mixes and command logs genuinely differ. Both build only after unlock, upgrade 1→2→3 during combat, sell in wave 18, blacklist the retired cell and build replacements elsewhere. All 30 waves end and MatchEnded occurs once. A has little durability margin and requires careful placement; not a claim that every mixed layout wins.

**Baseline measured before tuning:** A won 14,883 ticks / 8.268 min, B won 12,813 / 7.118 min, gatling-only and tank-only also won with durability 20. Baseline command output `cp16-baseline.txt` retained; baseline numerical summaries recorded here (initial raw playthrough file was replaced during tuning). Several failed tuning probes occurred before final assertions passed; no failed run is presented as a win.

**No universal tower dominance — PASS, bounded evidence:** gatling-only fully upgraded policy eventually leaks five armored units (w29–30); tank-only fails early armored waves (w6–7); pulse cannot even be built before unlock, so its Level-1 failure alone is NOT role evidence. Additional `cp16/pulse-counter.json` runs a clearly labeled isolated fixture with pulse unlocked, 1650 budget, five pulse towers and affordable upgrades against 30 actual Level-1 armored enemies: loses. This fixture is not counted as a full Level-1 playthrough. An earlier electric-resistant-only pulse probe actually WON; slow resistance is not damage immunity and we do not claim otherwise. Specialized mechanics (regen/burn interruption, runner/missile tracking, rail piercing, electric slow resistance, splitter children/cleanup, laser lock/reset) retain their existing empirical deterministic regression coverage and appear in both full mixed runs. This does not prove every single-type strategy is impossible or exhaustively optimize every counter matchup: it demonstrates meaningful counters for these policies, not mathematical balance. Human balance/playtesting remains NOT RUN.

## Actual app browser M2 — PASS (automation scope)

`node src/bench/gameplay-m2.mjs`, actual main entry `http://127.0.0.1:3000/?cp16`, Chrome **157.0.8103.52**, headless, 1920×1080 DPR1. `?cp16` exposes development-only read/control/count inspection on the actual mounted game; does not replace config or sim. Raw `cp16/gameplay.json`; `hud.png`, `combat.png`, `resize-zoom.png`.

- Vietnamese HUD text captured: 0 / 30 waves; all seven palette entries; five locked conditions “Mở khóa ở đợt …”; wave-1 enemy breakdown (8 swarm/2 runner) and Vietnamese introduction notices.
- Build unlocked gatling, start wave 1, upgrade L1→L2 and sell while combat, rebuild at different cell, select actual 2× clock. Event IDs/ticks retained.
- Paused build/start/upgrade/sell all return null; immutable snapshot unchanged; world-only canvas screenshots byte-identical across 500 ms (HUD hidden only for frozen-world comparison).
- Resize 1280×720 verified actual canvas size and real wheel zoom exercised. Zero `pageerror`s.
- Five matched disposal cycles each first populate a combat scene with ≥2 real rigs, restart and compare ready paused baseline. Each census exactly **3 meshes, 23 materials, 2 textures, 0 skeletons, 0 animation groups, 3 geometries**; no object-count creep. Five cycles use an extra restart to establish each clean matched baseline (ten restart calls total). Stable objects are not a heap/VRAM byte leak proof.
- Controls exercised through real Game API, not every operation via mouse/HUD buttons. Existing pointer-isolation/picking tests retained; no new exhaustive mouse-click-through claim. Initial restart probe waited for two enemies near an actively firing gatling and timed out; corrected matched cycles use an undefended spawn, final script exit 0.
- Manual human play/visual approval **NOT RUN**. Full-level wins belong to the pure sim evidence above, not browser real-time full-level play.

## Heaviest M2 benchmark — final six trials PASS

Raw final `cp16/{1x,2x}-{1,2,3}.json`, screenshots, `environment.json`, `summary.json`, `analysis.json`. M1 `cp09/` and `cp09-opt/` untouched. Default M1 runner remains unchanged; `--m2` selects `?m2` workload and separate output.

**Environment:** Intel Core i5-12400F; 34,185,895,936 bytes RAM (~31.84 GiB usable); Windows 11 Pro 10.0.26200 x64; headless Chrome 157.0.8103.52; WebGL2 ANGLE NVIDIA GeForce RTX 2060 D3D11 hardware renderer (not SwiftShader), driver 32.0.16.1088. Actual backbuffer **1920×1080**, DPR1, hardware scaling1, antialias on. Full machine/browser/driver fields captured, legacy AdapterRAM not treated as reliable physical VRAM. No other heavy jobs intentionally launched while timing; no proof that every OS background process was idle.

**Workload exceeds M1:** retains all original **20 tank L1**; adds all seven types at levels 1,2,3 (**41 towers / 21 distinct variants**), all unlocked solely in stress fixture. **100 independently animated real shellbug-refined.glb swarm rigs** + five each of other six enemies = **130 enemies**, huge HP/slow travel to sustain six trials. Actual sim applies slow and burn, towers actively fire all seven effect families, fixed shells + homing missiles tracked. Range40 stress override, not Level-1 balance. Clustered lane/overlap disclosed, not 130 individually readable silhouettes. All census samples validate 21 variants, seven enemy types, active statuses; each trial observes all seven effect name families. 15s real warmup + ≥60s measurement each, three trials at 1× then three at 2× in continuous scene, no sample trimming/replacements.

| Speed/trial | Frames | Mean FPS ≥58 | p50 ms | p95 ≤20 | p99 ≤33.3 | max ms | >100ms | Verdict |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1×/1 | 5359 | 89.29 | 10.4 | 14.5 | 18.8 | 22.6 | 0 | PASS |
| 1×/2 | 5297 | 88.25 | 10.6 | 14.8 | 18.8 | 31.2 | 0 | PASS |
| 1×/3 | 5009 | 83.45 | 11.3 | 16.5 | 20.6 | 36.5 | 0 | PASS |
| 2×/1 | 4822 | 80.34 | 12.2 | 16.3 | 20.5 | 30.1 | 0 | PASS |
| 2×/2 | 4844 | 80.71 | 12.2 | 16.1 | 20.1 | 29.8 | 0 | PASS |
| 2×/3 | 4848 | 80.76 | 12.2 | 16.1 | 20.2 | 28.4 | 0 | PASS |

Census envelope: exactly **100 rigs/skeletons, 3200 bones, 700 animation groups, 130 enemies, 41 towers**, 41 materials, 102 textures; scene meshes 1262–1324 (eight hidden reusable effect templates), active meshes 1254–1316, geometries681–710, draw calls **1154–1216**, submitted vertices208980–219276, active indices586896–639666, gameplay projectiles5–34, explosion meshes69–89, active slow125–130 / burn130, particles0 (effects are meshes). Sim cost including snapshots0.675–0.767 ms/step; frame-batched p95 per-step ≤1.2ms. No GPU timestamp/profiler, not claimed GPU elapsed time. Headless RAF uncapped; >60 FPS is throughput, not display refresh.

### Failed attempts / legitimate optimization disclosure

**Important visual limitation from actual screenshot inspection:** the stress override range40 also makes pulse Impact radius40 under the existing radial weapon contract. Many overlapping giant yellow/orange impact spheres can fill essentially the entire screenshot (for example `cp16/2x-3.png`); this is not a readable combat scene. No rig was replaced/disabled and the measured active rig/bone/draw census remains real, but these screenshots cannot establish readable swarm silhouettes, final visual quality, or a spatially representative worst-case visible crowd. Independent review should assess this occlusion limitation; the timing PASS is strictly for this specified sustained, highly overlapping load, not proof of all distributed M2 scenes.

1. `cp16/initial/`: six original trials all failed p95, means47.21–66.07 FPS, p9521–28.2ms, no >100ms spikes.
2. `cp16/shared-geometry/`: first geometry-clone/material-freeze trials still failed (45.94–53.17 FPS). These measurements do not prove the optimization alone caused the later improvement; machine/runtime state varied.
3. `cp16/instancing-experiment/`: rejected experimental instancing generated Babylon warnings because per-instance visibility is ignored. Raw timing preserved **but invalid as visual/performance qualification**. Instancing removed completely; independent mesh clones restored, preserving fades. Warning spam likely caused contention in that rejected run; no such warnings are used as evidence of a passing renderer.
4. Final clean-browser six-trial clone run above passes. Real optimization is sharing identical vertex/index geometry and freezing immutable materials, not lowering rig count, geometry quality, status cues, effects, resolution or tower load. Each effect retains its own transform/visibility/lifetime and color; templates non-pickable, hidden and disposed. Existing contract tests all pass. Final non-pickable template flag correction changes picking only, not measured draw workload.

## Status / handoff / remaining limits

| Item | Status |
| --- | --- |
| Automated + exact 7/7 ×3 / 30-wave validation | PASS |
| Two distinct legal complete Level-1 strategies + active20–30min | PASS |
| Gradual unlock / combat upgrades / sale+different-cell replacement | PASS |
| Tactical differentiation / tested monocultures | PASS bounded policies, not exhaustive balance proof |
| Browser Vietnamese HUD / combat controls / pause /2× /resize/zoom | PASS automation scope |
| Five matched populated-scene restart/disposal censuses | PASS bounded object-count observation |
| Heavier1080p six-trial thresholds / real animated rigs | PASS final valid run |
| Manual human play and final visual/asset approval | NOT RUN |
| M3 saves/localStorage/checkpoints/campaign/levels2–5 | NOT IMPLEMENTED — deliberately out of scope |
| Overall M2 | **IMPLEMENTED — PENDING INDEPENDENT REVIEW** |

**Temporary assets:** swarm uses the CC0 **shellbug-refined.glb** (32 bones / four skinned meshes / seven clips), provenance retained from M1. The **six other enemy types and seven weapon effects use temporary Babylon procedural/color silhouettes**; no claim of seven final animated enemy assets or production VFX. No assets/dependencies purchased, replaced or downloaded here. No persistence, checkpoint or campaign APIs added.

Final server cleanup: stopped owned Vite PID11784, verified zero TCP listeners on port3000; browser processes closed via runner `finally`. No quota/token error or model fallback occurred. Independent reviewer must inspect evidence, balance fragility (A durability4), sparse pacing and temporary visuals before deciding M2 disposition.
