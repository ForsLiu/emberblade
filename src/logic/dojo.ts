// 修炼场 (BACKLOG 41, SPEC M3 修炼场; for every player since BACKLOG 191, its cheats only with testOn (state.ts)): a room with no waves, no door and no clock where the hero hits
// training posts. Nothing drops, nothing is saved: entering copies the save, every change (gear, enhance level) goes to
// that copy, and leaving puts the original back. The hero never falls (at 0 HP the bar fills up again, counted).
// Posts come in three sizes (docs/ART.md 木桩), with unlimited or set HP (at 0 they topple until 一键复位), super armor
// (the same statusOf as everyone), 浮空倒地 (launched and knocked down like a small monster, then they walk home) and
// 还手 (an arm sweep every few seconds while the hero is near; the boss-size one shows its weak spot and can be interrupted).
import { mpCap } from './bond';
import { boons } from './boons';
import { endAwake } from './awake';
import { game, W, save, sfx } from './state';
import { clamp } from './util';
import { dust } from './fx';
import { go, meleeHits, START_X, START_Y } from './combat';
import { wornEntry } from './gear';
import { syncHero, type MainStat, type Stats } from './heroStats';
import { setBranch } from './branch';
import { classOf, fixCls } from './classes';
import { heroLv, maxLv, monDef, monHit } from './level';
import { clearDojoStats, dojoStats } from './dojoStats';
import { SLOTS, type AttackData, type Slot } from './data';
import { stunned } from './back';
import { aimOf, turnTo } from './face';
import { roused } from './hunt';
import type { FoeState, Hero, Mon, PostCfg } from './types';
import { resetRune } from './rune';
import { resetSaint } from './saint';
import { placeNew, tidyBar } from './skillbar';
import { levelSkills } from './learn';
import { litOnes } from './tide';
import { foeInfo, resetFoes, setFoeMaker, type MonMaker } from './dojoFoes';

/** The hero switches on the panel (主角). */
export interface DojoHero { infMp: boolean; noCd: boolean; inv: boolean; learnAll: boolean }
/**
 * The 修炼场 in progress: where 离开 goes back to, the save as it was on entering (JSON), the selected post (its id, -1
 * none), the next post id, the hero switches, how often the hero's HP ran out, the monsters and bosses put down (BACKLOG
 * 55, logic/dojoFoes.ts) and the next one's id.
 */
export interface DojoRun { from: 'title' | 'town'; backup: string; sel: number; next: number; hero: DojoHero; falls: number; foes: FoeState[]; nextFoe: number;
  /** Result stats added on top of class and gear (另加; BACKLOG 67, the panel BACKLOG 72). */
  attrs: Partial<Stats>;
  /** Main stats set to a number (改成, BACKLOG 72). */
  set: Partial<Record<MainStat, number>>;
  /** 举灯的人: how many lamps 你的影子 put down here meets (BACKLOG 166); on entering as many as the save has lit. */
  lamps: number }

/** Builds a bare 'post' entity (set by setupDojo). */
let postMaker: ((x: number, y: number) => Mon) | null = null;
const DEF_POST: PostCfg = { size: 'mob', hp: null, armor: false, juggle: false, hitBack: false, lv: null };

export const dojoData = () => W.D.dojo;
export const posts = (): Mon[] => W.ents.filter((e) => e.kind === 'post' && !e.remove);
export const selPost = (): Mon | undefined => posts().find((e) => e.post!.id === game.dojo?.sel);
/** A post's arm sweep for its size. */
export const postAttack = (e: Mon): AttackData => dojoData().hitBack[e.post!.size];

/** A 修炼场 post's level: its own (BACKLOG 72), else the hero's; a 训练场 post has none (0). */
export const postLv = (P: PostCfg): number => (game.dojo ? P.lv ?? heroLv() : 0);
/**
 * Applies a post's settings to its body: size, HP (refilled), attack, whether it can be moved. A 修炼场 post has its
 * level (the hero's unless set) and that level's monster defense (BACKLOG 64, 72); the 训练场's plain posts have none.
 */
function shape(e: Mon): void {
  const P = e.post!, D = dojoData(), [w, h] = D.sizes[P.size], mob = P.juggle ? 1 : 0, lv = postLv(P), def = lv ? monDef(lv) : 0;
  Object.assign(e, { w, h, atk: D.hitBack.atk, km: mob, lm: mob, maxHp: P.hp ?? 1, lv, pdef: def, mdef: def, hit: lv ? monHit(lv) : 0 });
  e.hp = e.maxHp;
}

/** Stands a post up on its spot: full HP, no state left over. */
export function standUp(e: Mon): void {
  const P = e.post!;
  Object.assign(e, { x: P.hx, y: P.hy, z: 0, vx: 0, vy: 0, vz: 0, dead: false, stun: 0, flash: 0, inv: 0, cd: 0, brkCd: 0, juggle: 0, bounced: false, face: -1 });
  go(e, 'idle'); e.hp = e.maxHp; e.fx = {}; e.noted = undefined; e.coat = undefined; e.burns = 0; // 一键复位 clears ailments and the burn count (SPEC M3 1., BACKLOG 86)
}

/** Makes bare 'post' entity `e` a plain post standing on (x, y): unlimited HP unless given, no 霸体, no 还手 (训练场, BACKLOG 49). */
export function plainPost(e: Mon, id: number, x: number, y: number, hp: number | null = null): Mon {
  e.post = { ...DEF_POST, hp, id, hx: x, hy: y }; shape(e); standUp(e);
  return e;
}

/** A 草人 of 「独眼凯的活儿」 (BACKLOG 283): a plain post of straw with body [w, h] and so much HP; at 0 it falls apart (postDown) until `standUp`. */
export function strawPost(e: Mon, id: number, x: number, y: number, [w, h]: readonly number[], hp: number): Mon {
  e.post = { ...DEF_POST, hp, id, hx: x, hy: y, straw: true }; shape(e); Object.assign(e, { w, h }); standUp(e);
  return e;
}

/**
 * Starts the 修炼场 on the fresh run flow.startDojo made: copies the save, puts up the first post `start` px in front
 * of the hero; `make` builds a bare monster (combat.makeMon, passed in to keep imports one-way): posts, and the
 * monsters and bosses 放怪 puts down (BACKLOG 55).
 */
export function setupDojo(from: 'title' | 'town', backup: string, make: MonMaker, learnAll = false): DojoRun {
  const run: DojoRun = { from, backup, sel: -1, next: 1, hero: { infMp: false, noCd: false, inv: false, learnAll }, falls: 0, foes: [], nextFoe: 1, attrs: {}, set: {}, lamps: litOnes().length };
  game.dojo = run; game.cleared = true; // no waves, no clock, the door stays shut
  if (learnAll) tidyBar(); // 学会全部技能 from the start: the copy's bar holds them (SPEC M3.6 1.)
  clearDojoStats(true);
  postMaker = (x, y) => make('post', x, y); setFoeMaker(make);
  addPost();
  return run;
}

/** Adds a post (up to `maxPosts`) on the first free spot in the row in front of the start (`gap` px apart, the data's unless given); it gets selected. Returns its id, or -1. */
export function addPost(cfg: Partial<PostCfg> = {}, gap = dojoData().gap): number {
  const run = game.dojo, D = dojoData(); if (!run || !postMaker || posts().length >= D.maxPosts) return -1;
  const taken = new Set(posts().map((e) => e.post!.hx));
  let x = START_X + D.start; while (taken.has(x)) x += gap;
  const y = W.hero?.y ?? START_Y, e = postMaker(x, y);
  e.post = { ...DEF_POST, ...cfg, id: run.next++, hx: x, hy: y };
  shape(e); standUp(e); W.ents.push(e); dust(x, y, 8);
  run.sel = e.post.id;
  return e.post.id;
}
/** Removes the selected post (the next one left gets selected). */
export function removePost(): void {
  const e = selPost(); if (!e || !game.dojo) return;
  e.remove = true; if (game.focus === e) game.focus = null;
  game.dojo.sel = posts()[0]?.post!.id ?? -1;
}
/** Removes every post. */
export function clearPosts(): void { for (const e of posts()) e.remove = true; game.focus = null; if (game.dojo) game.dojo.sel = -1; }
/** Selects post `id` (clicked on screen or in the list). */
export function selectPost(id: number): void { if (game.dojo && posts().some((e) => e.post!.id === id)) game.dojo.sel = id; }
/** Changes the selected post's settings; a new size or HP stands it up again with full HP. */
export function setPost(cfg: Partial<PostCfg>): void {
  const e = selPost(); if (!e) return;
  const P = e.post!, reshape = (cfg.size !== undefined && cfg.size !== P.size) || (cfg.hp !== undefined && cfg.hp !== P.hp) || (cfg.juggle !== undefined && cfg.juggle !== P.juggle) || (cfg.lv !== undefined && cfg.lv !== P.lv);
  Object.assign(P, cfg);
  if (P.hp !== null) P.hp = Math.max(1, Math.round(P.hp));
  if (P.lv !== null) P.lv = clamp(Math.round(P.lv), 1, maxLv());
  if (reshape) { shape(e); standUp(e); }
}

/** Changes the hero switches. */
/** Sets the hero switches; turning 学会全部技能 on or off lays the (copied) skill bar out again (整理, SPEC M3.6 1.). */
export function setHeroSw(p: Partial<DojoHero>): void {
  if (!game.dojo) return;
  const all = game.dojo.hero.learnAll; Object.assign(game.dojo.hero, p);
  if (p.learnAll !== undefined && p.learnAll !== all) tidyBar();
}
/** Sets the stats the 修炼场 adds (BACKLOG 67; a key set to 0 is gone); max HP and MP follow. */
export function setAttrs(p: Partial<Stats>): void {
  if (!game.dojo) return;
  const a = { ...game.dojo.attrs, ...p };
  game.dojo.attrs = Object.fromEntries(Object.entries(a).filter(([, v]) => v)) as Partial<Stats>;
  syncHero();
}

/** Sets the main stats the 修炼场 puts in place of class and gear (改成, BACKLOG 72; null takes one back). */
export function setMain(p: Partial<Record<MainStat, number | null>>): void {
  if (!game.dojo) return;
  const a: Partial<Record<MainStat, number | null>> = { ...game.dojo.set, ...p };
  game.dojo.set = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== null && v !== undefined && Number.isFinite(v)).map(([k, v]) => [k, Math.max(0, Math.round(v!))])) as Partial<Record<MainStat, number>>;
  syncHero();
}
/** 清掉改动 (BACKLOG 72): no 改成, no 另加. */
export function clearAttrs(): void { if (!game.dojo) return; game.dojo.attrs = {}; game.dojo.set = {}; syncHero(); }

/**
 * Sets the hero's level on the save copy (BACKLOG 72; 1 to the cap, EXP 0): stats follow at once, HP and MP fill up, the
 * posts that follow the hero's level take the new one, the monsters put down are put down again. Going up, the skills
 * the levels passed teach (BACKLOG 85) go into the copy's empty slots.
 */
export function setHeroLv(lv: number): void {
  const h = W.hero; if (!game.dojo || !Number.isFinite(lv)) return;
  const lv0 = heroLv();
  save.lv = clamp(Math.round(lv), 1, maxLv()); save.exp = 0;
  for (let L = lv0 + 1; L <= save.lv; L++) for (const k of levelSkills(L)) placeNew(k);
  syncHero(); if (h) { h.hp = h.maxHp; h.mp = mpCap(h); }
  for (const e of posts()) if (e.post!.lv === null) { const hp = e.hp; shape(e); if (e.dead) e.hp = hp; }
  if (game.dojo.foes.length) resetFoes(); // the monsters put down come back at the new level (SPEC M3.5 14.)
}

/**
 * Wears equipment `id` (an index into data/equipment.json; -1 takes the piece off, not the weapon) on the save copy: a
 * piece not owned yet is added to the copy's bag. Any level (a dev tool). The hero's max HP and MP follow.
 */
export function setGear(slot: Slot, id: number): void {
  if (!game.dojo) return;
  if (id < 0) { if (slot !== 'weapon') save.worn[slot] = -1; }
  else {
    const q = W.D.equipment[id]; if (!q || q.slot !== slot) return;
    let i = save.bag.findIndex((b) => b.id === id);
    if (i < 0) { save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); i = save.bag.length - 1; }
    save.worn[slot] = i;
  }
  syncHero();
}
/**
 * Puts class `cls` on the save copy (BACKLOG 201; `__game.cls` tries one that is not open yet): no branch, the weapon
 * that class starts with (one with none made yet: empty hands, BACKLOG 246), the bar laid out with its own skills. Returns the class.
 */
export function setClass(cls: string): string {
  if (!game.dojo || fixCls(cls) !== cls || !W.D.growth.cls[cls]) return save.cls;
  save.cls = cls; save.fresh = []; const w = classOf(cls).weapon; if (w !== undefined) setGear('weapon', w); else save.worn.weapon = -1;
  setBranch(null); return save.cls;
}
/** Sets the worn weapon's enhance level (0 to the data's max) on the save copy. */
export function setLv(lv: number): void {
  const b = wornEntry('weapon'); if (!game.dojo || !b) return;
  b.lv = clamp(Math.round(lv), 0, W.D.enhance.max);
  syncHero();
}

/** 一键复位: the hero back at the start with full HP and MP and no cooldowns; posts and spawned foes stand up on their spots; projectiles gone. Stats stay. */
export function resetDojo(): void {
  const h = W.hero; if (!game.dojo || !h) return;
  Object.assign(h, { x: START_X, y: START_Y, z: 0, vx: 0, vy: 0, vz: 0, jvx: 0, jvy: 0, face: 1, state: 'idle', st: 0, move: null, mkey: null, stun: 0, inv: 0, dead: false, hp: h.maxHp, mp: mpCap(h), backCd: 0, juggle: 0 });
  h.hitDone.clear();
  for (const k in h.cds) h.cds[k as keyof Hero['cds']] = 0;
  for (const e of posts()) standUp(e);
  W.projs = []; W.items = []; resetRune(); resetSaint(); // the circles go too (BACKLOG 47); 巨剑 in hand, no stacks (BACKLOG 48)
  Object.assign(game, { freeze: 0, slow: 0, combo: 0, comboT: 0, focus: null });
  resetFoes(); // the monsters and bosses put down come back on their spots (BACKLOG 55)
  endAwake(); // no 觉醒 state: the next press opens it again (BACKLOG 113)
}

/** The hero's HP ran out in the 修炼场: it fills up again (no fall), counted. Returns true when it did. */
export function dojoRefill(h: Hero): boolean {
  if (!game.dojo || h.hp > 0) return false;
  h.hp = h.maxHp; game.dojo.falls++;
  return true;
}

/** A post with set HP was brought to 0: it topples and lies there until 一键复位. */
export function postDown(e: Mon, dir: number): void {
  e.hp = 0; e.dead = true; go(e, 'fallen'); e.vx = dir * 30 * e.km; e.vy = 0; e.move = null;
  sfx('land'); dust(e.x, e.y, 10);
}

/** The boss-size post's arm sweep wind-up (its weak spot is lit) can be interrupted by a heavy hit. */
export const postBreakable = (e: Mon): boolean => e.kind === 'post' && e.post?.size === 'boss' && !e.dead && e.brkCd <= 0 && e.state === 'wind';

/** One step of a post (monsters.updateMon calls it; timers are already counted down). */
export function updatePost(e: Mon, dt: number): void {
  const P = e.post!, D = dojoData(), A = postAttack(e), h = W.hero;
  switch (e.state) {
    case 'fallen': e.vx *= 0.85; e.vy = 0; return;
    // 浮空倒地 off: it flinches on the spot
    case 'hurt': e.vx = P.juggle ? e.vx * 0.85 : 0; e.vy = 0; e.stun -= dt; if (e.stun <= 0) { go(e, 'idle'); e.juggle = 0; e.bounced = false; } return;
    case 'air': return;
    case 'down': e.vx *= 0.8; e.vy = 0; if (e.st >= 0.8) go(e, 'getup'); return;
    case 'getup': e.vx = 0; if (e.st >= 0.3) { go(e, 'idle'); e.juggle = 0; e.bounced = false; } return;
    case 'interrupted': e.vx = 0; e.vy = 0; if (e.st > D.brkStun) go(e, 'idle'); return;
    case 'wind': e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'swing'); sfx('swing'); } return;
    case 'swing':
      if (!e.hitDone && e.st > (A.hitAt ?? 0)) { e.hitDone = true; meleeHits(e, { box: A.box!, ...A.hit, ...(P.soft ? { fix: 0 } : {}) }, false); }
      if (e.st > (A.active ?? 0)) go(e, 'recover');
      return;
    case 'recover': if (e.st > A.recover) go(e, 'idle'); return;
  }
  // idle: a post knocked off its spot walks back
  const dx = P.hx - e.x, dy = P.hy - e.y;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
    const d = Math.hypot(dx, dy), v = Math.min(D.walk * roused(e), d / Math.max(dt, 1e-6));
    e.vx = (dx / d) * v; e.vy = (dy / d) * v; e.state = 'walk'; turnTo(e, dx > 0 ? 1 : -1, 'look');
    return;
  }
  e.vx = 0; e.vy = 0; e.x = P.hx; e.y = P.hy; e.state = 'idle';
  // 还手: with the hero near (in reach along the room and within the arm's depth), every `every` s from one wind-up to the next
  if (P.hitBack && h && !h.dead && e.cd <= 0 && !stunned(e) && Math.abs(aimOf(e).x - e.x) < D.hitBack.near && Math.abs(aimOf(e).y - e.y) <= A.box![2]) {
    turnTo(e, aimOf(e).x >= e.x ? 1 : -1, 'move'); go(e, 'wind'); e.cd = D.hitBack.every;
  }
}

/** One step of the 修炼场 (flow.update calls it): the hero switches. */
export function updateDojo(): void {
  const run = game.dojo, h = W.hero; if (!run || !h) return;
  if (run.hero.infMp) h.mp = mpCap(h);
  if (run.hero.noCd) for (const k in h.cds) h.cds[k as keyof Hero['cds']] = 0;
}

/**
 * Ends the 修炼场 (leaving, or any way out: a new run, the title, 落星镇): the save goes back to what it was on entering.
 * Returns where 离开 goes back to, or null when not in the 修炼场.
 */
export function endDojo(): 'title' | 'town' | null {
  const run = game.dojo; if (!run) return null;
  const s = save as unknown as Record<string, unknown>, mute = save.mute;
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, JSON.parse(run.backup), { mute }); // sound on or off is the machine's, not the copy's (BACKLOG 174)
  game.dojo = null; postMaker = null; setFoeMaker(null); boons.dojo = []; // 残光 ticked on (BACKLOG 152) go with the 修炼场
  W.ents = []; W.projs = []; W.items = []; game.focus = null; game.boss = null;
  return run.from;
}

/** Plain snapshot for window.__game.state().dojo. */
export function dojoInfo() {
  const run = game.dojo; if (!run) return null;
  return {
    from: run.from, sel: run.sel, falls: run.falls, lamps: run.lamps, hero: { ...run.hero }, foes: foeInfo(),
    lv: heroLv(), attrs: { ...run.attrs }, set: { ...run.set },
    posts: posts().map((e) => ({ id: e.post!.id, size: e.post!.size, hp: e.post!.hp, lv: e.lv, ownLv: e.post!.lv, armor: e.post!.armor, juggle: e.post!.juggle, hitBack: e.post!.hitBack, x: e.x, y: e.y, z: e.z, w: e.w, h: e.h, curHp: e.hp, state: e.state, fallen: !!e.dead, brkCd: e.brkCd })),
  };
}

/**
 * The 导出 object (BACKLOG 42, 72): class, branch (null: not changed class, BACKLOG 44), worn gear (equipment ids and names),
 * weapon enhance level, the hero's level, the 改成 / 另加 changes, then the damage stats (with the ways and the terms).
 */
export function dojoExport() {
  const gear = Object.fromEntries(SLOTS.map((slot) => { const b = save.bag[save.worn[slot]], q = b && W.D.equipment[b.id]; return [slot, q ? { id: b.id, name: q.name } : null]; }));
  return { cls: save.cls, branch: save.branch as string | null, gear, lv: wornEntry('weapon')?.lv ?? 0, heroLv: heroLv(), set: { ...game.dojo?.set }, attrs: { ...game.dojo?.attrs }, ...dojoStats() };
}
export type DojoExport = ReturnType<typeof dojoExport>;
