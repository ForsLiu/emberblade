// 修炼场 放怪 (BACKLOG 55, SPEC M3 1.): any monster from data/monsters.json or boss from data/bosses.json put down in front
// of the hero. `act` off: it stands and takes hits (hit reactions still play), never walks or attacks. A boss can be set to
// `repeat` one move: it starts that move every time its cooldown is up, in reach or not, warnings as usual (logic/boss.ts).
// No story: a spawned boss is not seated, says nothing, lights nobody, does not give up, gives no star core and shatters
// like a star shade when it falls (logic/bossEnd.ts, logic/absorb.ts); nothing drops (logic/loot.ts). Spawned monsters
// use the data's base numbers, not a dungeon's multiplier (combat.makeMon). Interrupts count in the 修炼场 stats as usual.
import { dbg, game, W } from './state';
import type { GameData } from './data';
import { clamp } from './util';
import { dust } from './fx';
import { ROOM, type MonKind } from './consts';
import type { FoeCfg, FoeState, Mon } from './types';

/** Builds a bare monster (combat.makeMon, handed over by dojo.setupDojo to keep imports one-way). */
export type MonMaker = (kind: MonKind, x: number, y: number, bid?: string) => Mon;
let make: MonMaker | null = null;
export const setFoeMaker = (m: MonMaker | null): void => { make = m; };

/** Every kind that can be put down: the monsters, then the bosses (by id). */
export const foeKinds = (): string[] => [...Object.keys(W.D.monsters), ...Object.keys(W.D.bosses)];
/** On the 放怪 list: not a monster met only in a dungeon still being built (`soon`, BACKLOG 162), except with ?dev. */
export const metKind = (k: string): boolean => {
  const inIt = (d: GameData['dungeons'][number]): boolean => d.boss === k || d.rooms.some((r) => r.some((w) => w.some(([n]) => n === k)));
  return !!dbg.dev || !W.D.dungeons.some((d) => d.soon && inIt(d)) || W.D.dungeons.some((d) => !d.soon && inIt(d));
};
export const isBossKind = (k: string): boolean => k in W.D.bosses;
/** The moves `repeat` can name for kind `k` (a boss's attack keys, 你的影子's copied skills too; none for a monster). */
export const foeMoves = (k: string): string[] => (isBossKind(k) ? [...Object.keys(W.D.bosses[k].attacks), ...Object.keys(W.D.bosses[k].copies ?? {})] : []);
/** The spawned foes still in the room. */
export const foes = (): Mon[] => W.ents.filter((e) => !!e.foe && !e.remove);

/** `repeat` kept only when it names a move of that kind. */
const fixRepeat = (kind: string, r: string | null | undefined): string | null => (r && foeMoves(kind).includes(r) ? r : null);

/** Builds foe `f` on its spot. */
function place(f: FoeState): void {
  if (!make) return;
  const boss = isBossKind(f.kind), e = boss ? make('boss', f.hx, f.hy, f.kind) : make(f.kind as MonKind, f.hx, f.hy);
  e.foe = f; e.shade = false; e.face = W.hero && W.hero.x > f.hx ? 1 : -1;
  W.ents.push(e); dust(f.hx, f.hy, 10);
  if (boss) game.boss = e; // the big HP bar follows the last boss put down
}

/**
 * Puts down a monster or boss of `kind` in front of the hero (the next free spot `gap` px on, up to `max`). Returns its
 * id, or -1 (not in the 修炼场, unknown kind, at the limit).
 */
export function spawnFoe(kind: string, cfg: Partial<Omit<FoeCfg, 'kind'>> = {}): number {
  const run = game.dojo, D = W.D.dojo.foes, h = W.hero; if (!run || !h || !foeKinds().includes(kind) || run.foes.length >= D.max) return -1;
  const dir = h.face >= 0 ? 1 : -1, taken = new Set(run.foes.map((f) => f.hx));
  let x = clamp(Math.round(h.x + dir * D.at), D.margin[0], ROOM.w - D.margin[1]), n = 0;
  while (taken.has(x) && n++ < D.max) x = clamp(x + dir * D.gap, D.margin[0], ROOM.w - D.margin[1]);
  const f: FoeState = { kind, act: cfg.act ?? true, repeat: fixRepeat(kind, cfg.repeat), id: run.nextFoe++, hx: x, hy: h.y };
  run.foes.push(f); place(f);
  return f.id;
}

/** Changes `act` and `repeat` on every spawned foe (`repeat` only on those that have that move; a foe without it keeps its own). */
export function setFoes(cfg: Partial<Omit<FoeCfg, 'kind'>>): void {
  for (const f of game.dojo?.foes ?? []) {
    if (cfg.act !== undefined) f.act = cfg.act;
    if (cfg.repeat !== undefined && (cfg.repeat === null || foeMoves(f.kind).includes(cfg.repeat))) f.repeat = cfg.repeat;
  }
}

/** Takes away every spawned foe (and the list 一键复位 brings them back from). */
export function clearFoes(): void {
  for (const e of foes()) e.remove = true;
  if (game.focus?.foe) game.focus = null;
  if (game.boss?.foe) game.boss = null;
  if (game.dojo) game.dojo.foes = [];
}

/** 一键复位: every foe put down so far is back on its spot with full HP, standing (fallen ones come back too). */
export function resetFoes(): void {
  const run = game.dojo; if (!run) return;
  for (const e of foes()) e.remove = true;
  W.ents = W.ents.filter((e) => !e.foe);
  game.boss = null;
  for (const f of run.foes) place(f);
}

/** Plain snapshot for window.__game.state().dojo.foes. */
export function foeInfo() {
  return foes().map((e) => ({ id: e.foe!.id, kind: e.foe!.kind, act: e.foe!.act, repeat: e.foe!.repeat, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, state: e.state, mv: e.mv, dead: !!e.dead, end: e.end }));
}
