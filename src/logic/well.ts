// 百星井 in play (BACKLOG 148, SPEC M5.5 4., docs/STORY.md 百星井（落星镇）, 井里的 HUD 和提示): a run down the well on the
// floors logic/wellGen.ts builds — who may go down which way (the 落星镇 panel's rows and 老霍克's first line), starting a
// run, entering a floor (its banner, its rooms in place of a dungeon's, the floor's level and multipliers on the monsters,
// its own drop stream), and the floor's last room: once cleared the 井灯 lights (巡井 only on its last floor) and the
// 井口's cage comes down (not on 巡井's last floor); walking into the 井口 sinks the cage (the screen dark, ≤ 0.6 s) to the
// next floor; standing in the lamp's light `dig.lamp` seconds goes home through the result panel.
// The run's end, its result lines, the well's 史诗保底 and the per-floor stats are logic/wellEnd.ts (BACKLOG 149).
// 残光 (BACKLOG 152) are logic/boons.ts; 捞星's bag and 夜雾 (BACKLOG 155) logic/dig.ts; 探底's chest and start floors (156) logic/abyss.ts.
import { STRUCK } from './consts';
import { isShut } from './classes';
import { game, W, save as liveSave, type Save } from './state';
import { weaponDue } from './weaponFloor';
import { wellFloor, wellPool, wellRng, wellDrops, WELL_MODES, type WellFloor, type WellMode, type WellRoom } from './wellGen';
import { fill, TXT } from './text';
import { storyLine } from './story';
import { heroLv } from './level';
import { floorLog, newLog, type WellEndHow } from './wellEnd';
import { wellLook } from './wellLook';
import { clearBoonTally, nearShard, shards } from './boons';
import { bagShines, bagSize, digging, fogFor } from './dig';
import { chestNow } from './abyss';

/** `state().well.chest`: the 旧矿灯's chest in the room (where, knocks so far, idle or open), else null. */
function chestState(): { x: number; y: number; hits: number; state: string; got: number | null } | null {
  const e = chestNow(), r = game.well; return e ? { x: e.x, y: e.y, hits: e.prop!.hits, state: e.state, got: r?.chests.find((c) => c.d === r.d)?.id ?? null } : null;
}

/**
 * The save's 百星井 record (SPEC M5.5 4.): runs started, the deepest 探底 floor reached, the deepest floor 捞星 got out of;
 * `open` (BACKLOG 167): 捞星 and 探底 can be taken, from the first ending struck on.
 */
export interface WellSave { runs: number; best: number; dig: number; open: boolean }
export const noWell = (): WellSave => ({ runs: 0, best: 0, dig: 0, open: false });

/**
 * A run down the well: the way down, the seed, the floor now (`d`, 1-based) and how it was built, the hero's level at the
 * start (巡井's floors follow it), `short` (tests: each floor is only its third room), the lamp lit and the seconds
 * stood in its light, the cage down, the seconds left of the cage sinking (the screen dark), and the drop stream.
 */
export interface WellRun {
  mode: WellMode; seed: number; d: number; start: number; floor: WellFloor; lv: number; short: boolean;
  lit: boolean; stand: number; cage: boolean; sink: number; drops: () => number;
  /** BACKLOG 149 (logic/wellEnd.ts): 探底's deepest floor before this run; bosses counted by the well's 史诗保底 and 史诗 since the last one; how the run ended. */
  best0: number; epicBosses: number; epicSince: number; end: WellEndHow | null;
  /** BACKLOG 152 (logic/boons.ts): the 残光 taken this run, in order (gone with the run, never saved). */
  boons: string[];
  /**
   * BACKLOG 155 (logic/dig.ts, 捞星 only): the bag (equipment ids picked up, materials by grade), the 夜雾's seconds left on
   * this floor, the seconds left of the engulfing show, and what became of the bag (home with `bagOut` things, or lost).
   */
  bag: number[]; mats: number[]; fog: number; engulf: number; bagGone: 'home' | 'lost' | null; bagOut: number;
  /** BACKLOG 156 (logic/abyss.ts, 探底): the 旧矿灯 chests opened this run (each floor's once) and the piece each gave (-1: none). */
  chests: { d: number; id: number }[];
}

/** The record, repaired for an old save (M5 saves: none). A save from before BACKLOG 167 has no `open`: open when 观星台 was beaten, so nobody's well shuts again. */
export function fixWell(s: Save = liveSave): void {
  const v = (s as { well?: unknown }).well as Partial<WellSave> | undefined, out = noWell();
  if (v && typeof v === 'object') for (const k of ['runs', 'best', 'dig'] as const) { const n = v[k]; if (typeof n === 'number' && Number.isInteger(n) && n >= 0) out[k] = n; }
  out.open = typeof v?.open === 'boolean' ? v.open : s.beat === true;
  s.well = out;
}

// ---- the 落星镇 panel ----

/** The 百星井 button: once the hero has a master (拜过师). */
export const wellShown = (s: Save = liveSave): boolean => s.branch !== null;
/** Way `m` can be taken: 巡井 with a master (`rogue.need` branch), 捞星 and 探底 once 终幕 is over (`deep.need` open). */
export const wellOpen = (m: WellMode, s: Save = liveSave): boolean => !isShut(s.cls, 'well') && (m === 'rogue' ? s.branch !== null : s.well.open);
/** The lock note on a row (docs/STORY.md: 后续版本 for a class it is not made for yet, 巡井 the 拜师 one, 捞星 and 探底 冬至夜以后); null when open. */
export const wellLock = (m: WellMode, s: Save = liveSave): string | null => (wellOpen(m, s) ? null : isShut(s.cls, 'well') ? TXT.classLocked : m === 'rogue' ? TXT.select.needBranch : TXT.well.lockDeep);
/** 老霍克's first line: the first that holds of well.best (探底 has been to floor `abyss.start`, 10), well.deep (捞星 and 探底 open), well.first. */
export function hockKey(s: Save = liveSave): 'well.best' | 'well.deep' | 'well.first' {
  return s.well.best >= W.D.well.abyss.start ? 'well.best' : s.well.open ? 'well.deep' : 'well.first';
}
export const hockLine = (s: Save = liveSave): string => fill(storyLine(hockKey(s))?.text ?? '', { 层数: s.well.best });
/** 探底's 最深 line, once it has been down at all. */
export const bestLine = (s: Save = liveSave): string => (s.well.best > 0 ? fill(TXT.well.best, { 层数: s.well.best }) : '');
/** Bosses still to go before the well's 史诗保底 (0: the next boss that can drop a 史诗 gives one; logic/wellEnd.ts counts). */
export const wellPityLeft = (s: Save = liveSave): number => Math.max(0, W.D.well.pity - s.pity.well);
/** The panel's last line (docs/STORY.md: the M5 words, counting the well's own 保底). */
export const wellPityLine = (s: Save = liveSave): string => { const n = wellPityLeft(s); return n ? fill(TXT.select.pity, { 次数: n }) : TXT.select.pityNext; };
/** The rows of the panel, in order. */
export const wellRows = (s: Save = liveSave): { mode: WellMode; name: string; sub: string; lock: string | null }[] =>
  WELL_MODES.map((m) => ({ mode: m, name: TXT.well.modes[m], sub: fill(TXT.well.subs[m], { 层数: W.D.well.abyss.chest.every }), lock: wellLock(m, s) }));

// ---- a run ----

/** Tests (`__game.wellShort`): runs started from the panel's real 下井 buttons are `short` (each floor its third room only). */
export const wellTest = { short: false };

/** The well's last floor for this way down (巡井 `rogue.floors`; 捞星 and 探底 have none). */
export const lastFloor = (r: WellRun): boolean => r.mode === 'rogue' && r.d >= W.D.well.rogue.floors;
/** The room being played. */
export const wellRoom = (r: WellRun = game.well!): WellRoom => r.floor.rooms[Math.min(game.room, r.floor.rooms.length - 1)];

/** Builds floor `d` of run `r` (a `short` run keeps only the third room). */
function build(r: WellRun, d: number): WellFloor {
  const f = wellFloor(r.mode, r.seed, d, { pool: wellPool(liveSave, W.D), lv: r.lv }, W.D);
  return r.short ? { ...f, rooms: f.rooms.slice(-1) } : f;
}

/** A new run (the caller has reset the world): floor `start`, its record counted. Throws when nothing is first-cleared. */
export function newWell(mode: WellMode, seed: number, start = 1, short = false): WellRun {
  const r: WellRun = { mode, seed, d: start, start, floor: undefined as unknown as WellFloor, lv: heroLv(), short, lit: false, stand: 0, cage: false, sink: 0, drops: () => 0, best0: liveSave.well.best, epicBosses: 0, epicSince: 0, end: null, boons: [], bag: [], mats: [0, 0, 0, 0, 0], fog: 0, engulf: 0, bagGone: null, bagOut: 0, chests: [] };
  r.floor = build(r, start);
  liveSave.well.runs++; newLog(); clearBoonTally();
  return r;
}
/** Moves run `r` to floor `d`: built, its numbers on the run (the difficulty for the gap between moves and gold), its drop stream. */
export function toFloor(r: WellRun, d: number): void {
  if (d !== r.d || !r.floor) r.floor = build(r, d);
  Object.assign(r, { d, lit: false, stand: 0, cage: false, sink: 0, drops: wellRng(r.seed, r.mode, d, 'drops') });
  if (digging(r)) r.fog = fogFor(d); // 捞星: each floor's 夜雾 starts over (BACKLOG 155)
  game.diff = r.floor.level.diff;
  floorLog(r);
}
/** The floor's banner text. */
export const floorBanner = (d: number): string => fill(TXT.well.banner, { 层数: d });
/** 探底's HUD line under the first (BACKLOG 156): 最深 {层数} (the record so far; null on the other ways down, and before any floor was cleared, 161b). */
export const bestHud = (r: WellRun): string | null => (r.mode === 'abyss' && liveSave.well.best > 0 ? fill(TXT.well.hudBest, { 层数: liveSave.well.best }) : null);
/** The HUD's first words: {模式} 第 {层数} 层. */
export const wellHud = (r: WellRun): string => fill(TXT.well.hud, { 模式: TXT.well.modes[r.mode], 层数: r.d });

/** The floor's last room was cleared: the lamp lights where it should, the cage comes down where there is a next floor. */
export function floorCleared(r: WellRun): void {
  r.lit = r.mode !== 'rogue' || lastFloor(r);
  r.cage = !lastFloor(r);
  if (r.mode === 'abyss') liveSave.well.best = Math.max(liveSave.well.best, r.d); // 探底's record: only a floor whose last room is cleared (BACKLOG 156)
}
/** The line over the lamp once lit (捞星: 带着东西回镇; 巡井's last floor and 探底: 回落星镇). */
export const lampLine = (r: WellRun): string => (r.mode === 'dig' ? TXT.well.lampDig : TXT.well.lampHome);
/** The same at the view's left edge while the lamp is off it (BACKLOG 160). */
export const lampFarLine = (r: WellRun): string => (r.mode === 'dig' ? TXT.well.lampDigFar : TXT.well.lampHomeFar);
/** The line once the cage is down. */
export const downLine = (r: WellRun): string => fill(TXT.well.down, { 层数: r.d + 1 });

/** The hero stands in the lamp's light (its pool, flattened as drawn: half as deep as wide). */
export function inLight(x: number, y: number, z: number): boolean {
  const G = W.D.well.gear, dx = (x - G.lampX) / G.lampR, dy = (y - G.lampY) / (G.lampR / 2);
  return z <= 1 && dx * dx + dy * dy <= 1;
}
/** The hero is in the 井口 (its width, on the ground). */
export const inShaft = (x: number, z: number): boolean => { const G = W.D.well.gear; return z <= 1 && Math.abs(x - G.shaftX) <= G.shaftW / 2; };

/**
 * One step of the floor's last room: the seconds stood in the lit lamp's light (walking out clears them, and so does being struck or knocked down in it, until the hero is on their feet again, BACKLOG 279; `dig.lamp` full
 * goes home: 'home'), and walking into the 井口 once the cage is down starts it sinking ('sink'). null otherwise.
 */
export function lastRoomStep(r: WellRun, hero: { x: number; y: number; z: number; state?: string; dead?: boolean }, dt: number): 'home' | 'sink' | null {
  if (hero.dead || r.sink > 0 || r.engulf > 0 || r.end) return null;
  if (r.lit && !STRUCK.includes(hero.state ?? '') && inLight(hero.x, hero.y, hero.z)) { r.stand += dt; if (r.stand >= W.D.well.dig.lamp - 1e-9) return 'home'; } else r.stand = 0;
  if (r.cage && inShaft(hero.x, hero.z)) { r.sink = W.D.well.gear.sink; return 'sink'; }
  return null;
}

/** A small monster's or elite's level, HP and attack on this floor (the floor's level on the growth curve, times its multipliers). */
export function wellMob(base: { hp: number; atk: number }, curve: (b: { hp: number; atk: number }, lv: number) => { hp: number; atk: number }, r: WellRun): { lv: number; hp: number; atk: number } {
  const L = r.floor.level, c = curve(base, L.lv);
  return { lv: L.lv, hp: Math.round(c.hp * L.hp), atk: Math.round(c.atk * L.atk) };
}
/** The boss room's boss at this floor (logic/wellGen.ts wellBoss), or null. */
export const wellBossNow = (r: WellRun): { lv: number; hp: number; atk: number } | null => wellRoom(r).boss ?? null;
/** What a monster drops here: the floor's table and item levels, from the floor's drop stream; `epic`: the well's 保底 makes the first piece a 史诗. */
export function wellLoot(r: WellRun, who: 'mob' | 'elite' | 'boss', epic = false): number[] {
  const has = (id: number, name: string): boolean => W.D.equipment[id]?.name === name;
  const own = (name: string): boolean => liveSave.bag.some((b) => has(b.id, name)) || r.bag.some((id) => has(id, name)); // 捞星: the run's bag too (BACKLOG 155)
  return wellDrops(r.floor.level, who, r.drops, W.D, liveSave.branch, own, epic, liveSave.cls, who === 'boss' && weaponDue(r.floor.level.tiers, r.bag));
}
/** The floor's EXP multiplier (巡井 `rogue.exp`, 捞星 and 探底 `deep.exp`). */
export const wellExp = (r: WellRun): number => r.floor.level.exp;

/** `state().well`: the way down, seed, floor, room, the floor's level and multipliers, item levels, lamp, cage, the deepest 探底 floor. */
export function wellNow(r: WellRun | null = game.well): Record<string, unknown> | null {
  if (!r) return null;
  const L = r.floor.level;
  return {
    mode: r.mode, seed: r.seed, d: r.d, start: r.start, room: game.room, rooms: r.floor.rooms.length, kind: wellRoom(r).kind,
    lv: L.lv, diff: L.diff, hp: L.hp, atk: L.atk, cd: L.cd, tiers: [...L.tiers], drops: L.drops,
    lit: r.lit, stand: r.stand, cage: r.cage, sink: r.sink, short: r.short, best: liveSave.well.best, pity: liveSave.pity.well, end: r.end,
    boons: [...r.boons], // 残光 (152)
    bag: digging(r) ? { eq: [...r.bag], mats: [...r.mats], n: bagSize(r), gone: r.bagGone, shines: bagShines(r) } : null, fog: digging(r) ? r.fog : null, engulf: r.engulf, // 捞星's bag and 夜雾 (155)
    chest: chestState(), // 探底's 旧矿灯 (BACKLOG 156)
    shards: shards().map((e) => ({ id: e.prop!.who, x: e.x, y: e.y, state: e.state })), card: nearShard()?.prop?.who ?? null, // BACKLOG 152: the shards up and the card showing
    look: wellLook(r.floor, game.room, W.D), // BACKLOG 150: what the room is drawn from
  };
}
