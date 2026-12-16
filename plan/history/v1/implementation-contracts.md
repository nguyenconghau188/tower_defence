> **Tư liệu v1 · Tháng 11/2026**. Xem [tài liệu hiện hành](../../implementation-contracts.md) trước khi làm việc.

# Implementation contracts — CP-01

> **CP-01 DONE — 2026-11-11.** Contract triển khai ngay CP-02 → CP-16 theo [routing table](code-power-implementation.md); không thêm vòng lập kế hoạch hay gate. Chỉ M1 rồi M2/màn 1; gate M1 và M2 giữ nguyên. Các sketch dưới đây là API đích, không phải code đã triển khai. Chỉ số cân bằng vẫn là dữ liệu nháp.

## 1. File và chiều phụ thuộc

```text
package.json                 # CP-02, npm; có package-lock.json
tsconfig.json                # strict, ES2022, module ESNext/Bundler, noEmit
vite.config.ts
vitest.config.ts              # mặc định environment: node
index.html                   # lang="vi", canvas + vùng HUD
src/main.ts                  # entry; CP-02 chỉ shell, CP-06 nối app/game
src/main.test.ts             # CP-02 smoke, không import DOM entry
src/style.css                # CSS nền, canvas và overlay
src/sim/
  types.ts config.ts simulation.ts clock.ts  # CP-03
  grid.ts path.ts waves.ts enemies.ts economy.ts  # CP-04
  towers.ts targeting.ts projectiles.ts damage.ts # CP-05
  status.ts weapons/*        # CP-10–12
  commands.ts                # CP-13 tách xử lý command nếu cần
  *.test.ts                  # test bên cạnh module; weapons/*.test.ts tương tự
src/data/
  prototype.ts               # CP-03–05
  towers.ts enemies.ts       # CP-11–13
  introductions.ts level1.ts # CP-14
src/app/game.ts              # CP-06, owner vòng đời trận
src/view/
  scene.ts camera.ts input.ts world.ts tankView.ts # CP-06
  creatureView.ts            # CP-08
  towerView.ts weaponEffects.ts # CP-13/15
src/ui/hud.ts strings.ts hud.css # CP-07
src/bench/*                  # CP-09
public/assets/creatures/*    # CP-08
assets/manifest.json assets/licenses/* # CP-08
plan/evidence/*              # CP-08/09/16
```

- `sim` chỉ import `sim`; không Babylon, DOM, loader, `Date.now`, `performance.now`, `Math.random` hay timers. `clock.ts` là thuật toán thuần nhận elapsed từ app, không tự đọc clock.
- `data` import type từ `sim`; không import renderer. `app` nối `data + sim + view + ui`. `view/ui` đọc DTO, callback; không giữ tham chiếu state nội bộ hoặc import simulation instance toàn cục.
- Không tạo sẵn module rỗng cho task sau. Test integration đặt cạnh owner (`src/app/game.test.ts`, `src/view/input.test.ts`, `src/ui/hud.test.ts`) khi task tương ứng tới.

### Bàn giao trực tiếp CP-02

- Tạo đúng 8 file đầu trong cây trên **và** `package-lock.json`; có thể thêm `tsconfig.node.json` nếu chọn tách cấu hình tooling. Không tạo sim/app/view/ui hoặc nội dung game ở CP-02.
- Runtime: `@babylonjs/core`, `@babylonjs/loaders`; dev: `typescript`, `vite`, `vitest`, `@types/node`. ESM (`"type": "module"`), không React/physics/ECS/backend. Cài phiên bản tương thích thực tế và khóa bằng npm lockfile; không ép số phiên bản suy đoán.
- `main.ts` import `style.css`, gắn canvas `#game-canvas` và HUD `#hud-root` trong `#app`; hiện shell tiếng Việt, không giả lập gameplay. CP-06 mới tạo scene/camera/app. Không import entry DOM trong Node smoke.
- `main.test.ts` dùng `describe/it/expect` import từ Vitest, smoke tối thiểu kiểm chứng runner hoạt động; ghi rõ chưa test gameplay. Không bật `passWithNoTests` để che thiếu test.
- Scripts bắt buộc: `dev: vite`, `typecheck: tsc --noEmit -p tsconfig.json`, `test: vitest`, `build: vite build`. Nếu tách tsconfig, `typecheck` phải kiểm cả source và tooling. Include `src`, `vite.config.ts`, `vitest.config.ts`; `strict: true`, lib ES2022/DOM, Vite client types, không cần global Vitest types.
- Thực chạy `npm install`, `npm run typecheck`, `npm run test -- --run`, `npm run build`; thử `npm run dev` và ghi URL/kết quả thật. Không gọi build là bằng chứng chơi game, animation hay FPS. Không cần vòng duyệt kiến trúc bổ sung trước CP-03.

## 2. API mô phỏng và command

```ts
// src/sim/types.ts — mọi DTO readonly đệ quy, không Map/Set public.
type DeepReadonly<T> = T extends object
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;
type EntityId = number; // số nguyên tăng, thứ tự số; không tái dùng trong trận
type RequestId = string;
type TowerType = 'gatling' | 'tank' | 'missile' | 'pulse'
  | 'railgun' | 'flame' | 'laser';
type EnemyType = 'swarm' | 'runner' | 'beast' | 'armored'
  | 'regenerator' | 'electricResistant' | 'splitter';
type Level = 1 | 2 | 3;
type Phase = 'preparing' | 'combat' | 'intermission' | 'won' | 'lost';
type VecXZ = Readonly<{ x: number; z: number }>;
type Cell = Readonly<{ x: number; z: number }>; // nguyên, góc footprint
type Command =
  | Readonly<{ type: 'BuildTower'; requestId: RequestId; towerType: TowerType; cell: Cell }>
  | Readonly<{ type: 'StartWave'; requestId: RequestId }>
  | Readonly<{ type: 'UpgradeTower'; requestId: RequestId; towerId: EntityId }>
  | Readonly<{ type: 'SellTower'; requestId: RequestId; towerId: EntityId }>;
type RejectReason = 'INVALID_PHASE' | 'OUT_OF_BOUNDS' | 'BLOCKED_CELL'
  | 'OCCUPIED' | 'INSUFFICIENT_FUNDS' | 'UNKNOWN_TYPE' | 'LOCKED'
  | 'NOT_FOUND' | 'MAX_LEVEL' | 'UNSUPPORTED_COMMAND' | 'DUPLICATE_REQUEST';
type CommandResult = Readonly<
  { requestId: RequestId; tick: number } & (
    | { accepted: true; entityId?: EntityId }
    | { accepted: false; reason: RejectReason }
  )
>;
interface Simulation {
  dispatch(command: Command): void;
  step(): readonly CommandResult[];
  snapshot(): SimSnapshot;
  drainEvents(): readonly SimEvent[];
}
// src/sim/simulation.ts
declare function createSimulation(config: GameConfig, seed: number): Simulation;
```

- `dispatch` sao chép command vào FIFO; **chưa đổi gameplay**, không trả accepted sớm. `step()` tăng tick rồi xử lý batch FIFO đã có đầu tick, trả đúng một result/request nhận trong batch. App chuyển results tới HUD ngay sau step; không có hàng đợi result ẩn cần polling.
- Request ID duy nhất trong một trận (kể cả StartWave). Giữ tập đã xử lý: request trùng trả `DUPLICATE_REQUEST`, không lặp giao dịch/event. App gắn epoch trận vào request ID để callback cũ không đụng trận mới. Đây không phải API network/replay/save.
- Sim kiểm trạng thái, loại, giới thiệu, toàn footprint, occupancy và tiền trước commit nguyên tử. Hai lệnh xây tranh một ô xử lý FIFO; lệnh sau thấy state đã commit. UI không tự trừ/cộng tiền. M1 trả `UNSUPPORTED_COMMAND` cho upgrade/sell; M2 thực hiện ở CP-13.
- Xây được ở preparing/combat/intermission; StartWave chỉ ở preparing/intermission khi còn wave. Terminal từ chối mọi command. App chặn phát command thay đổi trận khi pause; pause/speed không thuộc sim. Query preview thuần dùng cùng predicate với commit, **không bảo đảm** lệnh sau đó sẽ được nhận.
- `createSimulation` validate rồi sao chép config; config lỗi ném lỗi chứa đường dẫn field, không tạo trận nửa chừng. Seed là uint32; nếu cần RNG dùng PRNG nội bộ có test, không random ẩn. Chưa cần RNG nếu prototype hoàn toàn định trước.

Query xây tại `src/sim/grid.ts` (CP-04): `queryBuild(config: GameConfig, snapshot: SimSnapshot, towerType: TowerType, cell: Cell): BuildPreview`, với `BuildPreview = DeepReadonly<{ cells: Cell[]; cost: number; verdict: { accepted: true } | { accepted: false; reason: RejectReason } }>` và `cost=0` nếu loại không tồn tại. Command handler gọi cùng predicate/validator này trên read model hiện tại trước commit; không nhân đôi luật trong UI. `worldToCell(grid: GameConfig['grid'], point: VecXZ): Cell` và `cellToWorld(grid: GameConfig['grid'], cell: Cell): VecXZ` cũng export từ module này.

## 3. Dữ liệu và snapshot

Schema tối thiểu tại `src/sim/config.ts` (tất cả readonly đệ quy):

```ts
interface Footprint { readonly width: number; readonly depth: number }
interface TankStats {
  readonly damage: number; readonly range: number;
  readonly cooldownTicks: number; readonly shellSpeed: number;
  readonly blastRadius: number; readonly deployTicks: number;
}
interface TowerDefinition {
  readonly type: TowerType; readonly footprint: Footprint;
  readonly unlockWave: number; // wave kế tiếp, 1-based; mở từ lúc chuẩn bị wave đó
  readonly levels: readonly Readonly<{
    level: Level; cost: number; refund: number; stats: TankStats;
  }>[]; // M1 chỉ tank/cấp 1; CP-10 mở rộng stats bằng union theo weapon
}
interface EnemyDefinition {
  readonly type: EnemyType; readonly maxHp: number;
  readonly speed: number; readonly bounty: number; readonly leakDamage: number;
}
interface SpawnDefinition {
  readonly atTick: number; readonly enemyType: EnemyType; // offset từ đầu wave
}
interface GameConfig {
  readonly id: string;
  readonly grid: Readonly<{
    origin: VecXZ; width: number; depth: number;
    pathCells: readonly Cell[]; blockedCells: readonly Cell[];
  }>;
  readonly path: readonly VecXZ[];
  readonly towers: readonly TowerDefinition[];
  readonly enemies: readonly EnemyDefinition[];
  readonly waves: readonly Readonly<{ spawns: readonly SpawnDefinition[] }>[];
  readonly startingMoney: number; readonly baseDurability: number;
}
```

- Một ô = 1 world unit; cell `(x,z)` chiếm `[origin.x+x, +1) × [origin.z+z, +1)`. `worldToCell(grid, point): Cell` dùng floor; `cellToWorld` trả tâm ô; tâm tháp là tâm footprint. Babylon Y chỉ trình diễn. Input gọi cùng `worldToCell` trong `sim/grid.ts`, không viết công thức riêng.
- Path polyline không có đoạn dài 0; distance dọc path tăng từ 0 tới tổng chiều dài; interpolation vị trí/hướng tại đoạn. Validation kiểm ô đường phủ đường gameplay và toàn footprint xây không chồng đường/blocked/ngoài map. Blocked có thể dùng cho trang trí, không đổi tuyến.
- Validation: mọi số hữu hạn; money/cost/refund/bounty là nguyên không âm; durability/hp/speed/shellSpeed/range/cooldown > 0; deployTicks/spawn.atTick nguyên không âm, footprint/grid nguyên dương; blastRadius không âm. ID/type/level không trùng, tham chiếu tồn tại, thứ tự spawn không giảm, số wave > 0. Spawn cùng tick giữ thứ tự khai báo. Không hardcode 30 wave hoặc đủ 7/7 trong validator prototype; content tests CP-14/16 kiểm riêng.
- Các duration cấu hình bằng tick; chuyển giây một lần bằng `ceil(seconds / SIM_DT)`, không cộng trừ thời gian thực trong sim. CP-10 mở rộng armor/status/weapon bằng discriminated union, không giả định TankStats dùng cho cả 7 vũ khí.

```ts
interface TowerSnapshot {
  readonly id: EntityId; readonly towerType: TowerType; readonly level: Level;
  readonly cell: Cell; readonly position: VecXZ; readonly footprint: Footprint;
  readonly state: 'deploying' | 'ready'; readonly deployProgress: number; // 0..1
  readonly cooldownTicks: number; readonly targetId: EntityId | null;
  readonly aimPoint: VecXZ | null;
}
interface EnemySnapshot {
  readonly id: EntityId; readonly enemyType: EnemyType;
  readonly position: VecXZ; readonly direction: VecXZ; readonly pathDistance: number;
  readonly hp: number; readonly maxHp: number;
}
interface ProjectileSnapshot {
  readonly id: EntityId; readonly kind: 'shell'; readonly sourceTowerId: EntityId;
  readonly position: VecXZ; readonly impactPoint: VecXZ;
  readonly flightProgress: number; // 0..1; CP-10 mở union missile/khác
}
type SimSnapshot = DeepReadonly<{
  tick: number; phase: Phase; money: number; baseDurability: number;
  wave: { current: number; completed: number; total: number;
    elapsedTicks: number; pendingSpawns: number; next: number | null };
  towers: TowerSnapshot[]; enemies: EnemySnapshot[]; projectiles: ProjectileSnapshot[];
}>;
```

`current=0` trước wave 1, sau đó giữ số wave bắt đầu gần nhất; `next=current+1` nếu chưa vượt total, ngược lại null; terminal luôn next=null. HUD lấy preview từ config `waves[next-1]`; StartWave dùng next ở preparing/intermission. Quyền dùng tháp xét current khi combat, completed+1 khi preparing/intermission; unlockWave không thu hồi quyền đã mở. Mảng entity sắp theo ID số tăng. Snapshot copy dữ liệu, không chứa state object/array dùng lại; deep-freeze ít nhất trong test/dev, luôn bảo đảm snapshot cũ không đổi sau step/dispatch/drain. Không cần clone nhiều lần mỗi render frame: cache snapshot bất biến tới mutation/step kế tiếp. Không public Map, mesh, class state, callback hoặc getter gây mutation.

## 4. Tick, phase và clock

`SIM_DT = 1 / 30`. Snapshot ban đầu tick 0. Mỗi `step()` không terminal chuyển `t → t+1` theo đúng thứ tự:

1. Nhận batch command FIFO, validate/commit và ghi result/event. StartWave đặt combat, elapsed wave = 0; spawn offset 0 được chạy ngay tick này.
2. Spawn mọi entry `atTick <= elapsedTicks`, theo thứ tự khai báo; cấp ID từ một counter entity dùng chung.
3. Di chuyển địch `speed * SIM_DT` theo path; địch tới cuối **thoát trước khi targeting**, bị loại ngay, trừ độ bền và phát EnemyEscaped một lần. Nếu durability về 0, chuyển lost/phát MatchEnded và bỏ các stage chiến đấu còn lại tick này.
4. Deploy/cooldown theo tick, chọn mục tiêu và bắn theo tower ID. Tháp xây ở tick B với deploy D sẵn sàng khi `tick >= B+D` (D=0 sẵn sàng ngay). Cooldown dùng nextFireTick; sau bắn ở F, sớm nhất F+cooldownTicks. Không bắn bù nhiều phát vì FPS chậm.
5. Tiến đạn theo projectile ID; đạn mới bắn cũng tiến một bước ngay tick đó. Đến điểm nổ thì damage các enemy sống trong khoảng cách XZ `<= blastRadius`, ID tăng, mỗi ID tối đa một lần/impact. Chốt death, thưởng và loại enemy ngay khi hp <= 0 trước projectile tiếp theo. Split M2 được CP-10/12 định nghĩa/test tại stage này, trước kiểm kết wave; không dùng callback animation.
6. Nếu combat, hết lịch spawn + không enemy + không đạn gameplay: phát WaveEnded, tăng completed, vào intermission hoặc won + MatchEnded. Tăng elapsedTicks nếu wave vẫn đang combat. Thua ưu tiên hơn thắng. Không auto-start wave kế.

Target mặc định: pathDistance lớn nhất trong range (khoảng cách XZ, biên inclusive), hòa thì ID nhỏ hơn. Mọi iteration ảnh hưởng kết quả dùng ID/order đã khóa, không dựa thứ tự Map do renderer tạo. Damage, tốc độ, cooldown chỉ theo sim-time. Tank shell chụp **điểm địch hiện tại lúc bắn**, không dẫn bắn/bám mục tiêu; giữ điểm đó dù địch chết/thoát. Lưu damage/radius/speed tại lúc bắn, không đọc lại tower khi đạn nổ; bán/nâng tháp sau đó không đổi đạn đã bay. Footprint không đổi khi deploy/nâng cấp. Không thêm vùng mù, cap mục tiêu hoặc falloff chưa được duyệt.

Preparing/intermission vẫn tick để command và deploy hoạt động; không có spawn/chọn mục tiêu khi ngoài combat. Terminal `step()` không tăng tick, chỉ trả rejection cho batch command đang nhận, không phát lại event terminal.

```ts
// src/sim/clock.ts — API thuần, app cấp elapsedSeconds không âm/hữu hạn
interface ClockFrame { readonly steps: number; readonly alpha: number }
interface FixedClock {
  advance(elapsedSeconds: number): ClockFrame;
  setPaused(paused: boolean): void;
  setSpeed(speed: 1 | 2): void;
  discardBacklog(): void; // chỉ xóa accumulator, giữ pause/speed
  reset(): void; // xóa accumulator; reset mặc định pause=false, speed=1
}
declare function createClock(): FixedClock;
```

Accumulator += `min(elapsedSeconds, 0.25) * speed`; tối đa 8 step/frame, bỏ phần backlog nguyên tick vượt giới hạn, giữ phần lẻ; alpha trong `[0,1)`. Đây là chống spiral, không bỏ tick bên trong sim. Pause trả 0 step và app giữ hình nội suy hiện tại; chuyển pause/resume xóa accumulator, reset mốc RAF ở app. Khi tab hidden ngừng advance; khi visible gọi discardBacklog và reset mốc RAF, giữ lựa chọn pause/speed, không đưa elapsed ẩn vào trận. Test clock 1×/2× dùng elapsed nhỏ, không vượt catch-up cap; so cùng **số tick**, không đòi bù thời gian tab ngủ.

## 5. Locked M2 combat/status/projectile contracts — CP-10

**INDEPENDENT REVIEW PASS — 2026-11-12**, confirmed by incoming CP-11 handoff (151 tests / 19 files). Shared pure rules only in CP-10; CP-11 integration is recorded below. Not CP-12 7/7, split runtime, upgrades, or M2 gate. `prototypeConfig` and its tuning are unchanged. All durations below are integer sim ticks, not render frames.

### 5.1 Combat and status rules (locked)

- **Damage:** `effectiveArmor = armor * (1 - armorPierce)`; `actual = min(base, max(base - effectiveArmor, base * minDamageRatio, minDamage))` for positive base, otherwise zero. Defaults: armor/pierce/floors = 0. Armor is flat nonnegative, pierce and ratio are `[0,1]`; no rounding. Optional `minDamage: 1` supplies an absolute floor, bounded by base (a fractional attack is never amplified). Zero armor gives exactly base damage, preserving M1. `damageEnemy` records `lastDamageTick` only for actual positive damage; fully blocked hits do not interrupt regen. Electric damage uses the same damage function and does **not** consult `slowResist`. Burn ticks also use armor with default zero pierce/floors.
- **Slow:** `factor` is movement multiplier, 0 = stopped, 1 = unchanged. Resistance `r` transforms it to `1-(1-factor)*(1-r)` and duration to `ceil(durationTicks*(1-r))`. At r=1 no slow is applied; damage remains unaffected. One slot per enemy: lowest active factor wins, expiry becomes max(old expiry, application tick + effective duration), including weaker refresh. Never multiply/add factors. Active for `tick < expiresTick`; after expiry a new slow starts fresh. Repeated applications can sustain a slow only while attacks continue; there are no permanent stacks.
- **Burn:** one slot per enemy. Initial first tick is application tick + interval. Tick damage is strongest active burn damage; refresh extends expiry by max(old expiry, application tick + duration), preserves the existing interval and next due tick (cannot postpone DoT by repeated application). A new slot after expiry adopts the new cadence. Due ticks satisfy `tick === nextTick && tick <= expiresTick`; advance by interval after damage. First tick is never immediate. No per-source stacking, no render-time delta. `advanceStatus` must run once at every successive combat tick.
- **Regen:** `regenRate` is HP/second, healing per tick = rate × `SIM_DT`; optional delay defaults to 0. Heal when alive, current tick differs from last damage tick, and `tick-lastDamageTick >= regenDelayTicks`; cap at maxHp. No resurrection. No damage yet uses tick 0 as baseline (spawn starts full). Both direct damage and burn update the same timer. Burn runs before regen, so due damage prevents same-tick healing even for zero delay.
- **Tick extension:** after command/spawn, advance enemy statuses in numeric ID order, settle burn deaths/bounty immediately, then move survivors with active slow. Movement/leak/loss still precede tower fire. Tower direct attacks (CP-11/12) settle deaths before subsequent attacks; projectiles then settle in ID order. Status applied during weapon fire first affects movement next tick. Existing M1 deploy/cooldown/fixed-shell/completion order is unchanged. Expired status metadata may remain in immutable DTOs but is inactive by tick predicate.
- **Shell/AoE:** existing tank shell fixed aim/travelTicks unchanged. Damage, speed, radius, pierce and floors are copied at fire time. Radius is inclusive Euclidean XZ distance; unique live ID hit once, hit/death processing ID ascending; dead enemies excluded. One shared death settlement path grants bounty once.
- **Homing missile:** `createHomingMissile` copies fire-time payload and target position/ID. Each `advanceHomingMissile` observes the living target at its current position and moves at speed × `SIM_DT`, without overshoot. When the target first disappears, escapes, or has hp<=0, loss is **permanent**: retain last observed position, never reacquire or switch IDs, fly there and detonate once even if no enemies remain. Distance <= one step (including zero distance) detonates that tick. Detonated state is idempotent and must be removed by the owner after one AoE impact; no separate lifetime timeout is needed on bounded paths with positive speed. CP-11 wires projectile array/snapshot/event handling; current public projectile DTO remains M1 shell-only rather than falsely exposing unwired missiles.
- **Rail/line:** heading is normalized; zero heading hits none. Enemy gameplay geometry is a point. Project onto finite segment from origin along heading through range; include projection `[0,range]` and perpendicular distance `<= width/2` (width is full width, default 0). Unique live IDs ordered by projected distance then ID; optional positive integer pierce limit truncates that order, no damage falloff. `lineDamage` returns damaged enemies in this order; owner merges and settles deaths before another attack.
- **Flame/cone:** normalize nonzero heading, test XZ distance <= range and dot/distance >= cos(halfAngle), halfAngle in radians `[0,PI]`. Origin is included; zero heading hits none. Unique live IDs ascending. `coneDamage` applies direct armor-aware damage then burn to survivors, at most once/ID. Dead direct-hit targets do not receive burn. Owner merges results and settles deaths.
- **Laser:** `advanceLaser` called every combat tick with locked/selected target or null. Alive/in-range (inclusive) same target on consecutive ticks increments lock ticks. First tick multiplier = 1; `1+(maxMultiplier-1)*min(1,(ticks-1)/rampTicks)` thereafter. Damage is bounded at configured max, ramp is linear; cooldown gaps must not advance lock unless owner continues calling each tick. Null/dead/out-of-range immediately clears lock and yields multiplier 0; switch or nonconsecutive tick restarts at 1. CP-12 owns continuous target selection and per-tick damage application; helper has no hidden target selection.
- **Schema readiness:** optional enemy armor/slowResist/regenRate/regenDelayTicks, damage pierce/floors, and discriminated `stats.weapon` payload are runtime validated with field paths. Legacy TankStats fields remain required for M1 compatibility; `weapon` omission means legacy shell. Full per-weapon unit definitions/dispatch are deliberately CP-11/12, not implied by accepting a payload. Validate every numeric field finite/nonnegative, ratios within `[0,1]`, positive integer durations/cadence/pierce limits, laser maxMultiplier>=1, halfAngle<=PI.
- **Split:** optional `{enemyType,count}` requires an existing type and positive safe integer count. Reject self-references and cycles of any length, even in unused content. CP-10 validates only: no children are spawned yet. CP-12 must wire children at parent's pathDistance/position with fresh IDs, settle parent bounty once, count children for completion, and apply each child's own bounty/leak exactly once; intended content splitter→swarm yields one generation. Acyclic chains are schema-valid, not automatically authored content.

### CP-11 implementation and CP-12 handoff (2026-11-12)

- **IMPLEMENTED — PENDING INDEPENDENT REVIEW.** Core level-1 exports `coreTowers` and `coreEnemies` in `src/data/{towers,enemies}.ts` define exactly gatling/tank/missile/pulse and swarm/runner/beast/armored. Tuning is draft; prototype config is unchanged. No level 2/3, upgrade/sell, CP-12 unit content, renderer/UI, dependencies or assets changed.
- `src/sim/weapons/index.ts` dispatches `stats.weapon.kind` (omission remains legacy shell). Pure handlers return a shell, missile, or instant hit list. Simulation owns cooldown/entity IDs/events, merges hits, removes deaths and awards bounty before the next tower or projectile. Direct/pulse ShotFired and immediate Impact share a unique attack ID but do not leave a flying projectile. Pulse triggers when a target enters range; center is tower position and radius is range, inclusive. Electric damage is armor-aware, independent of slow resistance; strongest slow wins and weaker applications refresh expiry, not stacks.
- Private flying projectiles are one ID-ordered tagged shell/missile array, not separate weapon buckets. M1 shell snapshot fields/values remain unchanged. Public `ProjectileSnapshot` is a discriminated union: shell retains M1 fields; missile adds `kind: 'missile'`, `targetId`, `lostTarget` with common position/impactPoint/flightProgress. Missile progress is travelled/(travelled + current remaining distance), bounded 0..1, not a promised monotonic flight-time fraction when target moves. Fire-time payload is copied; missing/dead/escaped target permanently freezes last observed impactPoint. One Impact per detonation then immediate removal. Radius >0 is one unique-live-ID AoE; radius 0 hits only tracked living target, or inclusive point geometry at fallback after loss. Outstanding missiles block wave end even with no enemies.
- **Actual checks:** `npm.cmd run typecheck` PASS (0 errors); `npm.cmd run test -- --run` PASS **183 tests / 22 files** (151 baseline retained, 32 added); `npm.cmd run build` PASS (Vite 8.3.8, 1143 modules, existing >500 kB chunk warning). Initial checks caught test literal typing, a nested-import boundary assertion that only allowed flat `./` imports, and exact float comparison; corrected and reran all checks. Boundary now resolves each relative dependency and enforces containment in sim, including nested handlers. No browser/asset/FPS checks run; no M2 gate claim.
- **Coverage:** all 16 tower/enemy pairings validate, fire and deterministically terminate; gatling cadence and heavy armor mitigation; copied shell/missile payloads; homing moving runner and armor pierce; killed/escaped target permanent fallback, radius 0/positive single detonation, last projectile completion blocking; immediate death/bounty before next tower/projectile; mixed shell/missile ID ordering; pulse inclusive radial geometry, strongest/refresh/expiry and slow resistance independent from electric damage; 1×/2× identical pulse tick traces.
- **CP-12 next (only after independent CP-11 review):** add line/cone/laser dispatch handlers using `lineDamage`, `coneDamage`, `advanceLaser`; explicitly call continuous laser lock update every combat tick including null/out-of-range/gaps, with per-tower private lock reset semantics. Unsupported line/cone/laser currently throw at dispatch rather than silently firing a shell. Wire split children through the common death path before later attacks/completion: fresh IDs, parent pathDistance/position, each child's own HP/bounty/leak, parent reward once, no duplicate settlement. New status/split iteration must preserve numeric ID ordering. Add regenerator/electricResistant/splitter and railgun/flame/laser data (levels 1 only until CP-13); verify burn cadence+refresh/damage tick, regen interruption, slow resistance not electric damage immunity, laser reset and one-generation splitter→swarm completion/rewards/leaks. Keep `prototypeConfig`, default shell and all 183 tests passing; do not expand CP-13 upgrades/full levels or CP-14 waves.

### CP-12 implementation and CP-13 handoff (2026-11-12)

- **IMPLEMENTED — PENDING INDEPENDENT REVIEW.** Incoming CP-11 independent review PASS: 183 tests / 22 files. `allTowers` / `allEnemies` now expose exactly seven types at level 1; `coreTowers`, `coreEnemies`, `prototypeConfig` and their tuning remain unchanged. Existing schema ID **`electricResistant`** is retained consistently (no additional alias/eighth type). Cone payload uses the established `halfAngle` field, in radians. Draft stats are not a balance gate.
- **Weapons:** rail uses shared finite-line geometry (full width, projected-distance/ID order, unique live IDs, optional pierce limit, no falloff). Flame uses shared inclusive cone geometry, direct damage and one refreshable burn slot for survivors. Laser state lives only in a private per-tower map; `advanceLaserLock` aliases the existing pure `advanceLaser` rule. Owner advances it once every tick, independently of cooldown, with null for no eligible target; C=1 and C>1 both ramp correctly. End-of-combat-stage death reconciliation clears locks/aim immediately if a later attack kills the target, without advancing a surviving lock twice. Immutable tower `targetId`/`aimPoint` expose targeting, not lock state.
- **Common death lifecycle:** status, instant, shell and homing deaths all call one ID-idempotent settlement function. Parent bounty is emitted/credited once; children are created before later attacks and completion. `spawnEnemy` marks generation 0; only generation 0 may split, regardless of schema-valid acyclic chains. Children have generation 1, fresh shared-counter IDs, full child-type HP/armor/resistance, exact copied parent pathDistance/position/direction, and no inherited damage/status. Children spawned during the status stage start movement/status advancement next tick (no extra movement on their birth tick); later towers/projectiles can hit them immediately. Collections are restored to numeric ID order after settlement.
- **Child economy:** optional `splitOnDeath.childBounty` is a finite safe nonnegative integer, defaults to **0**; optional `childLeakDamage` is finite nonnegative and defaults to the child definition's leakDamage. These values are copied to per-instance readonly enemy DTO fields (`bounty`, `leakDamage`) and used on settlement/escape, including valid explicit zero. Authored splitter→3 swarm uses bounty 0 / leak 1 per child; parent bounty 20 / leak 3. Children never split and cannot farm repeated rewards. Validator still accepts acyclic split references but rejects cycles; runtime enforces the stronger one-generation rule.
- **Checks actually run:** `npm.cmd run typecheck` PASS; `npm.cmd run test -- --run` PASS **254 tests / 22 files**, retaining all 183 baseline tests; `npm.cmd run build` PASS (existing large-chunk warning). Coverage adds 49 deterministic full-roster pairings, rail width/limit/unique order/pierce, cone/burn refresh and 1×/2× traces, laser C=1/C=3 ramp plus runtime death/switch/out-of-range reset, regen delay/direct/burn interruption/cap, resistant pulse damage/slow, all seven weapon death routes plus burn split route, child leak/completion/rewards and same-tick child deaths. No browser/asset/FPS checks run; no M2 gate claim.
- **CP-13 next, after independent CP-12 review:** add atomic UpgradeTower/SellTower, levels 1–3 for all seven towers, config prices/refunds, max-level/no-double-sale/economy tests and permitted presentation modules. Preserve core/prototype compatibility, fixed footprint/deployment contract, shared split economy and ID ordering. Laser private lock must be explicitly handled on upgrade/sale (no stale map entries); do not make its ramp depend on firing cadence. Flying shell/missile payloads remain fire-time copies through upgrades/sales. Existing commands remain unsupported until CP-13. Do not add CP-14 30-wave level1 content here; `allTowers` currently intentionally contains only one level per type. No dependencies, assets, `src/view/` or `src/ui/` changed in CP-12.

### CP-13 implementation and CP-14 handoff (2026-11-12)

- **IMPLEMENTED — PENDING INDEPENDENT REVIEW.** Incoming CP-12 independent review PASS (254 tests / 22 files). Only CP-13 implemented; no CP-14 introductions/30-wave level, CP-15 panels/weapon effects, dependencies or assets added. No M2 gate claim.
- **Transaction API:** existing UpgradeTower/SellTower union now executes FIFO through the same global request deduplication and terminal rejection as build/start. `src/sim/commands.ts` exports pure `queryUpgrade(config,snapshot,towerId)` → `{cost,nextLevel,verdict}` and `querySell(...)` → `{refund,verdict}`. Previews share commit validation but do not reserve money/state; duplicate detection belongs to the owner, not previews. Unknown tower → NOT_FOUND, missing next level → MAX_LEVEL, insufficient funds → INSUFFICIENT_FUNDS. No new RejectReason or strings required.
- **Economy/data:** next level's `cost` is an incremental upgrade price, current level's `refund` is the absolute total sale amount (not a rate, not added to previous refunds). Existing config validation already rejects nonfinite/negative/fractional/unsafe costs/refunds; added contiguous-level validation. `allTowers` contains exactly seven towers × levels 1/2/3 with distinct costs/refunds/stats and weapon-specific improvements. `coreTowers` and `prototypeConfig` remain level-1 compatible and unchanged. Draft tuning only.
- **Lifecycle:** upgrade preserves cell/position/footprint, builtTick and nextFireTick. Deploy progress is monotonic (including ready=1) even if a configured next level has a longer deploy duration; no backwards completed deployment. Laser lock is explicitly deleted on upgrade, so the next eligible combat tick starts at base multiplier. Sale deletes tower, private timing and laser map entry; occupancy is derived from current towers and is immediately available to later FIFO builds. Neither operation mutates flying shells/missiles: their fire-time damage/radius/speed/pierce stay copied. Events: TowerUpgraded `{towerId,towerType,level,cost}` and TowerSold `{towerId,towerType,level,position,refund}`, with existing immutable IDs/ticks.
- **Presentation/app:** new towerView composes tankView unchanged for tracks/body/four supports/turret/recoil, adds reactive armor then auxiliary launchers. Other roles use distinct barrel clusters/ammo, launcher pods, mast/coils, rails/capacitors, nozzle/fuel tanks, emitter/fins/power cells. Levels add modules, not uniform scale. World keeps its compatible `tanks` map name but renders every role; replaces/disposes the old rig on level/type change and removes sold rigs. World owns shared materials, rigs own nodes/meshes. `GameControls.upgradeTower/sellTower` use epoch guards and pause-blocked dispatch; inspection clears only when the tower actually disappears after accepted sale. Restart disposes the old scene/rigs and invalidates old callbacks. Existing HUD unchanged apart from adding new controls to test mocks.
- **Actual checks:** `npm.cmd run typecheck` **PASS**; `npm.cmd run test -- --run` **PASS: 281 tests / 24 files**; `npm.cmd run build` **PASS**, Vite 8.3.8, 1151 modules, existing >500 kB chunk warning. All 254 prior test cases retained; the obsolete full-roster `levels.length === 1` assertion was updated to 3 while preserving core/prototype and exact level-1 weapon tests. Added 27 tests including seven-role transactions, FIFO/rejections/duplicates/terminal phases, costs/refunds/config gaps, deploy monotonicity, laser reset/sale/rebuild, shell+missile payloads across upgrade/sale, 1×/2× replay, 21 NullEngine variants, module replacement/no leaks/shared material ownership, sale/dispose and guarded app restart. Initial typecheck exposed literal tuple compatibility and new control test-mock requirements; fixed before the final successful checks. Browser visual quality/gameplay/FPS **NOT RUN**; NullEngine is resource/lifecycle evidence only.
- **CP-14 next, only after independent CP-13 review:** implement `src/data/introductions.ts`, `src/data/level1.ts` and content tests using existing GameConfig schema. Author exactly 30 waves with valid references and gradual tower/enemy introductions; derive wave previews from config. All seven tower IDs/three levels and seven enemy IDs are available from allTowers/allEnemies; retain existing `electricResistant` ID, single-generation split rules and configured child bounty/leak semantics. Existing `unlockWave` already governs build availability, so author per-level copies instead of mutating core/prototype exports. Do not hardcode 30-wave requirements into general validateConfig or change prototypeConfig. No campaign/more maps/save; no CP-15 panels or weaponEffects. Introduction schema beyond unlockWave is CP-14's data responsibility. Draft content is not balanced/playthrough/FPS evidence.

### CP-14 implementation and CP-15 handoff (2026-11-12)

- **IMPLEMENTED — PENDING INDEPENDENT REVIEW.** Incoming CP-13 independent review PASS (281 tests / 24 files). Only CP-14 implemented (`src/data/introductions.ts`, `src/data/level1.ts`, `src/data/introductions.test.ts`, `src/data/level1.test.ts`); no levels 2–5, campaign/unlocks, localStorage/checkpoints, CP-15 HUD panels, or `weaponEffects.ts` added. No M2 gate claim.
- **Gradual introduction schedule (`src/data/introductions.ts`):** `LEVEL1_INTRODUCTIONS` covers all 7 towers (`gatling` w1, `tank` w1, `pulse` w4, `missile` w6 [updated post-M2-gate from w7 to match `armored` at w6], `flame` w10, `railgun` w13, `laser` w16) and all 7 enemies (`swarm` w1, `runner` w1, `beast` w3, `armored` w6, `regenerator` w9, `electricResistant` w12, `splitter` w15) with Vietnamese names, tactical roles/traits, and counter notes. Exports pure, readonly helpers: `applyTowerUnlocks(towers, schedule)`, `getAvailableWave(snapshot)`, `getTowerLockInfo(config, snapshot, towerType)`, `getWavePreview(config, waveNumber)`, and `getWaveIntroductions(schedule, waveNumber)`.
- **Level 1 config (`src/data/level1.ts`):** `level1Config` defines a 16×10 mining outpost (`origin: {x:0, z:0}`), 30-unit winding route (31 `pathCells`, 13 `blockedCells` for rock/outpost obstacles, multiple 1×1 and 2×2 build pockets) framing cleanly in `src/view/camera.ts` and `src/view/world.ts`. Uses cloned `allTowers` (with `applyTowerUnlocks`) and cloned `allEnemies`, `startingMoney: 300`, `baseDurability: 20`, and **30 waves** with light/heavy pacing and escalating mixed formations (wave 30 includes all 7 enemy types). Initial authored content pending CP-16 playthrough balancing. `validateConfig(level1Config)` passes without weakening general validation. `prototypeConfig`, `coreTowers`, `coreEnemies`, `allTowers`, and `allEnemies` remain completely unmutated.
- **Actual checks:** `npm.cmd run typecheck` **PASS** (0 errors); `npm.cmd run test -- --run` **PASS: 291 tests / 26 files** (all 281 baseline tests retained + 10 new content tests); `npm.cmd run build` **PASS** (Vite 8.3.8, 1151 modules, existing >500 kB chunk warning). Browser gameplay/FPS **NOT RUN**.
- **CP-15 next, only after independent CP-14 review:** bind `level1Config` / `LEVEL1_INTRODUCTIONS` and pure helpers (`getWavePreview`, `getWaveIntroductions`, `getTowerLockInfo`) into `src/ui/**` (Vietnamese build menu for 7 towers, upgrade/sell/stats panel, upcoming wave preview, unlock/introduction notices) and add `src/view/weaponEffects.ts` + `src/view/creatureView.ts` / `towerView.ts` visual differentiation for the 7 roles without changing sim rules or claiming final 7/7 assets.

### CP-15 implementation and CP-16 handoff (2026-11-12)

- **IMPLEMENTED — PENDING INDEPENDENT REVIEW.** Incoming CP-14 independent review PASS (291 tests / 26 files). Only CP-15 implemented (`src/main.ts`, `src/app/game.ts`, `src/ui/{strings,hud}.ts`, `src/ui/hud.css`, `src/view/{weaponEffects,towerView,creatureView,world}.ts`, and presentation/UI tests); no `src/sim/**` rules modified, no M3 saves/checkpoints/campaign/levels 2–5, and no claim that 7 final GLB assets exist.
- **Entry & App (`src/main.ts`, `src/app/game.ts`):** `createGame` retains `options.config ?? prototypeConfig` default for all existing prototype tests/benchmarks, while `src/main.ts` mounts `level1Config` + `mountHud(..., level1Config)`. Initial `selectedTower` at startup and `restart()` picks `'tank'` if unlocked at wave 1, else the first wave-1 unlocked tower (fallback `null`).
- **Vietnamese M2 HUD (`src/ui/{strings,hud}.ts`, `src/ui/hud.css`):** Backward-compatible with `prototypeConfig`. For M2/Level 1: 7-tower build palette with Vietnamese names, level-1 cost, footprint (`1×1` / `2×2`), tactical role summary, and wave-lock state via `getTowerLockInfo`; inspected tower readout with role-specific weapon traits + `queryUpgrade` / `querySell` buttons + Vietnamese feedback for `TowerBuilt` / `TowerUpgraded` / `TowerSold` / `StartWave` and all `RejectReason`s; grouped upcoming wave enemy breakdown via `getWavePreview` and wave-introduction notices via `getWaveIntroductions(LEVEL1_INTRODUCTIONS, ...)`. All existing pointer isolation, focus trap, `inert` modal, and creature asset status notices preserved.
- **7-Role Weapon Effects & Visuals (`src/view/{weaponEffects,towerView,creatureView,world}.ts`):** `weaponEffects.ts` drives sim-clock-only effects for all 7 roles (`gatling` tracer, `tank` muzzle + AoE blast, `missile` exhaust + pierce burst, `pulse` expanding cyan shockwave ring, `railgun` piercing electromagnetic line, `flame` cone burst, and `laser` continuous focusing magenta beam that thickens while locked and vanishes immediately on target loss/sale/dispose). `towerView.ts` adds shared role-colored accent materials (keeping `tank` L1 mesh count unchanged for `view.test.ts`). `creatureView.ts` keeps `swarm` on the real CC0 `shellbug-refined.glb` rig (4 merged meshes / 32 bones / 7 clips) and renders the 6 non-swarm enemies with distinct **temporary non-final role silhouettes/colors** plus `slow`/`burn` status cues, cleanly disposed on removal/`dispose()`.
- **Actual checks:** `npm.cmd run typecheck` **PASS** (0 errors); `npm.cmd run test -- --run` **PASS: 297 tests / 27 files** (all 291 baseline tests retained + 6 new M2 HUD, weaponEffects, and 7-enemy creatureView tests); `npm.cmd run build` **PASS** (Vite 8.3.8, 1158 modules, existing >500 kB chunk warning). Browser gameplay/FPS **NOT RUN**; no M2 gate claim.
- **CP-16 next, only after independent CP-15 review:** execute full M2 gate verification (`plan/evidence/m2-gate.md`): validate 7/7 × 3 levels & 30 waves, run 1× full-level playthroughs with at least two distinct tower layouts (logging commands/seeds, win/loss, economy/durability, and active playtime vs 20–30 min target), test all special roles/upgrades/sales/wave previews/introductions, re-run CP-09 performance benchmark under heaviest M2 enemy/effect load, and tune `level1Config` / unit data only within M2 scope if needed.

### CP-16 M2 gate handoff (2026-11-12)

- Incoming CP-15 **INDEPENDENT REVIEW PASS** (297 tests / 27 files). CP-16 **IMPLEMENTED — PENDING INDEPENDENT REVIEW** (299 tests / 28 files). Full evidence: [evidence/m2-gate.md](../../evidence/m2-gate.md). No M2 PASS declaration.
- Level-1-only tuning: spawn offsets ×3.2 rounded to ticks; armored HP 1000 / armor 100 in detached Level-1 config. 30 waves/introduction schedule/prices/base durability preserved. `prototypeConfig`, `coreTowers`, `coreEnemies`, `allTowers`, `allEnemies` untouched. No sim combat rules changed.
- Actual deterministic full runs: A seed 1601 won in 50,278 active ticks / 27.932 min, money 6273 / durability 4; B seed 1602 won in 43,190 ticks / 23.994 min, money 5250 / durability 8. Each built 17, upgraded 34, sold 1 and relocated; raw exact command/result logs retained. Monoculture checks are bounded policies, not proof of optimal balance.
- Renderer effects share immutable geometry via independent mesh clones; immutable materials frozen. Per-effect shape/color/visibility/lifetime preserved, hidden non-pickable templates disposed. Rejected instancing experiment ignored per-instance visibility; its archived measurements are invalid visual evidence, NOT used for final gate.
- `--m2` benchmark retains all 20 M1 tanks and adds 21 M2 variants, 100 real rigs + 30 other enemies, active statuses and all seven effect families. M1 defaults/reproducibility preserved. Final six valid trials pass locked thresholds; five post-combat disposal censuses stable; browser uses actual app/dev-only inspection boundary. Manual human play NOT RUN.
- STOP at M2: six enemy types/seven weapon effects remain temporary procedural assets; swarm uses CC0 Shell Bug. No saves/localStorage/checkpoints/campaign/levels 2–5. Port 3000 stopped, zero listeners.

### 5.2 Event, renderer và lifecycle (existing M1 contract)

**CP-10 actual checks:** `npm.cmd run typecheck` PASS (0 errors); `npm.cmd run test -- --run` PASS **151 tests / 19 files** (all 137 pre-existing tests retained); `npm.cmd run build` PASS (Vite 8.3.8, existing >500 kB chunk warning). No dependencies, prototype content, renderer or UI changed. Browser/asset/FPS checks NOT RUN for this headless task; no M2 gate or independent review claim.

**CP-11 handoff:** consume `damageEnemy`/`splashDamage`, `applySlow` and homing helpers; add actual gatling/tank/missile/pulse data and weapon dispatch, preserving default shell behavior. Wire homing into private projectile state plus public snapshot/events and wave-completion counts; remove a detonated missile after exactly one splash. Every weapon must pass current tick into damage, merge shared helper results and settle death before the next attack. CP-12 consumes line/cone/laser helpers and adds split runtime; CP-10 has no new unit data or automatic M2 weapon dispatch. `combat.ts` is a small shared pure damage+geometry composition module, not a unit-content implementation.

```ts
type EventPayload =
  | { type: 'TowerBuilt'; towerId: EntityId; towerType: TowerType; position: VecXZ }
  | { type: 'ShotFired'; towerId: EntityId; projectileId: EntityId;
      from: VecXZ; impactPoint: VecXZ }
  | { type: 'Impact'; projectileId: EntityId; position: VecXZ;
      radius: number; hitEnemyIds: readonly EntityId[] }
  | { type: 'EnemyDied'; enemyId: EntityId; enemyType: EnemyType;
      position: VecXZ; bounty: number }
  | { type: 'EnemyEscaped'; enemyId: EntityId; position: VecXZ; leakDamage: number }
  | { type: 'WaveEnded'; wave: number }
  | { type: 'MatchEnded'; outcome: 'won' | 'lost' };
type SimEvent = DeepReadonly<{ id: number; tick: number } & EventPayload>;
```

- Event ID tăng từ 1 riêng mỗi simulation, không dùng chung entity counter. `drainEvents()` lấy và xóa FIFO; lần hai trả `[]`. Payload copy bất biến đủ tạo effect/death view khi entity đã bị xóa. CP-13 thêm TowerUpgraded/TowerSold nếu cần, không thay luật combat ở UI.
- App là **một consumer** drain duy nhất, fan-out batch tới view/UI/bench. Drain sau **từng step**, gom theo thứ tự cho frame nhiều tick; không chỉ giữ event tick cuối. Event/effect được định danh bằng `(matchEpoch, event.id)` để restart không nhầm ID.
- View reconcile `entity ID → mesh/rig`, nhận previous/current snapshots và clock alpha. Nội suy vị trí entity có ở cả hai; entity mới không nội suy từ gốc, entity mất chỉ giữ visual chết bằng event. Effect quá hạn tick được bỏ/fast-forward theo sim-time, không gây damage. Deploy từ progress; recoil/explosion từ event. Không đợi animation-end để đổi state, thưởng hay kết wave.
- `createGame({ canvas, hudRoot }): { restart(): void; dispose(): void }` tại `src/app/game.ts` (CP-06). App sở hữu engine/scene, clock, sim, RAF/render callback, input, HUD và match epoch. `restart` hủy owner trận cũ rồi tạo sim tick 0, clock 1×/không pause, reset selection/preview, snapshots/event queues. Có thể giữ engine nếu dispose đầy đủ scene/resource theo trận.
- Mỗi adapter cung cấp `dispose(): void` idempotent. Gỡ observer, resize/pointer/keyboard/listener, render loop/RAF, animation group, mesh và material owned; asset dùng chung có owner rõ, không dispose nhầm tài nguyên còn dùng. Async loader callback kiểm epoch/disposed trước gắn scene, giải phóng kết quả muộn. Không để old HUD callback dispatch vào sim mới.
- Frame: đo elapsed ở app → clock → lặp step/drain/snapshot → render nội suy + HUD results/read model. Renderer không gọi dispatch từ animation hoặc render reconciliation. Input callback mới phát intent qua app. Pause đóng băng cả rig/effect/recoil liên quan trận, không chỉ sim; camera/UI vẫn dùng được. HUD `pointer-events` đúng vùng và input kiểm target để không click xuyên.
- Camera orthographic chéo cố định, zoom clamp, không rotate/pan. Kiểm WebGL2 và hiện lỗi tiếng Việt nếu thiếu. `strings.ts` ánh xạ toàn bộ reason code và nhãn; không đưa enum/lỗi tiếng Anh thẳng cho người chơi.
- `assetId` chỉ thuộc registry presentation nối enemyType/towerType với file/clip, không nằm trong luật damage. Manifest CP-08 ghi assetId, local file, source URL, author, license + file bằng chứng, downloadedAt, actual clips, transforms/export và attribution. Không tạo license/clip giả định ở scaffold.

## 6. Test tối thiểu và trạng thái bàn giao

Không tạo gate mới; tests là acceptance của các CP đã có:

| Task | Contract test bắt buộc khi tới task |
| --- | --- |
| CP-02 | Vitest Node smoke thật; typecheck cả source/tooling; production build; dev server khởi động. |
| CP-03 | Config lỗi (NaN, âm, ID/ref sai, path lỗi); tick 0/phase; snapshot cũ không đổi và không sửa được state qua DTO; cùng seed + command log `{beforeTick, command}` cho snapshot/events/results bằng nhau; clock pause/1×/2×/cap/reset; tạo sim mới reset sạch. |
| CP-04 | Preview/commit cùng luật; ngoài map/path/blocked/footprint/occupancy/thiếu tiền không đổi kinh tế; FIFO/duplicate request; spawn đúng offset/order, đi qua nhiều waypoint; leak/bounty đúng một lần; wave không kết khi còn spawn/enemy/projectile; win/loss chỉ phát một lần. |
| CP-05 | Deploy ở B+D, cooldown boundary, target gần thoát/tie ID; shell đích cố định khi target chết/di chuyển; radius boundary, AoE nhiều địch không trùng, hai shell không thưởng kép; projectile giữ stats lúc bắn; combat kết khi shell cuối xong. |
| CP-06/07 | App step nhiều tick không mất event; input world→cell sau zoom/resize; HUD không click xuyên, pause chặn command; dispose idempotent/restart không nhân listener, callback loader cũ không gắn vào trận mới; reason tiếng Việt. DOM/Babylon được stub ở biên khi headless, không coi stub là bằng chứng render. |
| CP-10–16 | Giáp/xuyên giáp, slow mạnh nhất + refresh/kháng điện, burn/regen, missile mất target, rail xuyên, laser reset, split một thế hệ + thưởng/leak con; nâng/bán nguyên tử, max cấp, footprint/deploy; đúng 7/7 × 3 cấp, đúng 30 wave và references/lịch giới thiệu. CP-10 chốt công thức trước thêm vũ khí, không hoãn M1 vì contract M2 chưa triển khai. |

So tốc độ theo cùng tick: chạy command log ở các nhịp render khác nhau/1×/2×, thu snapshot + event + result, assert bằng nhau; không dùng timeout hoặc thời gian thật trong sim tests. Fixture wave nhỏ để test terminal nhanh, không cần chạy 30 wave cho mọi unit test. Test boundary import có thể quét `src/sim` để chặn browser/Babylon/clock hệ thống. Browser gameplay/asset/FPS chỉ kết luận từ bằng chứng ở CP-09/16 theo gate gốc.

### Kết quả CP-01 thực tế

- **PASS:** đọc 4 tài liệu hiện có trong `plan/`, kiểm workspace chỉ có `plan/`, tìm `**/AGENTS.md` không thấy; khóa API/types, thứ tự tick, command/result, snapshot, event/lifecycle, file ownership và test contract như trên.
- **File đổi:** thêm `plan/implementation-contracts.md`; cập nhật trạng thái CP-01 và routing theo yêu cầu người dùng trong `plan/code-power-implementation.md`. GPT implementer CP-03–06, CP-08–13, CP-16 dùng `9router/cx/gpt-6.1-sol#medium`; planner/reviewer và CP-01 kiến trúc giữ `#high`; Gemini không đổi. Đây là đổi routing tương lai, không khẳng định backend hiện tại đã chuyển.
- **Lệnh shell/npm thực chạy:** không có (task tài liệu, chưa có `package.json`). Typecheck, Vitest, build, dev/browser, asset và benchmark: **NOT RUN**, không suy là PASS. Không thêm code, dependency hay asset.
- **Tiếp theo:** CP-02 triển khai theo §1.

### Kết quả CP-02 thực tế

- **PASS:** khởi tạo scaffold tối thiểu chuẩn strict ESM, không thừa module gameplay hay framework ngoài yêu cầu; shell tiếng Việt gắn canvas `#game-canvas` và HUD `#hud-root` trong `#app`.
- **File đổi / tạo:**
  - `package.json`, `package-lock.json`: dependencies `@babylonjs/core`, `@babylonjs/loaders`; devDependencies `typescript`, `vite`, `vitest`, `@types/node`.
  - `tsconfig.json`: strict, ES2022, module Bundler/ESNext, noEmit, include `src` và tooling configs.
  - `vite.config.ts`, `vitest.config.ts`: runner Vitest môi trường Node.
  - `index.html`: `lang="vi"`, container `#app`, canvas `#game-canvas`, HUD `#hud-root`.
  - `src/main.ts`: khởi tạo DOM shell tiếng Việt, nạp `src/style.css`, không import gameplay giả lập.
  - `src/main.test.ts`: test runner smoke độc lập Node, khẳng định chưa test gameplay.
  - `src/style.css`: định kiểu nền, full-viewport canvas và HUD overlay.
  - `.gitignore`: bỏ qua `node_modules`, `dist`, `.vitest`, `coverage`, log.
- **Lệnh shell/npm thực chạy:**
  - `npm.cmd install`: cài đặt sạch sẽ, 0 lỗ hổng bảo mật.
  - `npm.cmd run typecheck`: `tsc --noEmit -p tsconfig.json` hoàn thành 0 lỗi.
  - `npm.cmd run test -- --run`: Vitest v5.1.0 (1 file, 2 test) PASS 100%.
  - `npm.cmd run build`: Vite v8.3.8 sinh bản build production sạch tại `dist/`.
  - `npm.cmd run dev`: dev server khởi động tại `http://localhost:3000/`, phản hồi HTTP 200 HTML và `/src/main.ts` đầy đủ; tiến trình kiểm tra xong đã dừng hoàn toàn (không lưu process rác).
- **Tiếp theo:** Bàn giao sang CP-03 (mô hình hóa `src/sim/{types,config,simulation,clock}.ts` và dữ liệu prototype). Model routing: GPT implementer medium (`9router/cx/gpt-6.1-sol#medium`), reviewer high (`9router/cx/gpt-6.1-sol#high`).

### Kết quả CP-03 thực tế

- **IMPLEMENTED & REVIEW FIX COMPLETED — 2026-11-11:** chỉ foundation headless, không nối DOM entry, không triển khai CP-04/05. Automated checks **PASS** (72 tests / 5 files); chưa khẳng định gameplay/terminal/event production hoàn chỉnh.
- **Auto-fix CP-03 review:**
  1. Helper `array()` từ chối mảng thưa (sparse array có lỗ hổng do `new Array(n)` hoặc index bị xóa) và báo lỗi field index chính xác (`${path}[${i}]: missing entry`), kiểm thử trên cả 8 danh mục mảng (`grid.pathCells`, `grid.blockedCells`, `path`, `towers`, `levels`, `enemies`, `waves`, `spawns`) và lỗ hổng ở index giữa.
  2. Giới hạn quét vạch lưới trong `validateConfig` theo khoảng tọa độ đoạn đường `[minCoord, maxCoord]` thay vì quét toàn bộ chiều rộng/chiều sâu grid (`0..size`). Bản đồ rộng `width=1e9` chạy tức thời; giữ nguyên tính đúng đắn bao phủ đường đi cho đường chéo (diagonals), đường biên (boundaries) và đoạn đi lùi (reverse).
- **File tạo / cập nhật:** `src/sim/types.ts` (locked DTO/command/result/event APIs và copy/freeze helper), `config.ts` (readonly schema + runtime validation có field path, bounds-limited grid crossing scan, sparse array rejection), `simulation.ts` (factory, copy config/command, FIFO batch, dedupe kể cả rejection, tick/snapshot/drain), `clock.ts` (30Hz, pause/1×/2×, elapsed clamp .25s, cap 8, bỏ whole backlog/giữ remainder, reset/discard), `src/data/prototype.ts` (draft tank level 1, swarm, 2 waves), `src/sim/{config,simulation,clock,boundary}.test.ts`.
- **Test thật:** 72 tests / 5 files; invalid root/nested data, NaN/âm/infinity/fraction, duplicate/type/level/reference, zero/uncovered path segment, spawn order; sparse array rejection trên mọi danh mục; wide-grid short-path regression; diagonal/reverse/boundary path coverage; preparing tick 0, queued results FIFO, duplicate IDs, snapshot/config isolation + deep freeze, clean new instance; cùng seed + beforeTick log cho snapshot/results/events bằng nhau ở 20/60/144 FPS và 1×/2×; clock boundaries/cap/pause/reset; scan production sim imports không browser/Babylon/system clock/random/timers.
- **Lệnh thực chạy:** `npm.cmd run typecheck` **PASS** (0 lỗi). `npm.cmd run test -- --run` **PASS** (72/72 tests). `npm.cmd run build` **PASS** (Vite 8.3.8). Không cài dependency mới. Browser/dev/assets/FPS **NOT RUN** ở task này; build vẫn là shell CP-02, không chứng minh gameplay.
- **Giải quyết tối thiểu ranh giới contract:** §2/§4 mô tả API đích CP-03–05, trong khi scope CP-03 cấm triển khai path/waves/economy/combat. Vì vậy mọi command mới hiện trả `UNSUPPORTED_COMMAND` tại step (request trùng trả `DUPLICATE_REQUEST`), không accept giả BuildTower/StartWave; phase giữ preparing, không tăng elapsed wave, không trừ tiền, không sinh entity/event. Không tự chuyển wave khi chưa có stages spawn/movement. Upgrade/Sell tiếp tục unsupported theo M1. Seed validate uint32, chưa cần PRNG vì không có quyết định random.
- **Handoff CP-04:** thay điểm reject BuildTower/StartWave trong `simulation.ts` bằng validator/query dùng chung + giao dịch nguyên tử; thêm state mutable riêng nội bộ, entity/event counters riêng bắt đầu 1, spawn/movement/economy/phase stages đúng §4; giữ cache snapshot deep-copied/frozen và invalidate sau mutation. Initial `pendingSpawns=0` vì chưa có wave active. `drainEvents` hiện lấy/xóa queue thật nhưng chưa có producer; chỉ test empty drain và helper payload isolation, **chưa** chứng minh nonempty drain-once/monotonic event IDs/win-loss once. CP-04 phải thêm các test đó cùng terminal/intermission; không expose state/test hooks để giả terminal. Command-copy test chứng minh requestId copy; cell-copy sẽ được kiểm chứng qua kết quả xây CP-04. CP-05 thêm deploy/target/shell/damage, không dùng renderer làm nguồn luật. Không tạo module rỗng cho task sau.

### Kết quả CP-04 thực tế

- **IMPLEMENTED — PENDING INDEPENDENT REVIEW — 2026-11-11.** Không đánh dấu milestone M1/M2 hay browser/assets/FPS PASS.
- **Files:** thêm `src/sim/{grid,path,waves,enemies,economy}.ts` và 5 test files tương ứng; cập nhật `src/sim/simulation.ts`, `simulation.test.ts`, trạng thái trong 2 tài liệu plan. Không đổi dependencies, public API/types hoặc prototype tuning.
- **Behavior:** BuildTower/StartWave giao dịch thật; preview/commit gọi cùng `queryBuild`; finite integral cells, toàn footprint/bounds/path/blocked/occupancy, unlock và funds; FIFO, dedupe kể cả rejected IDs, command cell copy; shared monotonic entity IDs và independent event IDs; spawn offset/order, waypoint movement, endpoint escapes/leak clamp, intermission/final win/loss-once. Cache snapshot detached/frozen, invalidate trên step và mỗi commit, dispatch/drain không đổi snapshot.
- **Automated:** `npm.cmd run typecheck` PASS; `npm.cmd run test -- --run` PASS **95 tests / 10 files**; `npm.cmd run build` PASS. Tests mới bao gồm nonempty drain-once/immutable payload, event/entity ID independence, geometry and money rejection regressions, multiple-waypoint movement trong cùng spawn tick, spawn offset N tại start tick + N, future schedule/entity/projectile completion predicate, natural escape win/loss, terminal frozen tick, no auto-start intermission. Giữ replay determinism 20/60/144 FPS và 1×/2×. Browser/dev/assets/FPS NOT RUN; build vẫn là shell.
- **CP-05 handoff:** `simulation.ts` có private mutable state và insertion point sau movement/leak/loss, trước completion. Thêm deploy tracking (`builtTick`, ready tại B+D) và nextFireTick trong private runtime state, không expose test hooks; snapshot tower khởi tạo deploying/progress=0 (D=0 ready) nhưng chưa tiến deployment. Thêm targeting/fire/projectile/damage stage đúng §4; share `entityId` cho shells, `emit` cho immutable events, invalidate cached snapshot khi mutation. `isWaveComplete` đã kiểm cả pending/enemies/projectiles; test predicate riêng cho projectile, integration shell-last cần CP-05. `awardBounty` đã có và unit-tested arithmetic nhưng **chưa có death producer**: CP-05 phải thưởng đúng một lần khi remove dead enemy trước projectile kế tiếp và thêm end-to-end bounty/two-shell regression. CP-04 không giả combat/deaths để claim bounty lifecycle đã PASS. Upgrade/Sell vẫn unsupported, terminal mọi command mới INVALID_PHASE (duplicate vẫn DUPLICATE_REQUEST).

### Kết quả CP-05 thực tế

- **IMPLEMENTED — PENDING RE-REVIEW — 2026-11-11.** Đã sửa lỗi P1 cached snapshot invalidation (BuildTower query snapshot fill trước movement/loss/advanceTower); không claim PASS review. CP-04 independent review PASS 95 tests theo bàn giao đầu task. Không đánh dấu M1/M2 hoặc browser/assets/FPS PASS.
- **Files:** thêm `src/sim/{towers,targeting,projectiles,damage}.ts` và 4 test files tương ứng; tích hợp tối thiểu trong `src/sim/simulation.ts`; sửa comment `src/data/prototype.ts`; cập nhật 2 tài liệu plan. Không đổi dependencies, public DTO/API hoặc tuning/schema. Config hiện có đã validate finite/positive damage/range/shellSpeed, positive integer cooldown, nonnegative integer deploy và nonnegative radius; không cần thêm field. Không thêm minRange vì contract §4 cấm vùng mù chưa duyệt.
- **Behavior:** private builtTick/nextFireTick, ready tại B+D kể cả preparing/intermission, không bắn trước ready; cooldown F+C; target greatest pathDistance/inclusive XZ range/lowest-ID tie. Shell chụp origin/aim/damage/radius/speed khi bắn, travelTicks = max(1, ceil(distance/(speed*SIM_DT))), tiến ngay tick bắn. Shell không phụ thuộc target sống. Impacts theo ID; XZ splash inclusive, mỗi live ID tối đa một hit/impact; deaths/remove/bounty settle trước shell kế. Dùng counters/event producer private sẵn có; snapshot cache invalidate vô điều kiện sau mọi state mutations trong mỗi step không terminal trong khi bảo toàn atomic query cùng batch; runtime timing/shell internals không lộ trong DTO.
- **Automated thực chạy:** `npm.cmd run typecheck` **PASS** (0 lỗi); `npm.cmd run test -- --run` **PASS — 109 tests / 14 files**; `npm.cmd run build` **PASS** (Vite 8.3.8). Lần đầu typecheck FAIL do literal type trong test mutation, đã sửa; lần đầu test FAIL 8 tests do fixture xây trên blocked cell prototype, đã sửa fixture rồi rerun toàn bộ PASS. Đã bổ sung 2 regression test cho lỗi snapshot cache invalidation khi query build thất bại trước loss/deploy.
- **Coverage mới:** exact deployment/cooldown ticks, fixed footprint/position, prepare deploy/no firing, D=0; progress/tie targeting, range/radius boundary; fixed aim/moving target miss; copied fire-time stats; multi-enemy splash, sequential/simultaneous two-shell no double bounty; dead target shell tiếp tục và shell cuối chặn wave; movement/leak/loss trước firing; immutable nonempty event drain/order và replay pause/1×/2×/60/144 FPS cùng ticks; 2 regression tests cho snapshot cache invalidation (query build trước defeat và query build trong lúc deploy ở preparing phase). Các test dùng API gameplay thật, không public test hook.
- **CP-06 handoff:** nối renderer/app theo §5: dùng immutable snapshots (deployProgress/state/cooldown/targetId/aimPoint, shell position/impactPoint/flightProgress), drain toàn bộ events sau từng step và fan-out duy nhất. TowerBuilt/ShotFired/Impact/EnemyDied cung cấp detached payload để tạo deploy/recoil/explosion/death presentation; không animation callback damage. Giữ input/clock pause/speed ở app, restart/dispose ownership và epoch. Browser/dev/assets/FPS **NOT RUN**; build vẫn là shell CP-02, không chứng minh render/gameplay hoặc gate M1.

### Kết quả CP-06 thực tế

- **INDEPENDENT FINAL REVIEW PASS — 2026-11-11 (117 tests).** Đã sửa lỗi P2 pause/resume và visibility restore mất presentation continuity; đã cải thiện review coverage cho picking aspect/dimension và overlaid event target. Không triển khai CP-07, assets hay M2.
- **Sửa lỗi P2 & Review Coverage:**
  1. **Clock remainder & presentation continuity:** `src/sim/clock.ts` không xóa `accumulator` khi `setPaused` hay `discardBacklog` (chỉ bỏ whole backlog `accumulator >= SIM_DT ? accumulator % SIM_DT : accumulator`, giữ remainder); trả frozen `alpha` khi `paused`. Khi unpause hoặc visibility restore, frame đầu tiên giữ nguyên `alpha` và `visualTime`, loại bỏ hoàn toàn hiện tượng quái backstep (tick 3 X .6375 -> .6000), đạn/recoil/deploy/effect ages bị giật lùi, trong khi vẫn bỏ qua toàn bộ wall time backlog và bảo toàn 100% luật sim headless.
  2. **View test dimension/aspect change:** `view.test.ts` dùng spy `getRenderWidth`/`getRenderHeight` và canvas rect để chứng minh picking chính xác dưới sự thay đổi thực sự cả kích thước lẫn tỷ lệ khung hình (aspect 1.33 800×600 -> aspect 2.4 1200×500) thay vì gọi `engine.setSize()` trả về `false` trên NullEngine.
  3. **Overlaid event target dispatch:** `view.test.ts` phát dispatch các sự kiện `wheel`, `pointermove`, `pointerdown` có `event.target !== canvas` (mô phỏng phần tử HUD đè lên) để kiểm chứng rào cản target trước khi kiểm tra direct canvas event và idempotent cleanup.
  4. **Regression test mesh & presentation time:** `app/game.test.ts` bổ sung kiểm thử hồi quy trực tiếp trên mesh thật của Babylon scene (`enemy.position.x = 0.6375` ở tick 3 alpha 0.75, tank `body-1` deploy Y, `barrel-1` recoil Z) qua chuỗi pause/frame(100)/resume/frame(0) và hidden/frame(5000)/restore/frame(0), xác nhận không có giật lùi (0.6375 không lùi về 0.6000) và tiếp tục tịnh tiến mượt mà.
- **Files:** cập nhật `src/sim/clock.ts`, `src/sim/clock.test.ts`, `src/view/view.test.ts`, `src/app/game.test.ts`, cập nhật 2 tài liệu plan.
- **Automated thực chạy:** `npm.cmd run typecheck` PASS; `npm.cmd run test -- --run` **PASS 117 tests / 16 files**; `npm.cmd run build` PASS.
- **Browser smoke thực chạy:** `npm.cmd run dev -- --host 127.0.0.1` tại port 3000; `node src/app/browser-smoke.mjs` PASS trên headless Chrome **157.0.8103.39**. Bằng chứng giữ nguyên tại `plan/evidence/cp06-{browser.json,smoke.png,tank-paused.png}`.

### Kết quả CP-07 thực tế

- **INDEPENDENT RE-REVIEW PASS — 2026-11-11**, theo bàn giao điều phối CP08 (final notification xác nhận PASS). Đã sửa 2 lỗi P2 từ review độc lập (tách inspect tháp khỏi reject `OCCUPIED` và cô lập focus/keyboard cho terminal modal); không chỉnh sửa logic mô phỏng; không triển khai tính năng M2 (upgrade/sell/unlock) hay M3 (save/checkpoint) hay CP-08.
- **Sửa lỗi P2 & Review Coverage:**
  1. **Decouple tower inspect từ rejected build (`src/app/game.ts`, `src/ui/hud.ts`):** thêm presentation field `inspectedTowerId: EntityId | null` vào `GameReadModel` và `inspectTower(towerId: EntityId | null)` vào `GameControls` (chỉ trình diễn, không chạm `src/sim/**`). Khi click lên bản đồ (`place(cell)`), app kiểm tra tháp tại ô và cập nhật `inspectedTowerId` trực tiếp; khi đã hủy chọn xây (`selectedTower === null`) hoặc đang tạm dừng (`paused === true`) hoặc terminal phase, click vào tháp chỉ cập nhật `inspectedTowerId` mà **không** phát lệnh `BuildTower` hay trừ tiền. HUD gỡ bỏ hoàn toàn việc suy đoán inspect từ `OCCUPIED` reject và sửa nhận nhiều `TowerBuilt` cùng tick theo sự kiện cuối; bổ sung test hồi quy hai tháp ở chế độ hủy chọn và tạm dừng tại `src/app/game.test.ts` và `src/ui/hud.test.ts`.
  2. **Terminal modal focus & inert isolation (`src/ui/hud.ts`):** khi chuyển vào `won`/`lost` (chỉ lúc chuyển trạng thái mở modal, không cướp focus mỗi frame), HUD đặt `inert = true` và `aria-hidden="true"` lên `topBar`, `bottomGrid` và các phần tử anh em của `root` (như `#game-canvas`), chuyển focus sang nút `Chơi lại trận mới`, gắn `aria-labelledby`/`aria-describedby` và chặn `pointerdown`/`pointermove`/`wheel` trên nền overlay. Gắn capture `keydown`/`focusin` khi modal mở để bẫy `Tab`/`Shift+Tab` trong modal và chặn phím (`Space`/`Enter`/focus) kích hoạt control nền, tương thích cả `happy-dom` và Chrome thật; khi thoát terminal hoặc `dispose()` khôi phục an toàn `inert`, `aria-hidden`, gỡ listener và trả focus ngoài container nếu còn hợp lệ. Bổ sung test hồi quy bẫy `Tab`, chặn `Space` nền, không cướp focus mỗi frame và khôi phục khi `dispose()` tại `src/ui/hud.test.ts`.
- **Files tạo / cập nhật:**
  - `src/ui/strings.ts`, `src/ui/hud.css`, `src/main.ts`, `package.json`, `package-lock.json`, `src/app/browser-smoke.mjs` (từ đợt CP-07 ban đầu).
  - `src/app/game.ts`, `src/ui/hud.ts`, `src/app/game.test.ts`, `src/ui/hud.test.ts` (cập nhật sửa 2 lỗi P2).
- **Automated thực chạy:** `npm.cmd run typecheck` **PASS** (0 lỗi); `npm.cmd test -- --run` **PASS — 129 tests / 17 files**; `npm.cmd run build` **PASS** (Vite 8.3.8).
- **Browser smoke & targeted reprod thực chạy:** `npx vite --host 127.0.0.1 --port 3000`; `node src/app/browser-smoke.mjs` **PASS** trên headless Chrome **157.0.8103.39**; script tái hiện có mục tiêu trên headless Chrome **157.0.8103.39** **PASS** (xây 2 xe tăng, hủy chọn + tạm dừng click xe tăng #1 chuyển thông tin sang #1 giữ nguyên `Tiền: 100`; chơi tới màn hình `CHIẾN THẮNG!`, xác nhận focus tự chuyển sang `Chơi lại trận mới`, `topBar`/`bottomGrid`/`#game-canvas` ở trạng thái `inert`, `Tab`/`Shift+Tab` bị bẫy trong modal, `Space` kích hoạt chơi lại chứ không kích hoạt nút xây nền, sau restart `#game-canvas.inert === false` và `Tiền: 300`). Giới hạn: smoke/reprod tự động không thay cho kiểm duyệt thị giác thủ công, asset sinh vật animated hoặc benchmark FPS (gate M1).
- **Handoff CP-08 — Creatures asset pipeline & view:**
  - `src/view/creatureView.ts`, `public/assets/creatures/*`, `assets/manifest.json`, `assets/licenses/*`, `plan/evidence/asset-check.md`.
  - Kiểm tra archive miễn phí Ultimate Monsters trước; xác minh license, source URL, tác giả, file và clip animation thật (chạy/chết) theo §5; tách biệt `assetId` khỏi `EnemyType` ở logic sim; thiếu nguồn/clip/quyền hợp lệ phải báo `BLOCKED`.

### Kết quả CP-08 thực tế

- **IMPLEMENTED — PENDING INDEPENDENT REVIEW — 2026-11-12:** user-approved original CC0 Shell Bug rig-preserving geometry refinement and runtime swarm integration delivered. Full self-contained current handoff: [cp08-implementation-handoff.md](../../evidence/cp08-implementation-handoff.md). Actual typecheck/131 tests/18 files/build and Chrome real RUN/DEATH, independent clones, pause/final disposal/late load checks PASS; no independent review or M1 gate claim. CP09/M2 not started. Historical blocked findings below remain provenance, superseded by this authorized refinement.

- **BLOCKED — 2026-11-11:** tải archive miễn phí Ultimate Monsters từ chính link official bằng Drive Download all; đọc license thật (CC0, heading khác tên pack được giữ nguyên); inspect 50 glTF thật. Không chọn được silhouette ground swarm nghiêm túc, không cute; Armabee/Armabee_Evolved là bee cute bay và không có Run. Không recolor để hạ chuẩn, không thêm runtime model/creatureView giả.
- Bằng chứng đầy đủ: [asset-check.md](../../evidence/asset-check.md), manifest rejection `assets/manifest.json`, license archive, inventory 50 file + hash/mesh/skin/joints/clips, preview chính thức và source screenshot. Runtime/sim/prototype API giữ nguyên.
- Typecheck **PASS**, **129 tests / 17 files PASS**, build **PASS** (bundle warning), baseline browser smoke **PASS**, Chrome 157.0.8103.39; ảnh/log riêng `cp08-baseline-*`, không ghi đè CP07. Creature engine load/run/death/rig ownership tests và screenshots **NOT RUN**, không claim baseline là asset pass. CP09/M2 **NOT STARTED**.

### Handoff CP-07 — concrete UI adapter (Gemini) — COMPLETED

- Import `createGame`, `GameControls`, `GameReadModel`, `GameUpdate` từ `src/app/game.ts`. Thay **chỉ adapter shell** tại `src/main.ts` bằng `mountHud` từ CP07; không tạo simulation/clock/RAF hoặc tự drain events trong HUD.
- `createGame({ canvas, hudRoot, mountHud(root, controls, initial, subscribe) { ...; return { dispose() {} }; } })`. App mount lại HUD mỗi restart, disposer phải gỡ DOM/listeners/subscription; callback controls cũ bị epoch guard. Không cache controls xuyên restart. `subscribe(listener)` không replay initial: render `initial` ngay rồi subscribe; unsubscribe idempotent. Public `game.getState()` trả immutable read model và `game.subscribe` match-scoped, restart xóa subscription.
- `GameReadModel`: `{ epoch, snapshot, paused, speed: 1|2, selectedTower: TowerType|null, hoverCell: Cell|null, preview: BuildPreview|null }`. Snapshot giữ nguyên sim contract. Preview là cùng query với commit; preview accepted không bảo đảm queued command được nhận. Pause độc lập preview verdict: disable thao tác thay đổi trận theo `paused`.
- `GameControls`: `selectTower(type|null)`, `buildAt(cell): requestId|null`, `startWave(): requestId|null`, `setPaused(boolean)`, `setSpeed(1|2)`, `restart()`. Build/start chỉ enqueue, không tự sửa money; `null` là app đang pause/disposed/stale hoặc chưa chọn tower. Request IDs `${epoch}:${counter}`. Canvas placement đã nối sẵn; HUD chỉ cần chọn tank/cancel và start/pause/speed/restart. Không implement upgrade/sell M1.
- `GameUpdate`: `{ state, events, results }`; events/results gom theo thứ tự mọi tick trong frame, rỗng trên render không tick hoặc thay selection/pause/speed. Chỉ app drain, HUD không giữ lại batch để apply lần nữa. Effect key là `(state.epoch,event.id)`. Kết quả accepted/rejected map toàn bộ reason sang tiếng Việt tại `src/ui/strings.ts`; shell CP06 không hiện raw English enums/reasons. HUD cần tự suy phase labels/start availability/terminal overlay từ snapshot và preview wave từ prototype config (hoặc config truyền vào HUD), không đổi luật.
- `#hud-root` hiện pointer-events:none; **chỉ interactive panels** bật pointer-events:auto. Input chỉ đăng ký trên canvas và kiểm target===canvas, không đăng ký click global. CP07 thêm DOM test click-through/reason translations/terminal/restart và full HUD; không gọi smoke này là M1 gate.
