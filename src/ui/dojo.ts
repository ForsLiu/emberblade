// 修炼场 panel (BACKLOG 41; for every player since BACKLOG 191: the posts, 一键复位 and the damage numbers; the blocks in `.tst` —
// 放怪, 主角, the gear, 导出 — only in the test stage, state.ts testOn): a plain DOM panel like the tuning panel. Desktop: on the right, folds up to
// its header. Touch: folded into one 修炼场 button; opened, it covers the lower part of the screen on the joystick side
// (portrait: the lower half, the touch pad hidden meanwhile). Words from data/text.json `dojo`.
import { game, W, save } from '../logic/state';
import { TXT } from '../logic/text';
import { SLOTS, DOJO_SIZES, type DojoSize, type Slot } from '../logic/data';
import { clearFoes, metKind, foeKinds, foeMoves, isBossKind, setFoes, spawnFoe } from '../logic/dojoFoes';
import { addPost, clearPosts, endDojo, posts, removePost, resetDojo, selectPost, selPost, setGear, setHeroSw, setLv, setClass, setPost, type DojoHero } from '../logic/dojo';
import { startDojo } from '../logic/flow';
import { setLamps } from '../logic/tide';
import { ENDINGS } from '../logic/endings';
import { wornEntry } from '../logic/gear';
import { heroLv } from '../logic/level';
import { resize, view } from '../render/screen';
import { $ } from './dom';
import { ui } from './uiState';
import { hideOv, syncSkillNames, toTitle } from './overlays';
import { toTown } from './scenes';
import { refreshStats, statsBlock } from './dojoStats';
import { heroBlock, syncHeroBlock } from './dojoHero';
import { setBranch } from '../logic/branch';
import type { BranchId } from '../logic/data';
import { canPick, CLASSES } from '../logic/classes';
import { myBranches, ofClass } from '../logic/heroClass';

const panel = (): HTMLElement => $('dojo');
/** The class the panel was `built` for: its branches and weapons are the lists' (null: not built yet). */
let built: string | null = null, shown = false, frames = 0;
/** 放怪 choices (BACKLOG 55): the kind to put down, 行动, 反复放 on and its move. */
const foeSel = { kind: '', act: true, rep: false, move: '' };
/** Frames between refreshes of the damage numbers. */
const STATS_EVERY = 6;

const HERO_SW: [keyof DojoHero, keyof typeof TXT.dojo][] = [['infMp', 'infMp'], ['noCd', 'noCd'], ['inv', 'inv'], ['learnAll', 'learnAll']];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e;
}
/** A checkbox row; `on` runs with the new value (focus leaves the box, so the game keys work again). */
function check(id: string, label: string, on: (v: boolean) => void): HTMLLabelElement {
  const box = el('input', { type: 'checkbox', id });
  box.addEventListener('change', () => { on(box.checked); box.blur(); sync(); });
  return el('label', {}, box, label);
}
function select(id: string, opts: [string, string][], on: (v: string) => void): HTMLSelectElement {
  const s = el('select', { id });
  for (const [v, t] of opts) s.append(el('option', { value: v, textContent: t }));
  s.addEventListener('change', () => { on(s.value); s.blur(); sync(); });
  return s;
}

function build(): void {
  const T = TXT.dojo, p = panel(); p.textContent = '';
  const head = el('div', { className: 'dh' },
    el('button', { id: 'dkToggle', className: 'sm', textContent: T.title, onclick: () => setOpen(!ui.dojoOpen) }),
    el('button', { id: 'dkLeave', className: 'sm', textContent: T.leave, onclick: leave }));
  const hp = el('input', { type: 'number', id: 'dkHp', min: '1', step: '100' });
  hp.addEventListener('change', () => { const v = Number(hp.value); if (v >= 1) setPost({ hp: v }); hp.blur(); sync(); });
  // 等级 (BACKLOG 72): blank follows the hero's level (shown greyed in the box)
  const postLv = el('input', { type: 'number', id: 'dkPostLv', min: '1', max: String(W.D.growth.maxLv), step: '1' });
  postLv.addEventListener('change', () => { const v = postLv.value.trim(); setPost({ lv: v === '' ? null : Number(v) }); postLv.blur(); sync(); });
  const equipOpts = (slot: Slot): [string, string][] => [
    ...(slot === 'weapon' ? [] : [['-1', TXT.slotEmpty] as [string, string]]),
    ...W.D.equipment.flatMap((q, i): [string, string][] => (q.slot === slot && ofClass(q) ? [[String(i), q.name]] : [])),
  ];
  const lvOpts: [string, string][] = Array.from({ length: W.D.enhance.max + 1 }, (_, i) => [String(i), '+' + i]);
  const body = el('div', { className: 'db', id: 'dkBody' },
    el('h4', { textContent: T.post }),
    el('div', { className: 'dr' },
      el('button', { id: 'dkAdd', className: 'sm', textContent: T.add, onclick: () => { addPost(); sync(); } }),
      el('button', { id: 'dkDel', className: 'sm', textContent: T.del, onclick: () => { removePost(); sync(); } }),
      el('button', { id: 'dkClear', className: 'sm', textContent: T.clear, onclick: () => { clearPosts(); sync(); } })),
    el('div', { className: 'dr', id: 'dkPosts' }),
    el('label', {}, T.postLv, postLv),
    el('label', {}, T.size, select('dkSize', DOJO_SIZES.map((k) => [k, T.sizes[k]]), (v) => setPost({ size: v as DojoSize }))),
    el('label', {}, T.hp, check('dkInf', T.inf, (v) => setPost({ hp: v ? null : W.D.dojo.hp })), hp),
    check('dkArmor', T.armor, (v) => setPost({ armor: v })),
    check('dkJuggle', T.juggle, (v) => setPost({ juggle: v })),
    check('dkHit', T.hitBack, (v) => setPost({ hitBack: v })),
    // 放怪 (BACKLOG 55): any monster or boss in front of the hero; 行动 and 反复放 also change the ones already down
    el('div', { className: 'tst' },
    el('h4', { textContent: T.foe }),
    el('label', {}, select('dkFoeKind', foeKinds().filter(metKind).map((k): [string, string] => [k, isBossKind(k) ? W.D.bosses[k].name : W.D.monsters[k as 'slime'].name]), (v) => { foeSel.kind = v; foeSel.move = foeMoves(v)[0] ?? ''; })),
    check('dkFoeAct', T.act, (v) => { foeSel.act = v; setFoes({ act: v }); }),
    el('label', {}, check('dkFoeRep', T.repeat, (v) => { foeSel.rep = v; setFoes({ repeat: v ? foeSel.move : null }); }), el('select', { id: 'dkFoeMove' })),
    // 举灯的人 (BACKLOG 166): how many lamps a boss with a 夜潮 meets; only with such a boss picked
    el('label', { id: 'dkLampRow' }, TXT.dojo.lamps, select('dkLamps', Array.from({ length: ENDINGS.lamps.length + 1 }, (_, i): [string, string] => [String(i), String(i)]), (v) => setLamps(Number(v)))),
    el('div', { className: 'dr' },
      el('button', { id: 'dkFoeAdd', className: 'sm', textContent: T.foe, onclick: () => { spawnFoe(foeSel.kind, { act: foeSel.act, repeat: foeSel.rep ? foeSel.move : null }); sync(); } }),
      el('button', { id: 'dkFoeClear', className: 'sm', textContent: T.clear, onclick: () => { clearFoes(); sync(); } })),
    el('h4', { textContent: T.hero }),
    ...HERO_SW.map(([k, t]) => check('dk_' + k, T[t] as string, (v) => setHeroSw({ [k]: v }))),
    ...heroBlock(sync),
    // 职业 (BACKLOG 201): the open ones and any other with numbers to play by (this block shows only in the test stage); 职业和分支 (BACKLOG 44): both go on the save copy
    el('label', {}, T.cls, select('dkCls', CLASSES.filter((c) => canPick(c.id) || W.D.growth.cls[c.id]).map((c): [string, string] => [c.id, c.name]), dojoClass)),
    el('label', {}, T.branch, select('dkBranch', [['', T.noBranch], ...myBranches().map((b): [string, string] => [b, W.D.branches[b].name])], (v) => dojoBranch((v || null) as BranchId | null))),
    el('h4', { textContent: T.gear }),
    ...SLOTS.map((slot) => el('label', {}, TXT.slots[slot], select('dkGear_' + slot, equipOpts(slot), (v) => setGear(slot, Number(v))))),
    el('label', {}, T.lv, select('dkLv', lvOpts, (v) => setLv(Number(v)))),
    ),
    el('div', { className: 'dr' }, el('button', { id: 'dkReset', className: 'sm pri', textContent: T.reset, onclick: () => { resetDojo(); sync(); } })),
    ...statsBlock());
  p.append(head, body);
  const mv = $<HTMLSelectElement>('dkFoeMove');
  mv.addEventListener('change', () => { foeSel.move = mv.value; if (foeSel.rep) setFoes({ repeat: mv.value }); mv.blur(); sync(); });
  foeSel.kind = foeKinds()[0]; foeSel.move = foeMoves(foeSel.kind)[0] ?? '';
  built = save.cls;
}

/** Brings the panel in line with the 修炼场 state (the posts, the selected one's settings, the switches, the gear). */
export function sync(): void {
  const run = game.dojo; if (!run || !built) return;
  if (built !== save.cls) build(); // another class's branches and weapons (BACKLOG 201)
  const list = $('dkPosts'); list.textContent = '';
  for (const e of posts()) {
    const id = e.post!.id, b = el('button', { className: 'sm' + (id === run.sel ? ' on' : ''), textContent: TXT.dojo.post + ' ' + id });
    b.dataset.post = String(id); b.addEventListener('click', () => { selectPost(id); sync(); });
    list.append(b);
  }
  const P = selPost()?.post;
  for (const id of ['dkPostLv', 'dkSize', 'dkInf', 'dkHp', 'dkArmor', 'dkJuggle', 'dkHit', 'dkDel']) $<HTMLInputElement>(id).disabled = !P;
  $<HTMLButtonElement>('dkAdd').disabled = posts().length >= W.D.dojo.maxPosts;
  if (P) {
    const pl = $<HTMLInputElement>('dkPostLv'); if (document.activeElement !== pl) pl.value = P.lv === null ? '' : String(P.lv);
    pl.placeholder = String(heroLv());
    $<HTMLSelectElement>('dkSize').value = P.size;
    $<HTMLInputElement>('dkInf').checked = P.hp === null;
    const hp = $<HTMLInputElement>('dkHp'); hp.disabled = P.hp === null; hp.value = String(P.hp ?? W.D.dojo.hp);
    $<HTMLInputElement>('dkArmor').checked = P.armor; $<HTMLInputElement>('dkJuggle').checked = P.juggle; $<HTMLInputElement>('dkHit').checked = P.hitBack;
  }
  syncFoes();
  for (const [k] of HERO_SW) $<HTMLInputElement>('dk_' + k).checked = run.hero[k];
  syncHeroBlock();
  $<HTMLSelectElement>('dkCls').value = save.cls; $<HTMLSelectElement>('dkBranch').value = save.branch ?? '';
  for (const slot of SLOTS) { const b = save.bag[save.worn[slot]]; $<HTMLSelectElement>('dkGear_' + slot).value = String(b && W.D.equipment[b.id]?.slot === slot ? b.id : -1); }
  $<HTMLSelectElement>('dkLv').value = String(wornEntry('weapon')?.lv ?? 0);
  refreshStats();
}

/** The 放怪 block: the kind, 行动, 反复放 (only a boss has moves to pick), the limit. */
function syncFoes(): void {
  const moves = foeMoves(foeSel.kind), mv = $<HTMLSelectElement>('dkFoeMove');
  $<HTMLSelectElement>('dkFoeKind').value = foeSel.kind;
  $<HTMLInputElement>('dkFoeAct').checked = foeSel.act;
  const rep = $<HTMLInputElement>('dkFoeRep'); rep.disabled = !moves.length; rep.checked = foeSel.rep && !!moves.length;
  if (mv.dataset.kind !== foeSel.kind) { mv.textContent = ''; for (const k of moves) mv.append(el('option', { value: k, textContent: W.D.bosses[foeSel.kind]?.copies?.[k] ? W.D.skills[k].name : k })); mv.dataset.kind = foeSel.kind; }
  mv.disabled = !moves.length; mv.value = foeSel.move;
  $('dkLampRow').hidden = !W.D.bosses[foeSel.kind]?.tide; $<HTMLSelectElement>('dkLamps').value = String(game.dojo?.lamps ?? 0);
  $<HTMLButtonElement>('dkFoeAdd').disabled = (game.dojo?.foes.length ?? 0) >= W.D.dojo.foes.max;
}

/** Opens or folds the panel (desktop: the game view makes room for it). */
export function setOpen(open: boolean): void {
  ui.dojoOpen = open; panel().classList.toggle('open', open); document.body.classList.toggle('dojoOpen', open && !!game.dojo);
  $('dkToggle')?.setAttribute('aria-expanded', String(open));
  resize();
}

/** Shows the panel while in the 修炼场 and takes it away otherwise (main.ts calls this every frame; it only acts on a change). */
export function updateDojoPanel(): void {
  const on = !!game.dojo;
  // the damage numbers follow the fight a few times a second while the panel is open (BACKLOG 42)
  if (on && built && ui.dojoOpen && ++frames % STATS_EVERY === 0) refreshStats();
  if (on === shown) return;
  shown = on; if (on && !built) build();
  panel().hidden = !on; document.body.classList.toggle('dojo', on);
  setOpen(on && !ui.touchMode);
  if (on) sync();
}

/** Changes the branch on the save copy (the panel, `?dev&dojo&branch=`, `__game.branch`); the skill buttons follow. */
export function dojoBranch(b: BranchId | null): void { setBranch(b); syncSkillNames(); }

/** Changes the class on the save copy (the panel, `__game.cls`, BACKLOG 201); the panel and the skill buttons follow. */
export function dojoClass(cls: string): void { setClass(cls); syncSkillNames(); sync(); }

/** The 修炼场 button in 落星镇, and on the title in the test stage (BACKLOG 79, 191); `branch` picks one on the save copy (BACKLOG 44). */
export function enterDojo(learnAll = false, branch?: BranchId | null): void {
  startDojo(ui.curOv === 'ovTown' ? 'town' : 'title', learnAll);
  if (branch !== undefined) dojoBranch(branch);
  hideOv(); updateDojoPanel(); sync();
}
/** 离开: back to where the 修炼场 was entered from, with the save as it was. */
export function leave(): void {
  const from = endDojo(); if (!from) return;
  updateDojoPanel();
  if (from === 'town') toTown(); else toTitle();
}

/** Clicking (tapping) a post on the screen selects it. */
function pick(ev: PointerEvent): void {
  if (!game.dojo || game.mode !== 'play') return;
  const r = $('cv').getBoundingClientRect(), x = (ev.clientX - r.left) / view.css + view.x0 + game.camX, y = (ev.clientY - r.top) / view.css - view.top;
  const e = posts().find((p) => Math.abs(x - p.x) <= p.w / 2 + 4 && y <= p.y + 4 && y >= p.y - p.z - p.h - 4);
  if (e) { selectPost(e.post!.id); sync(); }
}

export function installDojo(): void {
  $('cv').addEventListener('pointerdown', pick);
}
