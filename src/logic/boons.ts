// 残光 (BACKLOG 152, SPEC M5.5 6., docs/CLASS.md 残光): 巡井's blessings for one run. After floors `rogue.boonAfter`
// (1–4) are cleared, three shards float up in the middle of the last room, drawn with the run's own stream from the ones
// this branch can take, whose skill (`need`) is learned and not taken yet this run. Walking near one shows its card; a
// hit (any of the hero's, a skill's too) takes it in and the other two sink; walking into the 井口 takes none. Taken
// boons live on the run only (`WellRun.boons`): leaving the well (home, a fall, 回落星镇) ends the run, nothing is saved.
// The 修炼场 (dev only) can tick any of them on (`boons.dojo`). What each one does is logic/boonHits.ts.
import { game, W, save, sfx } from './state';
import { traits } from './heroClass';
import { wellRng } from './wellGen';
import { knows } from './absorb';
import { sayOnce } from './bubbles';
import { burst } from './fx';
import { cam } from './camera';
import { VW } from './consts';
import { fill, TXT } from './text';
import type { SkillKey } from './data';
import type { Mon } from './types';
import type { WellRun } from './well';

/** A 残光's data (well.json `boons`). */
export type BoonSpec = (typeof W.D.well.boons)[string];
/** The 修炼场's ticked 残光 (a run's own are `WellRun.boons`); `tally` per boon this run: times it went off and damage. */
export const boons = { dojo: [] as string[], tally: {} as Record<string, { n: number; dmg: number }> };
/** Shards take hits (the fast auto-fighter's never; the walking bot picks one, BACKLOG 157: logic/bot.ts setBot, logic/wellBot.ts). */
export const shardRules = { take: true };

/** The 残光 working now (in a run down the well, or the 修炼场's). */
export const boonsOn = (): string[] => (game.well ? game.well.boons : game.dojo ? boons.dojo : []);
/** Whether 残光 `id` works now. */
export const boonOn = (id: string): boolean => boonsOn().includes(id);
/** A new run (or 修炼场 tally reset): the counts go (the run's boons go with the run itself). */
export function clearBoonTally(): void { boons.tally = {}; }
/** 残光 `id` went off once (a star burst, a light sent, a ring, …). */
export function boonTally(id: string): void { (boons.tally[id] ??= { n: 0, dmg: 0 }).n++; }
/** HP a hit of 残光 `id` took. */
export function boonDmg(id: string, dmg: number): void { (boons.tally[id] ??= { n: 0, dmg: 0 }).dmg += dmg; }
/** The id of the boon named `name` (a hit's stats key), else null. */
export const boonByName = (name: string): string | null => Object.entries(W.D.well.boons).find(([, b]) => b.name === name)?.[0] ?? null;

/** Whether branch `b` can take boon `id` with skills `has`: its own branch (or every one) and its skill learned. */
export function boonFits(id: string, b: string | null, has: (k: SkillKey) => boolean = knows): boolean {
  const s = W.D.well.boons[id]; if (!s) return false;
  return (s.branch === undefined || s.branch === b) && (s.need === undefined || has(s.need as SkillKey));
}
/** The boons that do something so far: BACKLOG 153 and 154 add theirs here as they land (a boon that does nothing is never offered). */
export const BOONS_READY: readonly string[] = ['starTail', 'chaseLight', 'burst', 'heavyLand', 'riposte', 'shatter', 'dashChain', 'beads', 'bleedOut', 'bloodDebt', 'circleBack', 'circleEye', 'swordCall', 'edgeHold', 'embers', 'backfire', 'spareParts', 'tighten', 'topUp', 'partingShot', 'starfire', 'applause', 'tremor', 'homing', 'early', 'oldDebt', 'slipPast', 'leftShade', 'aftertaste', 'dirtyTrick', 'linkedTraps', 'looseArrows'];
/** The boons a run could be offered now (data order): working, fitting, not taken yet. */
export const boonPool = (taken: readonly string[], b: string | null = save.branch, has?: (k: SkillKey) => boolean): string[] =>
  Object.keys(W.D.well.boons).filter((id) => BOONS_READY.includes(id) && !taken.includes(id) && boonFits(id, b, has));
/** The `rogue.offer` boons offered after floor `d` of a run with `seed`: drawn without repeats from the pool by the floor's own stream. */
export function drawOffer(seed: number, d: number, taken: readonly string[], b: string | null = save.branch, has?: (k: SkillKey) => boolean): string[] {
  const pool = boonPool(taken, b, has), rnd = wellRng(seed, 'rogue', d, 'boons'), out: string[] = [];
  while (out.length < W.D.well.rogue.offer && pool.length) out.push(pool.splice(Math.min(pool.length - 1, Math.floor(rnd() * pool.length)), 1)[0]);
  return out;
}
/** Floor `r.d` of 巡井 offers boons once cleared. */
export const offersAfter = (r: WellRun): boolean => r.mode === 'rogue' && W.D.well.rogue.boonAfter.includes(r.d);

/** The shards in the room (story-prop entities of kind 'boon': `who` is the boon id). */
export const shards = (): Mon[] => W.ents.filter((e) => e.prop?.kind === 'boon' && !e.remove);
/**
 * The floor's last room was cleared (logic/flow.ts): on the floors that offer, three shards float up in the middle,
 * `gear.boonGap` apart (`boonGapTall` in a narrower, portrait view: BACKLOG 161b); the first time a hero sees them they say well.boon (once per character). `make` builds a bare prop.
 */
export function offerBoons(r: WellRun, make: (x: number, y: number) => Mon): void {
  if (!offersAfter(r)) return;
  const G = W.D.well.gear, ids = drawOffer(r.seed, r.d, r.boons), gap = cam.viewW < VW ? G.boonGapTall : G.boonGap;
  ids.forEach((id, i) => {
    const e = make(G.boonX + (i - (ids.length - 1) / 2) * gap, G.lampY);
    Object.assign(e, { w: 14, h: 20, face: 1, state: 'idle', inv: 0, z: G.boonZ });
    e.prop = { kind: 'boon', who: id, flag: '', line: '', hits: 0, casts: [], side: -1, t: i * 0.7 };
    W.ents.push(e);
  });
  if (ids.length && W.hero) sayOnce('well.boon', W.hero);
}
/** The shard nearest the hero within `gear.boonNear` px (its card shows), one the hero faces before any behind (a swing takes that one, BACKLOG 161b), else null. */
export function nearShard(): Mon | null {
  const h = W.hero; if (!h || h.dead) return null;
  const near = W.D.well.gear.boonNear; let best: Mon | null = null, bd = Infinity;
  for (const e of shards()) { if (e.state !== 'idle') continue; const d = Math.hypot(e.x - h.x, (e.y - h.y) * 2), k = d + ((e.x - h.x) * h.face < 0 ? near : 0); if (d <= near && k < bd) { bd = k; best = e; } }
  return best;
}
/** A 枪手's or a 魔法师's blow may take shard `e` now: only the one whose card shows (BACKLOG 213). A bullet still flying as a floor is cleared would choose for the player. Anyone else reaches no farther than that anyway. */
export const shardMeant = (e: Mon): boolean => !traits().far || nearShard() === e;
/** A hit of the hero's on a shard (logic/props.ts): taken in (once), the others sink. True if it was taken. */
export function shardHit(e: Mon): boolean {
  const id = e.prop?.who; if (!id || e.state !== 'idle' || !shardRules.take || !game.well || !shardMeant(e)) return false;
  takeBoon(id);
  e.state = 'taken'; e.st = 0;
  for (const o of shards()) if (o !== e && o.state === 'idle') { o.state = 'sink'; o.st = 0; }
  burst(e.x, e.y, e.z + 10, 14, '#fff6d8', 120, 0.4, 2); sfx('skill');
  return true;
}
/** Takes 残光 `id` into the run (the debug interface's `boon(id)` too); a boon already taken is not taken twice. */
export function takeBoon(id: string): void { const r = game.well; if (r && W.D.well.boons[id] && !r.boons.includes(id)) r.boons.push(id); }
/** One step of a shard: it bobs; taken, it flies into the hero's chest (0.4 s); sinking, it goes down into the 井口 (`gear.boonSink` s). */
export function shardStep(e: Mon, dt: number): void {
  const p = e.prop!, G = W.D.well.gear, h = W.hero; p.t += dt; e.st += dt;
  if (e.state === 'idle') e.z = G.boonZ + Math.sin(p.t * 2.4) * 3;
  else if (e.state === 'taken') { if (h) { const k = Math.min(1, dt * 10); e.x += (h.x - e.x) * k; e.y += (h.y - e.y) * k; e.z += (h.z + h.h * 0.6 - e.z) * k; } if (e.st >= 0.4) e.remove = true; }
  else if (e.state === 'sink') { e.z -= dt * 60; if (e.st >= G.boonSink) e.remove = true; }
}
/** `state().well.boons` and the HUD's row: the boons taken this run, in order. */
export const boonsNow = (): string[] => [...boonsOn()];
/** `stats().well.boons`: per boon taken (or ticked), times it went off and damage. */
export const boonStats = (): Record<string, { n: number; dmg: number }> => Object.fromEntries(boonsOn().map((id) => [id, { ...(boons.tally[id] ?? { n: 0, dmg: 0 }) }]));

/** Boon `id`'s numbers for the hero's class (well.json `byCls`, BACKLOG 229). */
export const boonNums = (id: string): Record<string, unknown> => { const b = W.D.well.boons[id] as Record<string, unknown> & { byCls?: Record<string, object> }; return { ...b, ...b?.byCls?.[save.cls] }; };
/** Which number of boon `id` (well.json `boons`) each placeholder of its words is (BACKLOG 235); 倍率 and 百分比 are shares, written × 100. */
const BOON_VARS: Record<string, Record<string, string | string[]>> = {
  starTail: { 秒: 'delay', 倍率: 'mult' }, chaseLight: { 倍率: 'mult' }, burst: { 倍率: 'mult' }, heavyLand: { 倍率: 'mult', 倍数: 'air' }, riposte: { 倍率: 'mult' }, shatter: { 秒: 'time', 倍数: 'rate' },
  dashChain: { 次数: 'times', 百分比: 'mult', 层数: 'coat' }, beads: { 次数: 'every', 倍率: 'mult' }, bleedOut: { 百分比: 'to', 增伤: 'per' }, bloodDebt: { 百分比: 'mul' }, circleBack: { 秒: 'delay' }, circleEye: { 倍率: 'mult' },
  swordCall: { 百分比: ['mult', 'dual'], 秒: 'gap' }, edgeHold: { 秒: 'over', 间隔: 'every', 百分比: 'mult' }, embers: { 秒: 'life', 倍率: 'burn' }, backfire: { 倍率: 'mult' }, spareParts: { 留: 'life', 秒: 'time' },
  tighten: { 百分比: 'mult', 秒: 'every' }, topUp: { 次数: 'every', 倍率: 'mult' }, partingShot: { 个数: 'n', 倍率: 'mult' }, applause: { 倍率: 'mult' }, tremor: { 秒: 'time', 百分比: 'up' }, homing: { 倍率: 'mult' }, early: { 秒: 'after', 平时: 'past' }, slipPast: { 倍率: 'mult' }, leftShade: { 倍率: 'mult' }, aftertaste: { 层数: 'coat' }, dirtyTrick: { 倍率: ['mult', 'four', 'five'] }, looseArrows: { 倍率: 'mult' },
};
/** Boon `id`'s effect lines (docs/STORY.md 残光), their numbers from well.json (余温 burns as any fire: status.json; 早到 also says what a 旧我 takes without it: branches.json). */
export function boonLines(id: string): string[] {
  const b = { ...boonNums(id), burn: W.D.status.burn.mult, past: W.D.branches.chrono.core?.past?.after } as Record<string, unknown>;
  const vars = Object.fromEntries(Object.entries(BOON_VARS[id] ?? {}).map(([p, k]) => [p, [k].flat().map((q) => { const v = typeof b[q] === 'number' ? (b[q] as number) : 0; return p === '倍率' || p === '百分比' ? Math.round(v * 1000) / 10 : v; })]));
  return (TXT.well.boonFxByCls[save.branch ?? '']?.[id] /* a branch's own (BACKLOG 309) */ ?? TXT.well.boonFxByCls[save.cls]?.[id] ?? TXT.well.boonFx[id] ?? []).map((l) => fill(l, vars));
}
