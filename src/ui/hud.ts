import {unlockStage} from '../data/roster';
import {campaignWaveCount,stages,type Stage} from '../sim/stages';
import {armory} from './armory';
import {surplusCost,type Progress} from '../app/progress';
import {stars,upgrades} from './upgrades';
import {SIM_DT} from '../sim/clock';
import {createStory, stories} from './story';
import {languagePicker,localize} from './language';
import {effectiveRange} from '../sim/canyon';
import { towerComparison,counterHint } from './comparison';
import { isCampaign } from '../sim/config';
import { tacticalTools } from './tactics';
import { earlyReward, specialize, priorities, bosses } from '../sim/tactics';
import type { createGameAudio } from './audio';
import { decorateTower } from './icons';
import {
  getTowerLockInfo,
  getWaveIntroductions,
  getWavePreview,
  LEVEL1_INTRODUCTIONS,
} from '../data/introductions';
import { prototypeConfig } from '../data/prototype';
import { eliteCount, querySell, queryUpgrade } from '../sim/commands';
import { initialEliteLimit, eliteLimit, matchStats } from '../sim/rewards';
import { rewardNotices, slotIcon } from './rewards';
import type { GameConfig } from '../sim/config';
import type { CommandResult, EntityId, SimEvent, TowerSnapshot, TowerType } from '../sim/types';
import type { GameControls, GameReadModel, GameUpdate } from '../app/game';
import {
  formatTowerStatsSummary,
  formatWeaponTrait,
  getEnemyName,
  getPhaseLabel,
  getRejectReasonMessage,
  getTowerName,
  getTowerRole,
  UI_TEXTS,
} from './strings';
import './hud.css';

export interface HudInstance {
  dispose(): void;
}

let hudIdCounter = 0;

export function mountHud(
  root: HTMLElement,
  controls: GameControls,
  initial: GameReadModel,
  subscribe: (listener: (update: GameUpdate) => void) => () => void,
  config: GameConfig = prototypeConfig,
  audio?: ReturnType<typeof createGameAudio>,
  campaign?:{mapTesting?:{readonly testMaps:boolean;setTestMaps(enabled:boolean):void};profile?:{name:string};progress?:Progress;unlocked:boolean;completed?:boolean;available?(stage:Stage):boolean;clear():void;change(next:Stage):void},
): HudInstance {
  const tactics=controls.tactics?tacticalTools(config,controls):null;
  const introductions=config.stage && config.stage>=2?{
    towers:LEVEL1_INTRODUCTIONS.towers,
    enemies:[...LEVEL1_INTRODUCTIONS.enemies,{
      enemyType:'burrower' as const,name:'Bọ đào hang',introducedAtWave:5,
      trait:'Đi tắt dưới đất, miễn sát thương khi đang đào.',
      counterNote:'Canh vòng vàng ở điểm trồi lên hoặc chặn ngay sau chỗ nhập đường.'
    }].map(e=>({...e,
      ...(config.stage===4 && e.enemyType==='splitter'?{name:'Bọ mẹ',trait:'Khi chết tách thành 4 bọ con.',counterNote:'Đặt xe tăng ở khúc cua để dọn bọ con.'}:{}),
      introducedAtWave:config.waves.findIndex(w=>w.spawns.some(s=>s.enemyType===e.enemyType))+1})),
  }:LEVEL1_INTRODUCTIONS;
  const schedule = {
    towers:config.towers.flatMap(tower=>{
      const intro=introductions.towers.find(t=>t.towerType===tower.type);
      if(!intro) return [];
      // Repeat the four starter hints only on the first map. Later maps
      // introduce their new tower or any delayed unlock set by the player.
      if(config.stage && config.stage>1 && tower.unlockWave===1 && unlockStage[tower.type]!==config.stage) return [];
      return [{...intro,unlockWave:tower.unlockWave,role:getTowerRole(tower.type,tower.levels[0].stats)}];
    }),
    enemies:introductions.enemies.map(e=>{
      const type=e.enemyType;
      const def=config.rules && config.enemies.find(d=>d.type===type);
      const stage=config.stage??1;
      const hint=stage<8 && (type==='armored' || type==='electricResistant') ? 'Dùng tên lửa để xuyên giáp.'
        : stage<10 && type==='wasp' ? 'Dùng Gatling và tên lửa chặn đường bay.'
        : stage<6 && type==='regenerator' ? 'Tập trung hỏa lực để bọ không kịp hồi máu.'
        : stage<6 && type==='splitter' ? 'Đặt xe tăng ở khúc cua để dọn bọ con.' : e.counterNote;
      const trait=def?.splitOnDeath ? 'Khi chết tách thành '+def.splitOnDeath.count+' bọ con.'
        : def?.type==='electricResistant' ? 'Kháng làm chậm · '+Number(((def.slowResist ?? 0)*100).toFixed(4))+'%' : e.trait;
      return {...e,counterNote:hint,trait};
    })
  };
  const hudUid = ++hudIdCounter;
  let disposed = false;
  let selectedExistingTowerId: EntityId | null = initial.inspectedTowerId ?? null;
  let lastInspectedTowerId: EntityId | null = initial.inspectedTowerId ?? null;
  let lastCommandMessage = config.stage && config.stage>=9 ? stories[config.stage].goal : config.stage===8?'Đặt Gatling cạnh nút vàng để chặn cả hai đường.':config.stage===7?'Đặt Gatling cạnh vòng vàng để đón Bọ đào hang khi chúng trồi lên.':config.stage===6?'Đặt trụ giữa hai vòng đường. Giữ Gatling bên phải để chặn ong từ đợt 3.':config.stage===5?'Xây trụ giữa hang đỏ và xe cuối.':config.stage===4?'Giữ lõi xanh ở giữa tàu. Chặn cả hai cửa đỏ.':config.stage===3?'Phobos · Canh các đợt trọng lực yếu để đóng băng đàn quái.':config.stage===2?'Hẻm núi Lam · Hai hang quái · Hai tuyến nhập ở nút vàng.':'Chọn ô đất trống để xây tháp trước khi gọi đợt đầu.';
  let lastCommandType: 'info' | 'success' | 'error' = 'info';
  let lastHoverKey: string | null = null;
  let commandFeedbackSticky = false;
  let terminalOpen = false;
  let previousFocus: HTMLElement | null = null;
  const inertedSiblings: Array<{
    el: HTMLElement;
    hadInert: boolean;
    prevAriaHidden: string | null;
  }> = [];

  // 1. Build DOM hierarchy once (no per-frame DOM reconstruction)
  const container = document.createElement('div');
  container.className = 'hud-container';
  if(config.stage && config.stage>=5) container.classList.add('lunar');
  if(config.stage===4) container.classList.add('aboard');
  if(config.stage===3) container.classList.add('phobos');

  // Top Bar
  const topBar = document.createElement('header');
  topBar.className = 'hud-panel hud-top-bar';

  const statsGroup = document.createElement('div');
  statsGroup.className = 'hud-stats-group';

  const brand = document.createElement('div');
  brand.className = 'hud-brand';
  brand.textContent = UI_TEXTS.gameTitle;
  if (isCampaign(config)) {
    const level = document.createElement('small');
    level.textContent = config.waves.length===3?'Thử boss · 3 đợt':String(config.stage).padStart(2,'0')+'  /  '+stories[config.stage??1].place;
    brand.append(level);
  }
  statsGroup.append(brand);

  const moneyStat = document.createElement('div');
  moneyStat.className = 'hud-stat';
  const moneyLabel = document.createElement('span');
  moneyLabel.className = 'hud-stat-label';
  moneyLabel.textContent = `${UI_TEXTS.moneyLabel}: `;
  const moneyVal = document.createElement('span');
  moneyVal.className = 'hud-stat-value hud-stat-money';
  moneyStat.append(moneyLabel, moneyVal);

  const durabilityStat = document.createElement('div');
  durabilityStat.className = 'hud-stat';
  const durabilityLabel = document.createElement('span');
  durabilityLabel.className = 'hud-stat-label';
  durabilityLabel.textContent = config.stage===5?'Đoàn xe · ':`${UI_TEXTS.durabilityLabel}: `;
  const durabilityVal = document.createElement('span');
  durabilityVal.className = 'hud-stat-value hud-stat-durability';
  durabilityStat.append(durabilityLabel, durabilityVal);

  const waveStat = document.createElement('div');
  waveStat.className = 'hud-stat';
  const waveLabel = document.createElement('span');
  waveLabel.className = 'hud-stat-label';
  waveLabel.textContent = `${UI_TEXTS.waveLabel}: `;
  const waveVal = document.createElement('span');
  waveVal.className = 'hud-stat-value hud-stat-wave';
  waveStat.append(waveLabel, waveVal);

  const phaseBadge = document.createElement('span');
  phaseBadge.className = 'hud-phase-badge';

  statsGroup.append(moneyStat, durabilityStat);
  const slots=document.createElement('div');
  slots.className='elite-slots';
  slots.title='Suất Siêu vũ khí còn lại / tổng số. Nhặt thêm ở đợt 6, đợt 12 và khi hạ boss.';
  slots.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${slotIcon[1]}"/></svg>
    <div><span>Siêu vũ khí </span><b></b></div><small><span>Nhặt thêm </span><strong></strong></small>`;
  const remaining=slots.querySelector('b')!;
  const gained=slots.querySelector('strong')!;
  if(config.stage) statsGroup.append(slots);
  statsGroup.append(waveStat, phaseBadge);

  const controlsGroup = document.createElement('div');
  controlsGroup.className = 'hud-controls-group hud-panel';
  controlsGroup.setAttribute('role','group');
  controlsGroup.setAttribute('aria-label','Điều khiển trận đấu');
  const settings = document.createElement('div');
  const playback = document.createElement('div');
  settings.className = 'match-settings';
  playback.className = 'match-playback';

  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.className = 'hud-btn pause-toggle';
  pauseBtn.setAttribute('aria-label', UI_TEXTS.pauseResume);
  pauseBtn.onclick = () => {
    controls.setPaused(!currentState.paused);
  };

  const speed1Btn = document.createElement('button');
  speed1Btn.type = 'button';
  speed1Btn.className = 'hud-btn';
  speed1Btn.textContent = UI_TEXTS.speed1x;
  speed1Btn.onclick = () => controls.setSpeed(1);

  const speed2Btn = document.createElement('button');
  speed2Btn.type = 'button';
  speed2Btn.className = 'hud-btn';
  speed2Btn.textContent = UI_TEXTS.speed2x;
  speed2Btn.onclick = () => controls.setSpeed(2);

  const restartBtn = document.createElement('button');
  restartBtn.type = 'button';
  restartBtn.className = 'hud-btn hud-btn-danger';
  restartBtn.textContent = UI_TEXTS.restart;
  const confirmDialog = document.createElement('dialog');
  confirmDialog.className = 'hud-panel match-confirm';
  confirmDialog.setAttribute('aria-labelledby', `confirm-title-${hudUid}`);
  confirmDialog.innerHTML = `
    <h2 id="confirm-title-${hudUid}"></h2>
    <div>
      <button type="button" class="hud-btn" autofocus>Hủy</button>
      <button type="button" class="hud-btn hud-btn-primary">Xác nhận</button>
    </div>`;
  const [cancelAction, acceptAction] = confirmDialog.querySelectorAll('button');
  let resumeAfterCancel = false;
  const confirmTitle = confirmDialog.querySelector('h2')!;
  let pendingAction: (() => void) | undefined;
  function confirmRestart() {
    confirmAction('Chơi lại màn này từ đầu?', () => controls.restart());
  }
  function confirmAction(message: string, action: () => void) {
    if (disposed || confirmDialog.open) return;
    confirmTitle.textContent = message;
    pendingAction = action;
    resumeAfterCancel = !currentState.paused && !terminalOpen;
    if (resumeAfterCancel) controls.setPaused(true);
    confirmDialog.showModal();
  }
  function finishConfirmation(accepted: boolean) {
    if (disposed || !confirmDialog.open) return;
    confirmDialog.close();
    const action = pendingAction;
    pendingAction = undefined;
    if (accepted) action?.();
    else if (resumeAfterCancel) controls.setPaused(false);
  }
  cancelAction.onclick = () => finishConfirmation(false);
  acceptAction.onclick = () => finishConfirmation(true);
  confirmDialog.oncancel = event => {
    event.preventDefault();
    finishConfirmation(false);
  };
  restartBtn.onclick = confirmRestart;

  pauseBtn.title = 'Tạm dừng / Tiếp tục (P)';
  pauseBtn.setAttribute('aria-keyshortcuts', 'P');
  settings.append(speed1Btn, speed2Btn);
  controlsGroup.append(settings,pauseBtn,playback);
  topBar.append(statsGroup);
  if(tactics) controlsGroup.append(tactics.spells);
  if(config.stage) statsGroup.append(languagePicker(true));

  // Bottom Grid
  const bottomGrid = document.createElement('div');
  bottomGrid.className = 'hud-bottom-grid';

  // Left: Tactical Column
  const tacticalColumn = document.createElement('div');
  tacticalColumn.className = 'hud-tactical-column';

  // Build section
  const isPrototypeSingleTower = config.towers.length === 1 && config.towers[0].type === 'tank' && config.towers[0].levels.length === 1;
  const buildPanel = document.createElement('section');
  buildPanel.className = 'hud-panel';

  const buildTitle = document.createElement('div');
  buildTitle.className = 'hud-section-title';
  buildTitle.textContent = 'Chế độ xây dựng';

  const catalog=config.stage?armory(config,value=>controls.setPaused(value)):null;
  if(catalog){
    const open=document.createElement('button');
    open.type='button';
    open.setAttribute('aria-haspopup','dialog');
    open.textContent='Giới thiệu vũ khí';
    open.onclick=()=>{
      const tower=currentState.snapshot.towers.find(t=>t.id===currentState.inspectedTowerId);
      catalog.open(tower?.towerType??currentState.selectedTower,tower?.level??1,currentState.paused);
    };
    buildTitle.classList.add('build-heading');
    buildTitle.append(open);
    container.append(catalog.dialog);
  }
  const story=campaign && config.stage ? createStory(config.stage,config.waves.length,value=>controls.setPaused(value)) : null;
  if(story) container.append(story.dialog);
  let refreshStages = () => {};
  let removeStageListeners = () => {};
  const progress=campaign?.progress;
  const shop=progress && upgrades(progress,config,()=>refreshStages());
  const reward=document.createElement('div');
  reward.className='battle-reward';
  reward.hidden=true;
  const rating=document.createElement('span');
  rating.className='battle-stars';
  const spend=document.createElement('button');
  spend.className='hud-btn';
  const criteria=document.createElement('small');
  const starRules=config.rules?.stars;
  criteria.textContent=starRules ? '★ Thắng trận · ★★ ≥ '+starRules.twoStarHealth+'% · ★★★ ≥ '+starRules.threeStarHealth+'%' : config.stage===5?'★ Về đích · ★★ Còn ít nhất 50% · ★★★ Đoàn xe nguyên vẹn':'★ Thắng trận · ★★ Còn ít nhất 50% · ★★★ Căn cứ nguyên vẹn';
  const reminder=document.createElement('small');
  reminder.textContent='Dùng tiền dư trước khi rời màn này.';
  reward.append(rating,spend,reminder,criteria);
  function returnToProfiles() {
    const {snapshot} = currentState;
    const leave = () => location.assign(location.pathname);
    if (!terminalOpen && (snapshot.wave.current || snapshot.towers.length)) {
      confirmAction('Về màn hình chọn hồ sơ? Trận hiện tại sẽ không được lưu.', leave);
    } else leave();
  }
  function profileButton() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hud-btn back-profiles';
    button.title = 'Về màn hình chọn hồ sơ';
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg><span>Hồ sơ</span>';
    button.onclick = returnToProfiles;
    return button;
  }
  if (campaign) {
    const menu = document.createElement('details');
    menu.className = 'stage-menu';
    const trigger = document.createElement('summary');
    trigger.textContent = 'Màn '+String(config.stage).padStart(2,'0');
    trigger.setAttribute('aria-label', 'Chọn màn · ' + trigger.textContent);
    trigger.title = 'Chọn màn';
    const list = document.createElement('div');
    list.className = 'stage-list hud-panel';
    menu.append(trigger, list);
    statsGroup.prepend(menu);
    const testing=campaign.mapTesting;
    if(import.meta.env.DEV && testing){
      const toggle=document.createElement('button');
      toggle.type='button';
      toggle.className='map-testing';
      const renderToggle=()=>{
        toggle.textContent=testing.testMaps?'Đã mở 15/15 màn · Tắt test':'Mở cả 15 màn để test';
        toggle.setAttribute('aria-pressed',String(testing.testMaps));
      };
      toggle.title='9.999 tiền · Mở mọi trụ · Nâng cấp 1 giây · Không lưu thưởng';
      const toggleTest=()=>{
        testing.setTestMaps(!testing.testMaps);
        renderToggle();
        refreshStages();
        if(config.stage && campaign.available?.(config.stage)===false) {
          campaign.change(1);
          return;
        }
        controls.restart();
        const next=root.querySelector<HTMLDetailsElement>('.stage-menu');
        if(next) next.open=true;
      };
      toggle.onclick=()=>{
        const snap=currentState.snapshot;
        if(snap.wave.current || snap.towers.length) {
          confirmAction('Đổi chế độ test và bắt đầu lại trận?',toggleTest);
        } else toggleTest();
      };
      renderToggle();
      list.append(toggle);
    }
    const options = stages.map(stage => {
      const button = document.createElement('button');
      button.type = 'button';
      const title = document.createElement('strong');
      title.textContent = String(stage).padStart(2,'0')+' · '+stories[stage].place;
      const status = document.createElement('small');
      const record=document.createElement('small');
      record.className='stage-record';
      button.append(title,status);
      const unlock=Object.entries(unlockStage).find(([,n])=>n===stage && n>1);
      if(unlock){
        const notice=document.createElement('small');
        notice.className='stage-unlock';
        notice.textContent='+ '+getTowerName(unlock[0] as TowerType);
        button.append(notice);
      }
      if(progress) button.append(record);
      if (stage === config.stage) button.setAttribute('aria-current', 'step');
      button.onclick = () => {
        menu.open = false;
        trigger.focus();
        if (stage === config.stage) {
          confirmRestart();
          return;
        }
        const snap = currentState.snapshot;
        if (snap.wave.current || snap.towers.length) {
          confirmAction('Đổi màn và bỏ trận đang chơi?', () => campaign.change(stage));
        } else campaign.change(stage);
      };
      list.append(button);
      return {stage, button, status,record};
    });
    const review=document.createElement('button');
    review.type='button';
    review.className='story-trigger';
    review.textContent='Cốt truyện · Màn '+String(config.stage).padStart(2,'0');
    review.onclick=()=>{
      menu.open=false;
      trigger.focus();
      story?.open(currentState.paused,true,campaign.completed);
    };
    const manage=document.createElement('button');
    manage.className='upgrade-trigger';
    manage.onclick=()=>{
      if(!progress || !shop) return;
      menu.open=false;
      trigger.focus();
      const {paused,snapshot}=currentState;
      const fresh=!snapshot.wave.current && !snapshot.towers.length && snapshot.money===config.startingMoney;
      const balance=progress.points;
      if(!paused) controls.setPaused(true);
      shop.open(container,!fresh,()=>{
        if(fresh && balance!==progress.points) {
          controls.restart();
          return;
        }
        if(!paused) controls.setPaused(false);
      });
    };
    list.append(review);
    if(shop) list.append(manage);
    if(campaign.profile){
      const switcher=document.createElement('button');
      switcher.textContent='Đổi hồ sơ · ';
      const name=document.createElement('span');
      name.translate=false;
      name.textContent=campaign.profile.name;
      switcher.append(name);
      switcher.onclick = () => {
        menu.open = false;
        trigger.focus();
        returnToProfiles();
      };
      statsGroup.prepend(profileButton());
      list.append(switcher);
    }
    list.append(languagePicker());
    refreshStages = () => {
      if(progress){
        manage.textContent='Nâng cấp vũ khí · ★ '+progress.points;
        reminder.hidden=progress.surplus<surplusCost;
        spend.textContent=manage.textContent+(progress.surplus?' · Tiền dư '+progress.surplus:'');
      }
      for (const {stage, button, status,record} of options) {
        const best=progress?.best(stage);
        record.textContent=best?stars(best):'';
        record.hidden=!best;
        button.disabled = stage!==config.stage && !(campaign.available?.(stage) ?? (stage===1 || (stage===2 && campaign.unlocked)));
        status.textContent = button.disabled ? 'Khóa · Thắng màn '+String(stage-1).padStart(2,'0')+' để mở'
          : (stage === config.stage ? 'Đang chơi · Chơi lại' : 'Đã mở') + ' · '+campaignWaveCount(stage)+' đợt';
      }
    };
    refreshStages();
    const closeOutside = (e: Event) => {
      if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
    };
    menu.onkeydown = e => {
      if (e.key === 'Escape' && menu.open) {
        e.preventDefault();
        menu.open = false;
        trigger.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('focusin', closeOutside);
    removeStageListeners = () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('focusin', closeOutside);
    };
  }
  const buildRow = document.createElement('div');
  buildRow.className = 'hud-build-row';

  const towerBuildButtons = new Map<TowerType, HTMLButtonElement>();
  let buildTankBtn: HTMLButtonElement | null = null;

  if (isPrototypeSingleTower) {
    buildTankBtn = document.createElement('button');
    buildTankBtn.type = 'button';
    buildTankBtn.className = 'hud-btn hud-btn-primary';
    buildTankBtn.textContent = UI_TEXTS.buildModeInactive;
    buildTankBtn.onclick = () => {
      if (currentState.paused) return;
      controls.selectTower(currentState.selectedTower === 'tank' ? null : 'tank');
    };
    buildRow.append(buildTankBtn);
  } else {
    for (const towerDef of config.towers) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-btn hud-tower-build-btn';
      btn.dataset.towerType = towerDef.type;
      btn.title = getTowerRole(towerDef.type,towerDef.levels[0].stats)+(config.stage?' '+counterHint(towerDef.type):'');
      decorateTower(btn, towerDef, towerBuildButtons.size + 1);
      btn.onclick = () => {
        if (currentState.paused) return;
        const lock = getTowerLockInfo(config, currentState.snapshot, towerDef.type);
        if (!lock.unlocked) return;
        controls.selectTower(currentState.selectedTower === towerDef.type ? null : towerDef.type);
      };
      towerBuildButtons.set(towerDef.type, btn);
      buildRow.append(btn);
    }
  }

  const cancelBuildBtn = document.createElement('button');
  cancelBuildBtn.type = 'button';
  cancelBuildBtn.className = 'hud-btn';
  cancelBuildBtn.textContent = UI_TEXTS.cancelBuild;
  cancelBuildBtn.onclick = () => {
    if (currentState.paused) return;
    controls.selectTower(null);
  };

  buildRow.append(cancelBuildBtn);

  const tankStatsSummary = document.createElement('p');
  tankStatsSummary.className = 'hud-stats-note';
  tankStatsSummary.textContent = UI_TEXTS.tankStatsSummary;

  buildPanel.append(buildTitle, buildRow);
  const buildInfo = document.createElement('details');
  buildInfo.className = 'build-info';
  const infoTitle = document.createElement('summary');
  infoTitle.className = 'hud-section-title';
  infoTitle.textContent = 'Thông số xây dựng';
  buildInfo.append(infoTitle, tankStatsSummary);
  const comparison=config.stage?towerComparison(config):null;
  if(comparison){
    comparison.querySelector('header button')!.before(languagePicker(true));
    const compare=document.createElement('button');
    compare.type='button';
    compare.className='compare-towers';
    compare.textContent='So sánh trụ';
    compare.setAttribute('aria-haspopup','dialog');
    let resume=false;
    compare.onclick=()=>{
      resume=!currentState.paused;
      if(resume) controls.setPaused(true);
      comparison.showModal();
    };
    comparison.onclose=()=>{if(resume && !disposed) controls.setPaused(false);};
    container.append(comparison);
    buildPanel.append(compare);
  }
  buildPanel.append(buildInfo);

  // Tower Readout section (pre-allocated field value spans)
  const readoutPanel = document.createElement('section');
  readoutPanel.className = 'hud-panel tower-management';
  const readoutDetails = document.createElement('details');
  const readoutTitle = document.createElement('summary');
  readoutTitle.className = 'selected-tower-summary';
  const towerName = document.createElement('strong');
  const towerLevel = document.createElement('span');
  readoutTitle.append(towerName,towerLevel);

  const towerChipList = document.createElement('div');
  towerChipList.className = 'hud-tower-selector';

  const readoutContent = document.createElement('div');
  readoutContent.className = 'hud-readout-grid';

  const createReadoutField = (label: string) => {
    const itemEl = document.createElement('div');
    itemEl.className = 'hud-readout-item';
    const lblSpan = document.createElement('span');
    lblSpan.className = 'hud-stat-label';
    lblSpan.textContent = `${label} `;
    const valSpan = document.createElement('span');
    itemEl.append(lblSpan, valSpan);
    readoutContent.append(itemEl);
    return valSpan;
  };

  const roTypeVal = createReadoutField('Loại:');
  const roLevelVal = createReadoutField('Cấp độ:');
  const roCellVal = createReadoutField('Vị trí:');
  const roStatusVal = createReadoutField('Trạng thái:');
  const roDamageVal = createReadoutField('Sát thương:');
  const roRangeVal = createReadoutField('Tầm bắn:');
  const roCooldownVal = createReadoutField('Hồi đạn:');
  const roBlastVal = createReadoutField('Nổ lan:');
  const roTraitVal = createReadoutField('Đặc tính:');
  const roCostVal = createReadoutField('Chi phí:');
  const roTargetVal = createReadoutField('Khóa đích:');

  const readoutActions = document.createElement('div');
  readoutActions.className = 'hud-upgrade-row';

  const upgradeBtn = document.createElement('button');
  upgradeBtn.type = 'button';
  upgradeBtn.className = 'hud-btn hud-btn-primary';

  const sellBtn = document.createElement('button');
  sellBtn.type = 'button';
  sellBtn.className = 'hud-btn hud-btn-danger';

  readoutActions.append(upgradeBtn, sellBtn);
  const quickActions=document.createElement('div');
  quickActions.className='tower-quick';
  quickActions.hidden=true;
  const quickUpgrade=document.createElement('button'),quickSell=document.createElement('button');
  quickUpgrade.type=quickSell.type='button';
  quickUpgrade.className='hud-btn hud-btn-primary';
  quickSell.className='hud-btn hud-btn-danger';
  quickUpgrade.onclick=()=>upgradeBtn.click();
  quickSell.onclick=()=>sellBtn.click();
  quickActions.append(quickUpgrade,quickSell);
  container.append(quickActions);

  const readoutPrompt = document.createElement('p');
  readoutPrompt.className = 'hud-readout-muted';
  readoutPrompt.textContent = UI_TEXTS.inspectPrompt;

  const m1Limitation = document.createElement('p');
  m1Limitation.className = isPrototypeSingleTower ? 'hud-stats-note hud-readout-muted' : 'hud-stats-note hud-readout-muted hud-hidden';
  m1Limitation.textContent = UI_TEXTS.m1LimitationNote;

  readoutDetails.append(readoutTitle,towerChipList,readoutContent,m1Limitation);
  readoutPanel.append(readoutPrompt,readoutDetails,readoutActions);
  const buildScroll = document.createElement('div');
  buildScroll.className = 'build-scroll';
  buildScroll.append(buildPanel);
  tacticalColumn.append(buildScroll);

  const assetNotice = document.createElement('div');
  assetNotice.className = 'hud-panel hud-asset-notice hud-hidden';
  assetNotice.setAttribute('role', 'status');

  const introNotice = document.createElement('div');
  introNotice.className = 'hud-panel hud-intro-notice hud-hidden';
  introNotice.setAttribute('role', 'status');

  const feedbackBox = document.createElement('div');
  feedbackBox.className = 'hud-panel hud-feedback-box hud-feedback-info';
  feedbackBox.setAttribute('role', 'status');
  feedbackBox.textContent = lastCommandMessage;

  const waveActionsPanel = document.createElement('section');
  waveActionsPanel.className = 'hud-panel hud-wave-actions';

  const startWaveBtn = document.createElement('button');
  startWaveBtn.type = 'button';
  startWaveBtn.className = 'hud-btn hud-btn-primary wave-start';
  startWaveBtn.textContent = UI_TEXTS.startWave;
  startWaveBtn.onclick = () => {
    if (currentState.paused) return;
    controls.startWave();
  };

  const wavePreviewText = document.createElement('div');
  wavePreviewText.className = 'hud-wave-preview';

  startWaveBtn.title = 'Gọi đợt kế tiếp (N)';
  startWaveBtn.setAttribute('aria-keyshortcuts', 'N');
  cancelBuildBtn.title = 'Hủy chọn (Esc)';
  cancelBuildBtn.setAttribute('aria-keyshortcuts', 'Escape');
  const autoButton = document.createElement('button');
  autoButton.type = 'button';
  autoButton.className = 'hud-btn auto-wave';
  autoButton.onclick = () => controls.setAutoWave?.(!currentState.autoWave);
  const waveHeading = document.createElement('div');
  waveHeading.className = 'wave-heading';
  const waveTitle = document.createElement('strong');
  waveTitle.textContent = 'Đợt tấn công';
  waveHeading.append(waveTitle,autoButton);
  waveActionsPanel.append(waveHeading,wavePreviewText);
  playback.append(startWaveBtn, restartBtn);
  const expand = document.createElement('button');
  expand.type = 'button';
  expand.className = 'hud-btn expand-map';
  expand.title = 'Bật hoặc tắt bản đồ rộng (M)';
  expand.setAttribute('aria-keyshortcuts', 'M');
  expand.setAttribute('aria-pressed', 'false');
  expand.textContent = '⛶';
  expand.setAttribute('aria-label', 'Bản đồ rộng');
  expand.onclick = () => {
    const wide = container.classList.toggle('wide-map');
    expand.setAttribute('aria-pressed', String(wide));
    expand.textContent = wide ? '↙' : '⛶';
  };
  settings.prepend(expand);
  const sound = audio?.mount(settings, initial);
  const briefing = document.createElement('details');
  briefing.className = 'hud-panel briefing';
  const briefingTitle = document.createElement('summary');
  briefingTitle.textContent = 'Thông tin đợt mới';
  briefing.append(briefingTitle, introNotice);
  if(tactics){
    waveActionsPanel.append(tactics.notice);
    readoutPanel.insertBefore(tactics.tools,readoutActions);
  }
  waveActionsPanel.append(briefing);
  tacticalColumn.append(readoutPanel);
  buildScroll.append(assetNotice);

  // Right: Instructions Panel
  const instructionsPanel = document.createElement('aside');
  instructionsPanel.className = 'hud-panel hud-instructions-panel';

  const instructionsTitle = document.createElement('div');
  instructionsTitle.className = 'hud-section-title';
  instructionsTitle.textContent = UI_TEXTS.instructionsTitle;

  const instructionsList = document.createElement('ol');
  instructionsList.className = 'hud-instructions-list';
  for (const text of UI_TEXTS.instructions) {
    const li = document.createElement('li');
    li.textContent = text;
    instructionsList.append(li);
  }

  const guide = document.createElement('details');
  const guideTitle = document.createElement('summary');
  guideTitle.append(instructionsTitle);
  guide.append(guideTitle, instructionsList);
  instructionsPanel.append(guide);
  const waveColumn = document.createElement('div');
  waveColumn.className = 'hud-wave-column';
  waveColumn.append(instructionsPanel, waveActionsPanel);
  const legend = document.createElement('div');
  legend.className = 'map-legend';
  legend.innerHTML = config.stage===8?'<span>Hang quái</span><span>Trạm bơm</span><span>Đá Mặt Trăng</span>':config.stage===7?'<span>Hang quái</span><span>Đài tiếp sóng</span><span>Đá Mặt Trăng</span>':config.stage===6?'<span>Hang quái</span><span>Nhà kính</span><span>Đá Mặt Trăng</span>':config.stage===5?'<span>Hang đang mở</span><span>Đoàn xe</span><span>Đá Mặt Trăng</span>':config.stage===4?'<span>Cửa khoang</span><span>Lõi tàu</span><span>Thùng hàng</span>':'<span>Hang quái</span><span>Căn cứ</span><span>Núi đá</span>';
  if(config.flight){
    const marker=document.createElement('span');
    marker.className='flight-key';
    marker.textContent='Đường bay';
    legend.insertBefore(marker,legend.lastChild);
  }
  const shortcuts = document.createElement('div');
  shortcuts.className = 'shortcuts';
  shortcuts.textContent = '1–'+config.towers.length+'  Chọn tháp   ·   Esc  Hủy   ·   N  Gọi đợt   ·   P  Tạm dừng   ·   M  Bản đồ rộng';
  instructionsList.after(shortcuts);
  if(tactics) {
    const r = config.rules?.rewards;
    for(const tip of [
      config.stage===5?'Đổi hang ở đợt 10 và 19. Có 35 giây để bố trí lại trụ.':'Gọi đợt sớm trong 10 giây nghỉ để nhận tối đa 20 tiền.',
      'Đóng băng giữ chân quái 3 giây. Cường hóa tăng 50% sát thương trực tiếp trong 6 giây.',
      r ? `Suất Siêu vũ khí ban đầu · ${r.initialSlots}/${r.maxSlots}. Đợt 6 và 12 mỗi đợt thêm 1 suất, tối đa theo giới hạn. Hạ hết boss trước đợt cuối · ${r.slotChance}% cơ hội nhận thêm ${r.smallAward}–${r.largeAward} suất mỗi lần trúng.` :
      'Xây và nâng cấp mất 3/8/13/18 giây. Mỗi trận có 3 suất Siêu vũ khí miễn phí. Đợt 6 và 12 mỗi đợt thêm 1 suất, đảm bảo ít nhất 5 suất. Boss trước đợt cuối có thể rơi thêm 1–2 suất, tối đa 8. Siêu vũ khí tăng 20% tầm bắn trước khi chọn nhánh.',
      r ? `Cơ hội rơi mảnh mỗi trận · ${r.powerChance}% · Sát thương vĩnh viễn +${r.powerPercent}% · Số lần tối đa mỗi trận · ${r.maxPowerDrops}.` :
      'Mỗi trận có 75% cơ hội nhận ít nhất 1 mảnh, tối đa 2 mảnh. Mỗi mảnh tăng vĩnh viễn 1% sát thương cho một loại trụ ngẫu nhiên.',
      'Vạch xanh xám biểu thị mức giáp cố định. Vạch máu ngắn dần khi quái bị thương.'
    ]){
      const item=document.createElement('li'); item.textContent=tip; instructionsList.append(item);
    }
  }
  if (isCampaign(config)) {
    const gallery = document.createElement('a');
    gallery.href = '/src/bench/towers.html';
    gallery.target = '_blank';
    gallery.rel = 'noopener';
    gallery.className = 'tower-gallery';
    gallery.textContent = 'Xem kho tháp 3D ↗';
    guide.append(gallery);
  }
  const shortcut = (e: KeyboardEvent) => {
    if (disposed || confirmDialog.open || terminalOpen || catalog?.dialog.open || shop?.dialog.open || story?.dialog.open || comparison?.open || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing) return;
    if ((e.target as HTMLElement | null)?.matches?.('input, textarea, select, [contenteditable]')) return;
    const key = e.key.toLowerCase();
    if(key==='escape' && currentState.aiming){controls.aimStrike?.(false);e.preventDefault();return;}
    const button = key === 'm' ? expand : key === 'p' ? pauseBtn : key === 'n' ? startWaveBtn
      : key === 'escape' ? cancelBuildBtn : /^[1-8]$/.test(key) ? Array.from(towerBuildButtons.values())[Number(key)-1] : null;
    if (button && !button.disabled) {
      e.preventDefault();
      button.click();
    }
  };
  document.addEventListener('keydown', shortcut);

  bottomGrid.append(tacticalColumn, waveColumn, feedbackBox, legend);
  bottomGrid.append(controlsGroup);
  const notices = rewardNotices(progress);
  container.append(topBar, bottomGrid, notices.region);

  // Terminal Overlay (won / lost)
  const terminalOverlay = document.createElement('div');
  terminalOverlay.className = 'hud-terminal-overlay hud-hidden';
  terminalOverlay.setAttribute('role', 'dialog');
  terminalOverlay.setAttribute('aria-modal', 'true');
  terminalOverlay.inert = true;

  const terminalCard = document.createElement('div');
  terminalCard.className = 'hud-panel hud-terminal-card';

  const terminalTitle = document.createElement('h2');
  terminalTitle.id = `hud-terminal-title-${hudUid}`;
  terminalTitle.className = 'hud-terminal-title';

  const terminalMsg = document.createElement('p');
  terminalMsg.id = `hud-terminal-message-${hudUid}`;
  terminalMsg.className = 'hud-terminal-message';

  terminalOverlay.setAttribute('aria-labelledby', terminalTitle.id);
  terminalOverlay.setAttribute('aria-describedby', terminalMsg.id);

  const terminalRestartBtn = document.createElement('button');
  terminalRestartBtn.type = 'button';
  terminalRestartBtn.className = 'hud-btn hud-btn-primary';
  terminalRestartBtn.textContent = 'Chơi lại trận mới';
  terminalRestartBtn.onclick = confirmRestart;

  const sceneImage=document.createElement('img');
  sceneImage.className='ending-image';
  sceneImage.hidden=true;
  const summary=document.createElement('dl');
  summary.className='battle-summary';
  const metrics=['Đợt đã vượt qua',config.stage===5?'Độ bền đoàn xe':'Độ bền căn cứ','Thời gian trận'].map(label=>{
    const group=document.createElement('div');
    const key=document.createElement('dt'),value=document.createElement('dd');
    key.textContent=label;
    group.append(key,value);
    summary.append(group);
    return value;
  });
  const actions=document.createElement('div');
  actions.className='battle-actions';
  actions.append(terminalRestartBtn);
  terminalCard.append(sceneImage,terminalTitle,terminalMsg,summary,actions);
  if(shop){
    terminalCard.insertBefore(reward,actions);
    spend.onclick=()=>shop.open(terminalOverlay,true,()=>spend.focus());
  }
  if(config.stage) terminalCard.append(languagePicker());
  const destination=stages.at(config.stage??0)??1;
  const travel=document.createElement('button');
  if(campaign){
    travel.type='button';
    travel.className='hud-btn hud-btn-primary';
    travel.textContent=destination===1?'← Màn 01 · Tiền đồn khai khoáng':'Màn '+String(destination).padStart(2,'0')+' · '+stories[destination].place+' →';
    travel.onclick=()=>campaign.change(destination);
    actions.append(travel);
    if (campaign.profile) actions.append(profileButton());
  }
  terminalOverlay.append(terminalCard);
  container.append(terminalOverlay, confirmDialog);

  // Stop canvas pointer leakage on interactive panels
  const stopProp = (e: Event) => e.stopPropagation();
  const interactivePanels = [
    quickActions,
    topBar,
    buildPanel,
    readoutPanel,
    assetNotice,
    introNotice,
    feedbackBox,
    controlsGroup,
    waveActionsPanel,
    buildInfo,
    instructionsPanel,
    terminalOverlay,
    terminalCard,
  ];
  for (const panel of interactivePanels) {
    panel.addEventListener('pointerdown', stopProp);
    panel.addEventListener('pointermove', stopProp);
    panel.addEventListener('wheel', stopProp);
  }

  root.append(container);

  const getModalFocusables = (): HTMLElement[] => {
    const candidates = Array.from(
      terminalOverlay.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    return candidates.filter(el => !el.classList.contains('hud-hidden'));
  };

  const applyTerminalIsolation = () => {
    topBar.inert = true;
    topBar.setAttribute('aria-hidden', 'true');
    bottomGrid.inert = true;
    bottomGrid.setAttribute('aria-hidden', 'true');

    inertedSiblings.length = 0;
    const parent = root.parentElement;
    if (parent) {
      for (const child of Array.from(parent.children)) {
        if (
          child !== root
          && child instanceof HTMLElement
          && child.tagName !== 'SCRIPT'
          && child.tagName !== 'STYLE'
        ) {
          inertedSiblings.push({
            el: child,
            hadInert: child.inert,
            prevAriaHidden: child.getAttribute('aria-hidden'),
          });
          child.inert = true;
          child.setAttribute('aria-hidden', 'true');
        }
      }
    }
  };

  const restoreBackgroundIsolation = () => {
    topBar.inert = false;
    topBar.removeAttribute('aria-hidden');
    bottomGrid.inert = false;
    bottomGrid.removeAttribute('aria-hidden');

    for (const entry of inertedSiblings) {
      entry.el.inert = entry.hadInert;
      if (entry.prevAriaHidden === null) {
        entry.el.removeAttribute('aria-hidden');
      } else {
        entry.el.setAttribute('aria-hidden', entry.prevAriaHidden);
      }
    }
    inertedSiblings.length = 0;
  };

  const openTerminalModal = () => {
    if (terminalOpen) return;
    terminalOpen = true;
    const active = document.activeElement;
    previousFocus = active instanceof HTMLElement && !terminalOverlay.contains(active) ? active : null;
    applyTerminalIsolation();
    terminalOverlay.inert = false;
    terminalOverlay.classList.remove('hud-hidden');
    document.addEventListener('keydown', onDocumentKeyDown, true);
    document.addEventListener('focusin', onDocumentFocusIn, true);
    if (previousFocus) {
      previousFocus.blur();
    }
    terminalRestartBtn.focus({preventScroll:true});
    terminalCard.scrollTop=0;
  };

  const closeTerminalModal = (restoreFocus: boolean) => {
    if (!terminalOpen) return;
    terminalOpen = false;
    progress?.endVictory();
    document.removeEventListener('keydown', onDocumentKeyDown, true);
    document.removeEventListener('focusin', onDocumentFocusIn, true);
    terminalOverlay.classList.add('hud-hidden');
    terminalOverlay.inert = true;
    restoreBackgroundIsolation();
    if (
      restoreFocus
      && previousFocus
      && previousFocus.isConnected
      && !previousFocus.hasAttribute('disabled')
      && !previousFocus.inert
    ) {
      previousFocus.focus();
    }
    previousFocus = null;
  };

  const onDocumentKeyDown = (e: KeyboardEvent) => {
    if (disposed || !terminalOpen || !container.isConnected) return;

    if (confirmDialog.open || shop?.dialog.open) return;
    if (e.key === 'Tab') {
      const focusables = getModalFocusables();
      if (focusables.length === 0) return;
      const active = document.activeElement as HTMLElement | null;
      const idx = active ? focusables.indexOf(active) : -1;
      let nextIdx: number;
      if (idx === -1) {
        nextIdx = e.shiftKey ? focusables.length - 1 : 0;
      } else if (e.shiftKey) {
        nextIdx = idx <= 0 ? focusables.length - 1 : idx - 1;
      } else {
        nextIdx = idx >= focusables.length - 1 ? 0 : idx + 1;
      }
      e.preventDefault();
      e.stopPropagation();
      focusables[nextIdx].focus();
      return;
    }

    const target = e.target;
    if (target instanceof Node && !terminalOverlay.contains(target)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onDocumentFocusIn = (e: FocusEvent) => {
    if (disposed || confirmDialog.open || !terminalOpen || !container.isConnected) return;
    const target = e.target;
    if (target instanceof Node && !terminalOverlay.contains(target)) {
      const focusables = getModalFocusables();
      focusables[0]?.focus();
    }
  };

  let currentState = initial;

  const applyFeedback = (msg: string, type: 'info' | 'success' | 'error') => {
    if (feedbackBox.textContent !== msg) {
      feedbackBox.textContent = msg;
    }
    const targetClass = `hud-panel hud-feedback-box hud-feedback-${type}`;
    if (feedbackBox.className !== targetClass) {
      feedbackBox.className = targetClass;
    }
  };

  const updateReadout = (snapshotTowers: readonly TowerSnapshot[]) => {
    let activeTower: TowerSnapshot | undefined;
    if (selectedExistingTowerId !== null) {
      activeTower = snapshotTowers.find(t => t.id === selectedExistingTowerId);
      if (!activeTower) selectedExistingTowerId = null;
    }

    if (!activeTower && currentState.hoverCell) {
      const hc = currentState.hoverCell;
      activeTower = snapshotTowers.find(t =>
        hc.x >= t.cell.x && hc.x < t.cell.x + t.footprint.width &&
        hc.z >= t.cell.z && hc.z < t.cell.z + t.footprint.depth,
      );
    }

    if (!activeTower && snapshotTowers.length > 0) {
      activeTower = snapshotTowers[snapshotTowers.length - 1];
    }

    // Update chips list only when tower IDs actually change
    const currentChips = Array.from(towerChipList.children) as HTMLButtonElement[];
    const towerIds = snapshotTowers.map(t => t.id);
    const chipIds = currentChips.map(c => Number(c.dataset.id));
    const sameList = towerIds.length === chipIds.length && towerIds.every((id, i) => id === chipIds[i]);

    if (!sameList) {
      towerChipList.replaceChildren();
      for (const t of snapshotTowers) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'hud-btn hud-tower-chip';
        chip.dataset.id = String(t.id);
        chip.textContent = `#${t.id} (${t.cell.x},${t.cell.z})`;
        chip.onclick = () => {
          selectedExistingTowerId = t.id;
          controls.inspectTower(t.id);
          updateReadout(currentState.snapshot.towers);
        };
        towerChipList.append(chip);
      }
    }

    for (const chip of towerChipList.children as HTMLCollectionOf<HTMLButtonElement>) {
      chip.classList.toggle('hud-btn-active', Number(chip.dataset.id) === activeTower?.id);
    }

    tactics?.render(currentState,activeTower);
    readoutDetails.hidden = !activeTower;
    const anchor=currentState.towerAnchor;
    quickActions.hidden=!anchor || !activeTower || activeTower.id!==currentState.inspectedTowerId ||
      currentState.aiming===true || ['won','lost'].includes(currentState.snapshot.phase);
    if (activeTower) {
      towerName.textContent = getTowerName(activeTower.towerType)+' #'+activeTower.id;
      towerLevel.textContent = activeTower.level===4?'Siêu vũ khí':'Cấp '+activeTower.level;
      readoutPrompt.classList.add('hud-hidden');
      readoutContent.classList.remove('hud-hidden');
      readoutActions.classList.remove('hud-hidden');

      const towerConfig = config.towers.find(t => t.type === activeTower!.towerType);
      const levelConfig = towerConfig?.levels.find(l => l.level === activeTower!.level);
      const stats = levelConfig && specialize(matchStats(levelConfig.stats,activeTower.towerType,currentState.snapshot),activeTower.towerType,activeTower.branch);

      const deployText = activeTower.state === 'deploying'
        ? `${UI_TEXTS.deployingStatus} (${Math.floor(activeTower.deployProgress * 100)}%)`
        : UI_TEXTS.readyStatus;

      const targetText = activeTower.targetId !== null
        ? UI_TEXTS.targetFormat(activeTower.targetId)
        : UI_TEXTS.targetNone;

      roTypeVal.textContent = `${getTowerName(activeTower.towerType)} #${activeTower.id}`;
      roLevelVal.textContent = activeTower.level===4?'Siêu vũ khí':`Cấp ${activeTower.level} / ${towerConfig?.levels.length ?? 1}`;
      roCellVal.textContent = `(${activeTower.cell.x}, ${activeTower.cell.z})`;
      roStatusVal.textContent = deployText;
      roDamageVal.textContent = stats ? String(+stats.damage.toFixed(2)) : '40';
      roRangeVal.textContent = stats ? `${effectiveRange(stats.range,currentState.snapshot)} ô` : '5.0 ô';
      roCooldownVal.textContent = stats ? `${stats.cooldownTicks} tick (${(stats.cooldownTicks / 30).toFixed(1)}s)` : '30 tick';
      roBlastVal.textContent = stats ? `${stats.blastRadius} ô` : '1.5 ô';
      roTraitVal.textContent = stats ? formatWeaponTrait(stats) : 'Tiêu chuẩn';
      const sell = querySell(config,currentState.snapshot,activeTower.id);
      roCostVal.textContent = levelConfig ? `${levelConfig.cost} (Hoàn: ${sell.refund})` : '100';
      roTargetVal.textContent = targetText;

      const snap = currentState.snapshot;
      const isTerminal = snap.phase === 'won' || snap.phase === 'lost';
      const up = queryUpgrade(config, snap, activeTower.id);
      const nextSeconds=up.nextLevel && towerConfig
        ? towerConfig.levels[up.nextLevel-1].stats.deployTicks/30 : 0;
      if(config.stage && activeTower.state==='deploying'){
        upgradeBtn.textContent=(activeTower.upgradingTo===4?'Siêu vũ khí':'Cấp '+(activeTower.upgradingTo??1))+' · '+Math.floor(activeTower.deployProgress*100)+'%';
        upgradeBtn.disabled=true;
      }else if(up.nextLevel===4){
        const count=eliteCount(snap), limit=eliteLimit(snap);
        upgradeBtn.textContent=(count>=limit?'Hết suất Siêu vũ khí':'Siêu vũ khí miễn phí · '+nextSeconds+'s')+' ('+count+'/'+limit+')';
        upgradeBtn.disabled=currentState.paused||isTerminal||!up.verdict.accepted;
      }else if (up.nextLevel !== null) {
        upgradeBtn.textContent = UI_TEXTS.upgradeLabel(up.nextLevel, up.cost)+(config.stage?' · '+nextSeconds+'s':'');
        upgradeBtn.disabled = currentState.paused || isTerminal || !up.verdict.accepted;
      } else {
        upgradeBtn.textContent = UI_TEXTS.maxLevelReached;
        upgradeBtn.disabled = true;
      }
      upgradeBtn.onclick = () => {
        if (currentState.paused) return;
        controls.upgradeTower(activeTower!.id);
      };


      sellBtn.textContent = UI_TEXTS.sellLabel(sell.refund);
      sellBtn.disabled = currentState.paused || isTerminal || !sell.verdict.accepted;
      sellBtn.onclick = () => {
        if (currentState.paused) return;
        controls.sellTower(activeTower!.id);
      };
      if(anchor && !quickActions.hidden){
        quickUpgrade.disabled=upgradeBtn.disabled;
        quickSell.disabled=sellBtn.disabled;
        quickUpgrade.textContent=activeTower.state==='deploying'?Math.floor(activeTower.deployProgress*100)+'%':
          up.nextLevel===4 ? (eliteCount(snap)>=eliteLimit(snap)?'Hết suất Siêu vũ khí':'Siêu vũ khí miễn phí') :
          up.nextLevel===null?UI_TEXTS.maxLevelReached:'Nâng cấp · '+up.cost;
        quickSell.textContent='Bán · +'+sell.refund;
        quickUpgrade.title=upgradeBtn.textContent;
        quickSell.title=sellBtn.textContent;
        const x=Math.max(anchor.left+120,Math.min(anchor.right-120,anchor.x));
        quickActions.style.left=Math.round(x)+'px';
        quickActions.style.top=Math.round(anchor.y-anchor.top<90?anchor.y+26:anchor.y-84)+'px';
      }
    } else {
      readoutPrompt.classList.remove('hud-hidden');
      readoutContent.classList.add('hud-hidden');
      readoutActions.classList.add('hud-hidden');
    }
  };

  const render = (
    state: GameReadModel,
    results?: readonly CommandResult[],
    events?: readonly SimEvent[],
  ) => {
    currentState = state;
    const snap = state.snapshot;

    // Safe textContent updates
    if(config.stage){
      const limit=eliteLimit(snap);
      const free=limit-eliteCount(snap);
      const value=free+'/'+limit;
      if(remaining.textContent!==value){
        remaining.textContent=value;
        gained.textContent='+'+(limit-(config.rules?.rewards.initialSlots??initialEliteLimit));
        slots.classList.toggle('full',free===0);
      }
    }
    moneyVal.textContent = String(snap.money);
    durabilityVal.textContent = `${snap.baseDurability}`;
    waveVal.textContent = `${snap.wave.current} / ${snap.wave.total}`;


    phaseBadge.className = `hud-phase-badge phase-${snap.phase}`;

    // Pause / Speed buttons
    pauseBtn.textContent = state.paused ? UI_TEXTS.resume : UI_TEXTS.pause;
    pauseBtn.classList.toggle('hud-btn-active', state.paused);
    speed1Btn.classList.toggle('hud-btn-active', state.speed === 1);
    speed2Btn.classList.toggle('hud-btn-active', state.speed === 2);

    // Build mode buttons (mutating interactions disabled while paused or terminal)
    const isTerminal = snap.phase === 'won' || snap.phase === 'lost';
    if (buildTankBtn) {
      buildTankBtn.classList.toggle('hud-btn-active', state.selectedTower === 'tank');
      buildTankBtn.textContent = state.selectedTower === 'tank' ? UI_TEXTS.buildModeActive : UI_TEXTS.buildModeInactive;
      buildTankBtn.disabled = state.paused || isTerminal;
      tankStatsSummary.textContent = UI_TEXTS.tankStatsSummary;
    } else {
      for (const towerDef of config.towers) {
        const btn = towerBuildButtons.get(towerDef.type);
        if (!btn) continue;
        const lock = getTowerLockInfo(config, snap, towerDef.type);
        const l1 = towerDef.levels[0];
        const locked = !lock.unlocked;
        const label = locked ? UI_TEXTS.lockedWaveLabel(lock.unlockWave) : '';
        const note = btn.querySelector('small')!;
        if (note.textContent !== label) note.textContent = label;
        btn.disabled = locked || state.paused || isTerminal;
        btn.classList.toggle('hud-tower-btn-locked', locked);
        btn.classList.toggle('unaffordable', !locked && snap.money < l1.cost);
        const selected = !locked && state.selectedTower === towerDef.type;
        btn.classList.toggle('hud-btn-active', selected);
        btn.setAttribute('aria-pressed', String(selected));
      }
      if (state.selectedTower) {
        const selDef = config.towers.find(t => t.type === state.selectedTower);
        if (selDef) {
          const l1 = selDef.levels[0];
          tankStatsSummary.textContent = `${getTowerName(selDef.type)}: ${getTowerRole(selDef.type,l1.stats)} ${config.stage?counterHint(selDef.type):''} ${formatTowerStatsSummary(selDef, {...matchStats(l1.stats,selDef.type,snap),range:effectiveRange(l1.stats.range,snap)}, l1.cost)}`;
        }
      } else {
        tankStatsSummary.textContent = 'Chọn một loại tháp để xem thông số và đặt lên bản đồ.';
      }
    }
    cancelBuildBtn.disabled = state.paused || isTerminal || state.selectedTower === null;

    // Start wave button logic: valid only in preparing or intermission, with next wave available, and not paused
    const canStartWave = !state.paused
      && (snap.phase === 'preparing' || snap.phase === 'intermission')
      && snap.wave.next !== null;
    startWaveBtn.disabled = !canStartWave;
    autoButton.hidden = state.autoWave === undefined;
    autoButton.disabled = isTerminal;
    autoButton.setAttribute('aria-pressed', String(!!state.autoWave));
    const timerLabel = state.waveSeconds === undefined ? '' : ' · ' + state.waveSeconds + 's';
    const autoLabel = (state.autoWave ? 'Tự động bật' : 'Tự động tắt') + timerLabel;
    if (autoButton.textContent !== autoLabel) autoButton.textContent = autoLabel;
    autoButton.classList.toggle('countdown-end', (state.waveSeconds ?? 10) <= 3);

    if (snap.phase === 'combat') {
      startWaveBtn.textContent = UI_TEXTS.waveInProgress;
    } else if (snap.wave.next === null && (snap.phase === 'won' || snap.phase === 'lost' || snap.wave.completed >= snap.wave.total)) {
      startWaveBtn.textContent = UI_TEXTS.allWavesCompleted;
    } else {
      const bonus=snap.phase==='intermission' && snap.intermissionTick!==undefined && isCampaign(config)
        ? earlyReward(snap.tick-snap.intermissionTick):0;
      startWaveBtn.textContent=UI_TEXTS.startWave+(bonus?'  +'+bonus:'');
    }

    // Wave Preview (grouped Vietnamese enemy breakdown)
    if (snap.wave.next !== null && snap.wave.next <= config.waves.length) {
      const wavePreview = getWavePreview(config, snap.wave.next);
      if (wavePreview) {
        const elites=config.waves[wavePreview.wave-1].spawns.filter(e=>e.boss);
        const groups=wavePreview.groups.flatMap(g=>{
          const count=g.count-elites.filter(e=>e.enemyType===g.enemyType).length;
          return count?[(config.stage===4 && g.enemyType==='splitter'?'Bọ mẹ':getEnemyName(g.enemyType))+' ×'+count]:[];
        });
        groups.unshift(...elites.map(e=>bosses[e.boss!].name));
        const breakdown=groups.join(', ');
        wavePreviewText.textContent = `Đợt kế tiếp: ${wavePreview.wave} (${wavePreview.totalEnemies} quái vật) — ${breakdown}`;
      }
    } else {
      wavePreviewText.textContent = 'Không còn đợt quái nào tiếp theo.';
    }

    // Gradual Introductions Notice for M2 campaigns
    const introWave = config.waves.length > 2 && !(config.waves.length===3 && config.waves[0].spawns.some(e=>e.boss))
      ? (snap.phase === 'combat' ? snap.wave.current : snap.wave.next)
      : null;
    if (introWave !== null) {
      const intro = getWaveIntroductions(schedule, introWave);
      if (intro.newTowers.length > 0 || intro.newEnemies.length > 0) {
        const lines: string[] = [`Đợt ${introWave} — Giới thiệu mới:`];
        for (const t of intro.newTowers) {
          lines.push(`• Mở khóa tháp: ${t.name} — ${t.role} (${t.counterNote})`);
        }
        for (const e of intro.newEnemies) {
          lines.push(`• Quái vật mới: ${e.name} — ${e.trait} Khắc chế: ${e.counterNote}`);
        }
        const msg = lines.join('\n');
        if (introNotice.textContent !== msg) {
          introNotice.textContent = msg;
        }
        introNotice.classList.remove('hud-hidden');
      } else {
        introNotice.classList.add('hud-hidden');
      }
    } else {
      introNotice.classList.add('hud-hidden');
    }

    // Hover tracking to clear sticky command feedback when moving to a new cell
    const hoverKey = state.hoverCell ? `${state.hoverCell.x},${state.hoverCell.z}` : null;
    if (hoverKey !== lastHoverKey) {
      lastHoverKey = hoverKey;
      commandFeedbackSticky = false;
    }

    // Sync presentation tower inspection from read model
    if (state.inspectedTowerId !== lastInspectedTowerId) {
      lastInspectedTowerId = state.inspectedTowerId;
      selectedExistingTowerId = state.inspectedTowerId;
    }

    // Timed upgrades finish independently of the command that started them.
    const upgraded=events?.filter(e=>e.type==='TowerUpgraded').at(-1);
    const completion=upgraded && (upgraded.level===4
      ? 'Siêu vũ khí đã sẵn sàng · Chọn nhánh cho trụ #'+upgraded.towerId+'.'
      : UI_TEXTS.upgradeSuccess(getTowerName(upgraded.towerType),upgraded.level,upgraded.cost));
    if(completion){
      lastCommandMessage=completion;
      lastCommandType='success';
      commandFeedbackSticky=true;
    }
    // Command results feedback
    if (results && results.length > 0) {
      const lastResult = results[results.length - 1];
      commandFeedbackSticky = true;
      if (lastResult.accepted) {
        const builtEvents = events?.filter((e): e is Extract<SimEvent, { type: 'TowerBuilt' }> => e.type === 'TowerBuilt');
        const lastBuiltEvent = builtEvents?.[builtEvents.length - 1];
        const soldEvents = events?.filter((e): e is Extract<SimEvent, { type: 'TowerSold' }> => e.type === 'TowerSold');
        const lastSoldEvent = soldEvents?.[soldEvents.length - 1];

        if (lastBuiltEvent) {
          lastCommandMessage = lastBuiltEvent.towerType === 'tank' && isPrototypeSingleTower
            ? UI_TEXTS.buildSuccess
            : UI_TEXTS.buildTowerSuccess(getTowerName(lastBuiltEvent.towerType));
          if (state.inspectedTowerId === null) {
            selectedExistingTowerId = lastBuiltEvent.towerId;
          }
        } else if (lastSoldEvent) {
          lastCommandMessage = UI_TEXTS.sellSuccess(
            getTowerName(lastSoldEvent.towerType),
            lastSoldEvent.refund,
          );
        } else if(lastResult.action){
          const action=lastResult.action;
          if(action==='nuclear') lastCommandMessage='Đã kích hoạt Hạt nhân.';
          else if(action==='freeze') lastCommandMessage='Đã đóng băng quái trong 3 giây.';
          else if(action==='surge') lastCommandMessage='Tăng 50% sát thương trực tiếp trong 6 giây.';
          else if(action==='power'||action==='reach') lastCommandMessage='Đã chọn nhánh cho trụ #'+lastResult.entityId+'.';
          else lastCommandMessage='Ưu tiên '+priorities[action].toLowerCase()+' · Trụ #'+lastResult.entityId;
        } else if(completion && lastResult.bonus===undefined){
          lastCommandMessage=completion;
        } else if(snap.towers.some(t=>t.id===lastResult.entityId && t.upgradingTo)){
          lastCommandMessage='Đang nâng cấp · Trụ tạm ngừng hoạt động.';
        } else if (snap.phase === 'combat') {
          lastCommandMessage = UI_TEXTS.startWaveSuccess+(lastResult.bonus?'  +'+lastResult.bonus+' tiền gọi sớm':'');
        } else {
          lastCommandMessage = UI_TEXTS.buildSuccess;
        }
        lastCommandType = 'success';
      } else {
        lastCommandMessage = getRejectReasonMessage(lastResult.reason);
        lastCommandType = 'error';
      }
    }

    if (state.paused) {
      applyFeedback(UI_TEXTS.pausedNotice, 'info');
    } else if(state.aiming) {
      applyFeedback('Chọn tâm nổ · Bán kính 3 ô · Esc để huỷ','info');
    } else if (commandFeedbackSticky) {
      applyFeedback(lastCommandMessage, lastCommandType);
    } else if (state.selectedTower && state.hoverCell && state.preview) {
      if (state.preview.verdict.accepted) {
        const msg = state.selectedTower === 'tank' && state.preview.cost === 100
          ? UI_TEXTS.previewValid
          : UI_TEXTS.previewValidTower(getTowerName(state.selectedTower), state.preview.cost);
        applyFeedback(msg, 'success');
      } else {
        applyFeedback(getRejectReasonMessage(state.preview.verdict.reason), 'error');
      }
    } else {
      applyFeedback(lastCommandMessage, lastCommandType);
    }

    // Creature asset readiness / degraded fallback notice
    const assetStatus = state.creatureAssetStatus ?? 'ready';
    if (assetStatus === 'loading') {
      if (assetNotice.textContent !== UI_TEXTS.creatureAssetLoading) {
        assetNotice.textContent = UI_TEXTS.creatureAssetLoading;
      }
      assetNotice.className = 'hud-panel hud-asset-notice hud-asset-loading';
      assetNotice.setAttribute('role', 'status');
    } else if (assetStatus === 'error') {
      if (assetNotice.textContent !== UI_TEXTS.creatureAssetError) {
        assetNotice.textContent = UI_TEXTS.creatureAssetError;
      }
      assetNotice.className = 'hud-panel hud-asset-notice hud-asset-error';
      assetNotice.setAttribute('role', 'alert');
    } else {
      if (assetNotice.textContent !== '') {
        assetNotice.textContent = '';
      }
      assetNotice.className = 'hud-panel hud-asset-notice hud-hidden';
      assetNotice.setAttribute('role', 'status');
    }

    briefing.hidden = introNotice.classList.contains('hud-hidden');
    const heading = introWave === null ? '' : 'Có gì mới ở đợt ' + introWave + '?';
    if (briefingTitle.textContent !== heading) briefingTitle.textContent = heading;
    pauseBtn.setAttribute('aria-pressed', String(state.paused));
    speed1Btn.setAttribute('aria-pressed', String(state.speed === 1));
    speed2Btn.setAttribute('aria-pressed', String(state.speed === 2));
    phaseBadge.textContent = (state.paused ? 'Tạm dừng' : getPhaseLabel(snap.phase)) + timerLabel;
    waveStat.style.setProperty('--progress', (100 * snap.wave.completed / snap.wave.total) + '%');
    updateReadout(snap.towers);

    // Terminal Overlay
    if(isTerminal){
      if(terminalOpen && terminalCard.dataset.outcome===snap.phase) return;
      terminalCard.dataset.outcome=snap.phase;
      const ending=campaign && config.stage && snap.phase==='won' ? stories[config.stage] : null;
      terminalCard.classList.toggle('has-ending',!!ending);
      sceneImage.hidden=!ending;
      if(ending){
        sceneImage.alt=ending.alt;
        sceneImage.src=ending.image;
      }
      const seconds=Math.floor(snap.tick*SIM_DT);
      metrics[0].textContent=snap.wave.completed+' / '+snap.wave.total;
      metrics[1].textContent=Math.max(0,snap.baseDurability)+' / '+config.baseDurability;
      metrics[2].textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    }
    if (snap.phase === 'won') {
      terminalTitle.textContent = UI_TEXTS.winTitle;
      terminalTitle.className = 'hud-terminal-title won';
      if (!terminalOpen) {
        if(progress && config.stage){
          const prior=progress.points;
          const starsWon=progress.win(config.stage,snap.baseDurability,config.baseDurability,starRules,
            campaign?.completed?0:snap.money);
          reward.hidden=false;
          rating.textContent=stars(starsWon)+'  +'+(progress.points-prior)+' điểm';
          if(!progress.saved) criteria.textContent='Không lưu được trên trình duyệt này.';
        }
        campaign?.clear();
        refreshStages();
      }
      travel.classList.remove('hud-hidden');
      terminalMsg.textContent = campaign && config.stage
        ? stories[config.stage].ending + (destination===1?'':' Đã mở '+stories[destination].place+' · '+campaignWaveCount(destination)+' đợt.')
        : UI_TEXTS.winMessage;
      openTerminalModal();
    } else if (snap.phase === 'lost') {
      reward.hidden=true;
      terminalTitle.textContent = UI_TEXTS.lossTitle;
      terminalTitle.className = 'hud-terminal-title lost';
      travel.classList.toggle('hud-hidden',destination!==1 && !(campaign?.available?.(destination) ?? (destination===2 && campaign?.unlocked)));
      terminalMsg.textContent = config.stage===5?'Đoàn xe đã bị chặn. Hãy đặt Gatling gần hang đỏ khi quái đổi hướng.':UI_TEXTS.lossMessage;
      openTerminalModal();
    } else {
      closeTerminalModal(true);
    }
  };

  // Initial render
  render(initial);

  // Match-scoped subscription
  const unsubscribe = subscribe(update => {
    if (disposed) return;
    notices.receive(update,slots);
    const next=update.state;
    // Babylon interpolates between ticks. Avoid rewriting the HUD on an
    // interpolation-only frame, but keep camera anchors and controls responsive.
    if (next.snapshot!==currentState.snapshot || update.events.length || update.results.length ||
        next.selectedTower!==currentState.selectedTower || next.inspectedTowerId!==currentState.inspectedTowerId ||
        next.aiming!==currentState.aiming || next.paused!==currentState.paused || next.speed!==currentState.speed ||
        next.autoWave!==currentState.autoWave || next.waveSeconds!==currentState.waveSeconds ||
        next.creatureAssetStatus!==currentState.creatureAssetStatus || next.preview!==currentState.preview ||
        next.hoverCell?.x!==currentState.hoverCell?.x || next.hoverCell?.z!==currentState.hoverCell?.z ||
        next.towerAnchor?.x!==currentState.towerAnchor?.x || next.towerAnchor?.y!==currentState.towerAnchor?.y) {
      render(next, update.results, update.events);
    }
    sound?.update(update);
  });

  const stopLanguage=localize(container);
  if(initial.epoch===0 && initial.snapshot.phase==='preparing') story?.open(initial.paused);
  return {
    dispose() {
      stopLanguage();
      if (disposed) return;
      disposed = true;
      if (confirmDialog.open) confirmDialog.close();
      unsubscribe();
      notices.dispose();
      catalog?.dispose();
      sound?.dispose();
      removeStageListeners();
      document.removeEventListener('keydown', shortcut);
      document.removeEventListener('keydown', onDocumentKeyDown, true);
      document.removeEventListener('focusin', onDocumentFocusIn, true);
      if (terminalOpen) {
        const canRestoreExternal = Boolean(previousFocus && !container.contains(previousFocus));
        closeTerminalModal(canRestoreExternal);
      } else {
        restoreBackgroundIsolation();
      }
      for (const panel of interactivePanels) {
        panel.removeEventListener('pointerdown', stopProp);
        panel.removeEventListener('pointermove', stopProp);
        panel.removeEventListener('wheel', stopProp);
      }
      container.remove();
    },
  };
}
