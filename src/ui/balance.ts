import { balanceDocument, balanceStore, readBalanceDocument } from '../app/balance';
import type { Profile } from '../app/profiles';
import { balanceIssue, bossTypes, configuredLevel, enemyTypes, fields, groups, towerTypes, valueOf, type Balance, type Field } from '../data/balance';
import { levels } from '../data/campaign';
import { defaultCombat, defaultRewards } from '../sim/rules';
import { slotChancePerBoss } from '../sim/rewards';
import { stages, type Stage } from '../sim/stages';
import { bossArmor, bosses } from '../sim/tactics';
import { getEnemyName, getTowerName } from './strings';
import { languagePicker, translate } from './language';
import './balance.css';

const icons = {
  settings:'M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M10 4h4v4h-4zM15 10h4v4h-4zM6 16h4v4H6z',
  rewards:'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C3 9 3 2 7 3c3 0 5 5 5 5s2-5 5-5c4-1 4 6-5 5Z',
  stars:'m12 2 3 6.5 7 .9-5.2 5 1.4 7-6.2-3.5-6.2 3.5 1.4-7-5.2-5 7-.9Z',
  towers:'M4 21h16M6 21V10H4V4h4v3h3V4h2v3h3V4h4v6h-2v11M10 21v-6h4v6',
  enemies:'M8 8V6a4 4 0 0 1 8 0v2M6 8h12v7a6 6 0 0 1-12 0zM6 10 2 7M18 10l4-3M6 14H2m16 0h4M7 18l-4 3m14-3 4 3M12 8v13',
  bosses:'M3 8 2 3l6 4 4-4 4 4 6-4-1 5-2 10-7 4-7-4Z M7 12l3 2m7-2-3 2',
  growth:'M3 3v18h18M6 16l5-6 4 3 6-9m-6 0h6v6',
  back:'M3 10a9 9 0 1 1 2 8M3 4v6h6', close:'M5 5l14 14M19 5 5 19',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5', upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  check:'m4 12 5 5L20 6', eye:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
};
const icon = (name: keyof typeof icons) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`;
export const settingsIcon = icon('settings');
const sections = {
  rewards:'Phần thưởng', stars:'Sao & nâng cấp', towers:'Tháp phòng thủ',
  enemies:'Quái thường', bosses:'Boss', growth:'Màn & đợt'
};
type Section = keyof typeof sections;
const ids = Object.keys(sections) as Section[];
const num = (v: number) => String(Number(v.toFixed(4)));
const option = (id: number | string, name: string, selected: boolean) =>
  `<option value="${id}"${selected ? ' selected' : ''}>${name}</option>`;

export function openBalance(parent: HTMLElement, profile: Profile, onSaved: () => void) {
  const store = balanceStore(profile.id);
  const original = store.read();
  let draft: Balance = {...original.values};
  let section: Section = 'rewards', stage: Stage = 1, wave = 1;
  let tower = towerTypes[0], level = 1, boss = bossTypes[0];
  let enemy: typeof enemyTypes[number] | 'mother' = enemyTypes[0];
  const dialog = document.createElement('dialog');
  dialog.className = 'balance-page';
  dialog.setAttribute('aria-labelledby', 'balance-title');
  dialog.innerHTML = `<header class="bal-header">
    <div class="bal-brand">${settingsIcon}<h1 id="balance-title">Quản trị chiến dịch</h1></div>
    <strong translate="no"></strong>
    <button class="bal-close" aria-label="Đóng">${icon('close')}</button>
  </header>
  <div class="bal-body">
    <nav aria-label="Cấu hình chiến dịch">${ids.map(id =>
      `<button data-section="${id}">${icon(id)}${sections[id]}</button>`).join('')}</nav>
    <div class="bal-editor"></div>
    <aside>
      <h2>${icon('eye')}Xem trước</h2>
      <div class="bal-pickers"></div>
      <div class="bal-preview"></div>
    </aside>
    <div class="bal-tools">
      <button data-action="export">${icon('download')}Xuất JSON</button>
      <button data-action="import">${icon('upload')}Nhập JSON</button>
      <input type="file" accept=".json,application/json" hidden>
      <button data-action="reset">${icon('back')}Về mặc định</button>
    </div>
  </div>
  <footer class="bal-footer">
    <p role="status" aria-live="polite"></p>
    <button data-action="fix" hidden>Sửa lỗi</button>
    <button data-action="cancel">Hủy</button>
    <button data-action="save">${icon('check')}Lưu cấu hình</button>
  </footer>`;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
  const action = (name: string) => find<HTMLButtonElement>('[data-action="' + name + '"]');
  const editor = find('.bal-editor'), preview = find('.bal-preview'), status = find('[role=status]');
  const save = action('save'), file = find<HTMLInputElement>('input[type=file]');
  find('.bal-header strong').textContent = profile.name;
  const close = () => { dialog.close(); dialog.remove(); };
  find('.bal-close').before(languagePicker(true));
  find('.bal-close').onclick = action('cancel').onclick = close;
  dialog.oncancel = e => { e.preventDefault(); close(); };

  function controls() {
    return `<select data-select="stage" aria-label="Màn">${stages.map(s =>
      option(s, 'Màn ' + s, stage === s)).join('')}</select>
      <select data-select="wave" aria-label="Đợt">${levels[stage].waves.map((w, i) =>
        option(i+1, 'Đợt ' + (i+1) + (w.spawns.some(s => s.boss) ? ' · Boss' : ''), wave === i+1)).join('')}</select>`;
  }
  function field(f: Field) {
    const value = valueOf(draft, f.path);
    const step = f.integer ? 1 : 'any';
    return `<div class="bal-field"><label for="bal-${f.path}">${f.label}</label>
      <div><input id="bal-${f.path}" name="${f.path}" type="number" required step="${step}" min="${f.min}" max="${f.max}"
        value="${Number.isFinite(value) ? (f.path in draft ? value : num(value)) : ''}">
      <span>${f.unit}</span><button data-clear="${f.path}" title="Dùng mặc định" aria-label="Dùng mặc định · ${f.label}">${icon('back')}</button></div></div>`;
  }
  function card(title: string, path: string, note = '', first = 0, last?: number) {
    return `<section><h3>${title}</h3>${note ? '<p>' + note + '</p>' : ''}
      <div class="bal-fields">${groups.get(path)!.slice(first, last).map(field).join('')}</div></section>`;
  }
  function content() {
    switch (section) {
      case 'rewards': return card('Suất Siêu vũ khí','rewards',
        'Đợt 6 và 12 mỗi đợt thêm 1 suất, tối đa theo giới hạn. Tỉ lệ cả trận áp dụng khi hạ hết boss trước đợt cuối. Mỗi lần trúng nhận mức nhỏ hoặc mức lớn.',0,6)
        + card('Tăng sát thương vĩnh viễn','rewards',
          'Tỉ lệ nhận ít nhất một mảnh trong cả trận. Mỗi mảnh tăng sát thương vĩnh viễn cho một loại trụ ngẫu nhiên.',6);
      case 'stars': return card('Điểm nâng cấp','stars','Điểm và sát thương đã nhận được giữ nguyên.',0,2)
        + card('Sao chiến thắng','stars','Thắng trận nhận ít nhất 1 sao. Các ngưỡng tính theo độ bền còn lại.',2);
      case 'towers': return `<div class="bal-pickers"><select data-select="tower" aria-label="Chọn trụ">
        ${towerTypes.map(t => option(t,getTowerName(t),tower===t)).join('')}</select>
        <select data-select="level" aria-label="Cấp trụ">${[1,2,3,4].map(l => option(l,l===4?'Siêu vũ khí':'Cấp '+l,level===l)).join('')}</select></div>`
        + card('Mở khóa','towers.'+tower)
        + card('Chỉ số gốc · '+(level===4?'Siêu vũ khí':'Cấp '+level),'towers.'+tower+'.levels.'+level,
          '30 tick = 1 giây.' + (level === 4 ? ' Siêu vũ khí miễn phí. Kế thừa cấp 3 và tăng 20% tầm bắn nếu chưa chỉnh riêng.' : ''));
      case 'enemies': return `<select data-select="enemy" aria-label="Quái thường">
        ${enemyTypes.map(e => option(e,getEnemyName(e),enemy===e)).join('')}
        ${option('mother','Bọ mẹ · Màn 4',enemy==='mother')}</select>`
        + card('Chỉ số gốc','enemies.' + enemy,'Áp dụng trước hệ số của màn và đợt.');
      case 'bosses': return `<select data-select="boss" aria-label="Boss">
        ${bossTypes.map(b => option(b,bosses[b].name,boss===b)).join('')}</select>`
        + card('Chỉ số gốc','bosses.'+boss,'Áp dụng trước hệ số của màn và đợt.')
        + card('Đợt cuối & chuyển pha','bosses.modifiers','Chuyển pha áp dụng cho Thợ săn Nguyệt thực và Chúa tể Sao Hỏa.');
      case 'growth': {
        const p = 'stages.'+stage;
        return `<div class="bal-pickers">${controls()}</div>`
          + card('Tăng trưởng chung','growth','Tăng theo phần trăm so với màn trước, cộng dồn từ màn 2. Giữ nguyên đường cong riêng của từng đợt.')
          + (stage > 1 ? card('Tăng riêng · Màn '+stage,p+'.growth','Thay thế tỉ lệ chung ở bước này. Dùng mặc định để kế thừa lại.') : '')
          + card('Khởi đầu · Màn '+stage,p)
          + card('Hệ số riêng · Màn '+stage,p+'.scale','100% giữ nguyên. Hệ số màn và đợt nhân với nhau.')
          + card('Hệ số riêng · Đợt '+wave,p+'.waves.'+wave);
      }
    }
  }
  function drawPreview() {
    const config = configuredLevel(stage,draft), waves = config.waves, selected = waves[wave-1];
    const rewards = config.rules?.rewards ?? defaultRewards;
    const combat = config.rules?.combat ?? defaultCombat;
    const hp = selected.healthScale ?? 1, speed = selected.speedScale ?? 1, armor = selected.armorScale ?? 1;
    const maximum = Math.max(...waves.map(w => w.healthScale ?? 1));
    const x = (i: number) => 4 + 272*i/(waves.length-1);
    const y = (i: number) => 82 - 74*(waves[i].healthScale ?? 1)/maximum;
    const path = waves.map((_,i) => x(i)+','+y(i)).join(' ');
    const row = (label: string, value: string | number) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    const final = wave === waves.length;
    const bossSpawns = selected.spawns.filter(s => s.boss);
    const units = new Set(selected.spawns.filter(s=>!s.boss).map(s=>s.enemyType));
    const unitRow = (name: string, health: number, defense: number) =>
      row(name,Math.max(1,Math.round(health))+' HP · '+num(defense)+' giáp');
    const bossRows = bossSpawns.map(s => {
      const b = s.boss!, stats = config.rules?.bosses[b] ?? bosses[b];
      return unitRow(bosses[b].name,stats.hp*(selected.bossHealthScale ?? hp),bossArmor(b,final,config.rules,armor));
    }).join('');
    const unitRows = [...units].map(type => {
      const e = config.enemies.find(e => e.type===type)!;
      return unitRow(stage === 4 && type === 'splitter' ? 'Bọ mẹ' : getEnemyName(type),e.maxHp*hp,(e.armor ?? 0)*armor);
    }).join('');
    let sample = '';
    if (section === 'bosses') {
      const b = config.rules?.bosses[boss] ?? bosses[boss];
      sample = unitRow(bosses[boss].name,b.hp*(selected.bossHealthScale ?? hp),bossArmor(boss,final,config.rules,armor));
    } else if (section === 'enemies') {
      const p = 'enemies.' + enemy;
      sample = unitRow(enemy === 'mother' ? 'Bọ mẹ' : getEnemyName(enemy),valueOf(draft,p+'.maxHp')*hp,valueOf(draft,p+'.armor')*armor);
    }
    const t = (config.towers.find(t=>t.type===tower) ?? configuredLevel(15,draft).towers.find(t=>t.type===tower)!).levels[level-1];
    preview.innerHTML = `<div class="bal-caption">Hệ số máu <b>×${num(hp)}</b></div>
      <svg viewBox="0 0 280 90" class="bal-chart" aria-hidden="true">
        <path d="M4 8h272M4 45h272M4 82h272" stroke="#284759" stroke-dasharray="3 4"/>
        <polygon points="4,82 ${path} 276,82" fill="#53f2c61a"/>
        <polyline points="${path}" stroke="#59e3c2" stroke-width="2" fill="none"/>
        <path d="M${x(wave-1)} 7V82" stroke="#a5fff0" stroke-dasharray="3 3"/>
        ${waves.map((w,i) => w.spawns.some(s => s.boss) ? `<circle fill="#ffc474" cx="${x(i)}" cy="${y(i)}" r="2.7"/>` : '').join('')}
        <circle fill="#eaffff" stroke="#1fb793" cx="${x(wave-1)}" cy="${y(wave-1)}" r="4"/>
      </svg>
      <div class="bal-legend"><span>Đợt 1</span><span>● Boss</span><span>Đợt ${waves.length}</span></div>
      <dl>${row('Hệ số giáp','×'+num(armor))}${row('Hệ số tốc độ','×'+num(speed))}
      ${row('Cơ hội mỗi boss',num(100*slotChancePerBoss(waves,rewards.slotChance/100))+'%')}
      ${final && bossSpawns.length ? row('Tốc độ boss cuối',num(combat.finalSpeed)+'%') : ''}</dl>
      ${section==='towers' ? `<h3>${getTowerName(tower)} · ${level}</h3><dl>${row('Sát thương gốc',num(t.stats.damage))}${row('Hoàn khi bán',t.refund)}</dl>` : ''}
      ${sample ? '<h3>Mẫu theo hệ số đang chọn</h3><dl class="bal-units">'+sample+'</dl>' : ''}
      <h3>Đợt ${wave} · ${selected.spawns.length} lượt xuất hiện</h3>
      <dl class="bal-units">${bossRows}${unitRows}</dl>
      ${final ? '<p>Boss đợt cuối không rơi suất Siêu vũ khí.</p>' : ''}`;
  }
  function message(text: string, error = false) {
    status.textContent = text;
    status.classList.toggle('bal-error',error);
  }
  function refresh() {
    const issue = balanceIssue(draft);
    save.disabled = action('export').disabled = !!issue;
    action('fix').hidden = !issue;
    editor.querySelectorAll('input').forEach(input => {
      const f = fields.get(input.name)!;
      if (!(f.path in draft) && f.inherit) input.value = num(valueOf(draft,f.path));
      input.setAttribute('aria-invalid',String(issue?.path === f.path || !input.validity.valid));
      const clear = input.parentElement!.querySelector('button')!;
      clear.disabled = !(input.name in draft);
    });
    if (issue) {
      const f = fields.get(issue.path)!;
      const detail = issue.message === 'Giá trị nằm ngoài phạm vi cho phép.'
        ? (f.integer ? 'Số nguyên' : 'Giá trị')+' · '+f.min+' – '+f.max : issue.message;
      message(f.label + ' · ' + detail,true);
      preview.hidden = true;
      return;
    }
    preview.hidden = false;
    const keys = Object.keys(draft);
    const changed = keys.length !== Object.keys(original.values).length || keys.some(key => original.values[key] !== draft[key]);
    message(changed ? 'Chưa lưu thay đổi' : 'Chỉ lưu trên trình duyệt này.');
    drawPreview();
  }
  function render() {
    dialog.querySelectorAll<HTMLButtonElement>('[data-section]').forEach(b => {
      b.setAttribute('aria-pressed',String(section===b.dataset.section));
    });
    editor.innerHTML = `<h2>${sections[section]}</h2>${content()}`;
    find('aside .bal-pickers').innerHTML = controls();
    refresh();
  }
  dialog.querySelectorAll<HTMLButtonElement>('[data-section]').forEach(b => {
    b.onclick = () => {
      section = b.dataset.section as Section;
      render();
      editor.scrollTop = 0;
      find('.bal-body').scrollTop = 0;
    };
  });
  dialog.addEventListener('change', e => {
    const select = e.target;
    if (!(select instanceof HTMLSelectElement) || !select.dataset.select) return;
    const v = select.value;
    switch (select.dataset.select) {
      case 'stage': stage = Number(v) as Stage; wave = Math.min(wave,levels[stage].waves.length); break;
      case 'wave': wave = Number(v); break;
      case 'level': level = Number(v); break;
      case 'enemy': enemy = v as typeof enemy; break;
      case 'tower': tower = v as typeof tower; break;
      case 'boss': boss = v as typeof boss; break;
    }
    render();
  });
  editor.oninput = e => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement)) return;
    draft[input.name] = input.valueAsNumber;
    refresh();
  };
  editor.onclick = e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-clear]');
    if (!b) return;
    delete draft[b.dataset.clear!];
    render();
  };
  action('fix').onclick = () => {
    const issue = balanceIssue(draft);
    if (!issue) return;
    const [group, target, scope, index] = issue.path.split('.');
    section = group === 'stages' ? 'growth' : group as Section;
    if (group === 'stages') {
      stage = Number(target) as Stage;
      wave = scope === 'waves' ? Number(index) : 1;
    } else if (section === 'towers') {
      tower = target as typeof tower;
      level = scope === 'levels' ? Number(index) : 1;
    } else if (section === 'enemies') enemy = target as typeof enemy;
    else if (section === 'bosses' && target !== 'modifiers') boss = target as typeof boss;
    render();
    const input = find<HTMLInputElement>('[name="' + issue.path + '"]');
    input.scrollIntoView?.({block:'center'});
    input.focus();
  };
  action('reset').onclick = () => {
    if (!window.confirm(translate('Đưa mọi thông số về mặc định? Nhấn Lưu cấu hình để áp dụng. Tiến độ và phần thưởng đã nhận vẫn được giữ.'))) return;
    draft = {};
    render();
    message('Đã đặt lại. Nhấn Lưu cấu hình để áp dụng.');
  };
  action('export').onclick = () => {
    try {
      const json = JSON.stringify(balanceDocument(profile.id,draft),null,2);
      const url = URL.createObjectURL(new Blob([json],{type:'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'tower-defence-'+profile.id+'.json';
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch { message('Không thể xuất cấu hình.',true); }
  };
  action('import').onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    file.value = '';
    try {
      const json: unknown = JSON.parse(await selected.text());
      draft = readBalanceDocument(profile.id,json);
      render();
      message('Đã nhập bản nháp. Nhấn Lưu cấu hình để áp dụng.');
    } catch (err) {
      message(err instanceof Error && err.message === 'Tệp này thuộc hồ sơ khác.' ? err.message : 'Tệp cấu hình không hợp lệ.',true);
    }
  };
  save.onclick = () => {
    try { store.save(draft); }
    catch { message('Không thể lưu cấu hình. Kiểm tra dữ liệu và quyền lưu.',true); return; }
    close();
    onSaved();
  };
  render();
  if (original.invalid) message('Không đọc được cấu hình. Đang dùng mặc định.',true);
  parent.append(dialog);
  dialog.showModal();
}
