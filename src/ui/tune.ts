// Live tuning panel (T): sliders write straight into the game data; dev toggles; save / copy / reset.
import { MON_KINDS, noData, type MobKind } from '../logic/consts';
import { clone, DEFAULT_DATA, type MoveSpec } from '../logic/data';
import { game, W } from '../logic/state';
import { resize } from '../render/screen';
import { $ } from './dom';
import { ui } from './uiState';
import { DATA_KEY } from './persist';

type Spec = [label: string, min: number, max: number, step: number];
/** Any data object or array the panel edits in place. */
type Dict = Record<string | number, unknown>;

const tune = $('tune');
const LBL: Record<string, Spec> = {
  dur: ['总时长', 0.05, 2, 0.01], cancel: ['可取消时刻', 0, 2, 0.01], mp: ['魔力消耗', 0, 200, 1], cd: ['冷却', 0, 30, 0.1], hop: ['起跳速度', 0, 500, 5], move: ['移动速度', 0, 200, 5],
  t: ['判定时刻', 0, 1.5, 0.01], mult: ['伤害倍率', 0, 10, 0.05], knock: ['击退', 0, 400, 5], lift: ['浮空', 0, 500, 5], stun: ['硬直', 0, 2, 0.01], stop: ['顿帧', 0, 0.3, 0.005], shake: ['震屏', 0, 10, 1],
  speed: ['速度', 0, 600, 5], range: ['范围', 0, 600, 1], depth: ['纵深', 0, 80, 1], every: ['多段间隔', 0.03, 0.5, 0.01], from: ['多段开始', 0, 2, 0.01], to: ['多段结束', 0, 3, 0.01],
  atk: ['攻击', 1, 500, 1], walk: ['走速', 20, 250, 1], run: ['跑速', 60, 350, 1], jump: ['跳跃力', 100, 600, 5], crit: ['暴击率', 0, 1, 0.01], critDmg: ['暴击伤害', 1, 4, 0.05], mpRegen: ['魔力回复/秒', 0, 60, 1], depthWalk: ['纵向速度', 20, 200, 1], push: ['受击后退', 0, 300, 5], pushHeavy: ['重击后退', 0, 400, 5], pushDecay: ['后退衰减/帧', 0, 0.99, 0.01], pushWall: ['离墙最近', 0, 200, 1], brkStun: ['打断硬直', 0, 3, 0.05], brkCd: ['打断冷却', 0, 20, 0.5], bars: ['血条层数', 1, 10, 1],
};
/** Labels that differ by context. */
const CTXL: Record<string, Record<string, Spec>> = { hero: { hp: ['生命上限', 300, 20000, 50], mp: ['魔力上限', 50, 2000, 10], atk: ['基础攻击', 5, 600, 1] }, monster: { hp: ['生命（新怪）', 50, 30000, 10], speed: ['移动速度', 10, 200, 1] } };
const BOXK: Spec[] = [['判定近端', -80, 80, 1], ['判定远端', 0, 160, 1], ['判定纵深', 2, 60, 1], ['高度下限', -60, 60, 1], ['高度上限', 0, 140, 1]];
const LUNGEK: Spec[] = [['突进开始', 0, 1, 0.01], ['突进结束', 0, 1.5, 0.01], ['突进速度', -400, 400, 5]], INVK: Spec[] = [['无敌开始', 0, 1, 0.01], ['无敌结束', 0, 1, 0.01]];
const SUBT: Record<string, string> = { multi: '多段判定', wave: '弧光 / 冲击波', slam: '落地冲击' };
const fmtV = (v: number, st: number): string => st >= 1 ? String(Math.round(v)) : v.toFixed(st >= 0.1 ? 1 : st >= 0.01 ? 2 : 3);

function moveList(): [string, MoveSpec][] {
  const D = W.D;
  return ([['atk1', D.moves.atk1], ['atk2', D.moves.atk2], ['atk3', D.moves.atk3], ['dash', D.moves.dash], ['air', D.moves.air], ['back', D.moves.back], ['A', D.skills.A], ['S', D.skills.S], ['D', D.skills.D], ['F', D.skills.F]] as [string, MoveSpec][]).filter((m) => m[1]);
}
function tSlider(o: Dict, k: string | number, spec: Spec, ctx: string): HTMLLabelElement {
  const [label, mn, mx, st] = spec, row = document.createElement('label'), s = document.createElement('span'), inp = document.createElement('input'), out = document.createElement('output'), cur = o[k] as number;
  row.className = 'tr'; s.textContent = label; inp.type = 'range'; inp.min = String(Math.min(mn, cur)); inp.max = String(Math.max(mx, cur)); inp.step = String(st); inp.value = String(cur); out.textContent = fmtV(+cur, st);
  inp.addEventListener('input', () => { const v = parseFloat(inp.value); o[k] = v; out.textContent = fmtV(v, st); tuneChanged(o, k, v, ctx); });
  row.append(s, inp, out); return row;
}
function tCheck(o: Dict, k: string, label: string): HTMLLabelElement {
  const row = document.createElement('label'), inp = document.createElement('input'), s = document.createElement('span');
  row.className = 'tr tc'; inp.type = 'checkbox'; inp.checked = !!o[k]; s.textContent = label;
  inp.addEventListener('change', () => { o[k] = inp.checked; tuneChanged(o, k, inp.checked, ''); inp.blur(); });
  row.append(inp, s); return row;
}
function tSub(t: string): HTMLParagraphElement { const p = document.createElement('p'); p.className = 'ts'; p.textContent = t; return p; }
/** Builds rows for every tunable field of `o`, recursing into hits and sub-objects. */
function tRows(c: HTMLElement, o: Dict, ctx: string): void {
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'number') { const sp = (CTXL[ctx] && CTXL[ctx][k]) || LBL[k]; if (sp) c.append(tSlider(o, k, sp, ctx)); }
    else if (typeof v === 'boolean' && k === 'armor') c.append(tCheck(o, k, '霸体，挨打不会被打断'));
    else if (typeof v === 'boolean' && k === 'heavy') c.append(tCheck(o, k, '重击：首领退得更远，能打断前摇'));
    else if (Array.isArray(v)) {
      const arr = v as unknown as Dict;
      if (k === 'box') v.forEach((_, i) => { if (BOXK[i]) c.append(tSlider(arr, i, BOXK[i], ctx)); });
      else if (k === 'lunge') v.forEach((_, i) => { if (LUNGEK[i]) c.append(tSlider(arr, i, LUNGEK[i], ctx)); });
      else if (k === 'inv') v.forEach((_, i) => { if (INVK[i]) c.append(tSlider(arr, i, INVK[i], ctx)); });
      else if (k === 'hits') v.forEach((h, i) => { c.append(tSub('第 ' + (i + 1) + ' 段判定')); tRows(c, h as Dict, ctx); });
    }
    else if (v && typeof v === 'object' && SUBT[k]) { c.append(tSub(SUBT[k])); tRows(c, v as Dict, ctx); }
  }
}
function tuneChanged(o: Dict, k: string | number, v: number | boolean, ctx: string): void {
  const hero = W.hero;
  if (hero && o === (W.D.hero as unknown)) { if (k === 'hp') { hero.maxHp = v as number; hero.hp = Math.min(hero.hp, v as number); } if (k === 'mp') { hero.maxMp = v as number; hero.mp = Math.min(hero.mp, v as number); } }
  if (ctx === 'monster' && k === 'atk') { const sel = $<HTMLSelectElement>('tMon').value; for (const e of W.ents) if (e.kind === sel || (e.kind === 'boss' && 'boss:' + e.bid === sel)) e.atk = v as number; }
  $('tMsg').textContent = '已修改，马上生效；点保存才会记住';
}
function buildMoveRows(): void { const k = $<HTMLSelectElement>('tMove').value, m = moveList().find((x) => x[0] === k), c = $('tMoveRows'); c.textContent = ''; if (m) tRows(c, m[1] as unknown as Dict, 'move'); }
/** The monster selector's entry: a kind in data/monsters.json, or 'boss:<id>' for a boss in data/bosses.json. */
const monEntry = (v: string): object | undefined => (v.startsWith('boss:') ? W.D.bosses[v.slice(5)] : W.D.monsters[v as MobKind]);
function buildMonRows(): void { const c = $('tMonRows'), M = monEntry($<HTMLSelectElement>('tMon').value); c.textContent = ''; if (M) tRows(c, M as unknown as Dict, 'monster'); }
function buildTune(): void {
  const D = W.D;
  const hr = $('tHero'); hr.textContent = ''; tRows(hr, D.hero as unknown as Dict, 'hero');
  const ms = $<HTMLSelectElement>('tMove'), cur = ms.value || 'atk1'; ms.textContent = '';
  for (const [k, o] of moveList()) { const op = document.createElement('option'); op.value = k; op.textContent = String(o.name || k) + ('ASDF'.includes(k) ? '（' + k + '）' : ''); ms.append(op); }
  ms.value = moveList().some((m) => m[0] === cur) ? cur : 'atk1'; buildMoveRows();
  const mo = $<HTMLSelectElement>('tMon'), cm = mo.value || 'skeleton'; mo.textContent = '';
  const entries: [string, string][] = [...MON_KINDS.filter((k): k is MobKind => k !== 'boss' && !noData(k) && !!D.monsters[k]).map((k): [string, string] => [k, D.monsters[k].name || k]),
    ...Object.entries(D.bosses).map(([id, b]): [string, string] => ['boss:' + id, b.name || id])];
  for (const [v, name] of entries) { const op = document.createElement('option'); op.value = v; op.textContent = name; mo.append(op); }
  mo.value = monEntry(cm) ? cm : 'skeleton'; buildMonRows();
  ui.tuneBuilt = true;
}
export function toggleTune(force?: boolean): void { ui.tuneOpen = force === undefined ? !ui.tuneOpen : !!force; tune.hidden = !ui.tuneOpen; document.body.classList.toggle('tuning', ui.tuneOpen); $('bTune').classList.toggle('on', ui.tuneOpen); if (ui.tuneOpen) buildTune(); resize(); }
/** The game data object was replaced: rebuild the panel if it exists. */
export function dataReplaced(): void { if (ui.tuneBuilt) buildTune(); }
/** "跟随出招": switch the move selector to the move the hero just started. */
export function followMove(key: string): void { if (game.followMove && ui.tuneOpen && $<HTMLSelectElement>('tMove').value !== key) { $<HTMLSelectElement>('tMove').value = key; buildMoveRows(); } }
export function stepFrame(): void { game.frozen = true; $<HTMLInputElement>('tFreeze').checked = true; game.stepN = (game.stepN || 0) + 1; }

const TFLAG = { tBoxes: 'showBoxes', tSlow: 'slowmo', tFreeze: 'frozen', tGod: 'god', tFree: 'freeSkills', tFollow: 'followMove' } as const;
export function installTune(): void {
  for (const id in TFLAG) { const el = $<HTMLInputElement>(id); el.addEventListener('change', () => { game[TFLAG[id as keyof typeof TFLAG]] = el.checked; el.blur(); }); }
  $('tMove').addEventListener('change', (e) => { buildMoveRows(); (e.target as HTMLElement).blur(); });
  $('tMon').addEventListener('change', (e) => { buildMonRows(); (e.target as HTMLElement).blur(); });
  // After dragging a slider with mouse or finger, give the keyboard back to the game; keyboard-adjusted sliders keep focus until Esc
  document.addEventListener('pointerup', () => { const a = document.activeElement as HTMLInputElement | null; if (a && a.type === 'range' && tune.contains(a)) a.blur(); });
  $('tStep').addEventListener('click', stepFrame);
  // Mouse clicks on panel buttons drop focus so a later Enter does not trigger them again; keyboard use keeps focus
  tune.addEventListener('click', (e) => { const b = (e.target as Element).closest('button'); if (b && e.detail > 0) b.blur(); });
  $('tSave').addEventListener('click', () => { try { localStorage.setItem(DATA_KEY, JSON.stringify(W.D)); $('tMsg').textContent = '已保存，下次打开也会用这些数值'; } catch { $('tMsg').textContent = '这个浏览器不让保存，可以先复制 JSON'; } });
  $('tCopy').addEventListener('click', () => { const fail = () => { $('tMsg').textContent = '浏览器不允许复制，可以在“修改数据”里手动复制'; }; try { navigator.clipboard.writeText(JSON.stringify(W.D, null, 2)).then(() => { $('tMsg').textContent = '已复制全部数据'; }, fail); } catch { fail(); } });
  $('tReset').addEventListener('click', () => {
    W.D = clone(DEFAULT_DATA); try { localStorage.removeItem(DATA_KEY); } catch { /* storage blocked */ }
    const hero = W.hero, D = W.D;
    if (hero) { hero.maxHp = D.hero.hp; hero.hp = Math.min(hero.hp, hero.maxHp); hero.maxMp = D.hero.mp; hero.mp = Math.min(hero.mp, hero.maxMp); }
    buildTune(); $('tMsg').textContent = '已恢复默认数值';
  });
}
