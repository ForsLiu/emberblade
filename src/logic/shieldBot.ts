// What both bots do with a 骑士's skills (BACKLOG 316, 318, 319; numbers: each skill's `bot` in data/skills.json); 举盾 is logic/guardBot.ts.
import { inert } from './consts';
import { press } from './input';
import { W } from './state';
import { bot, inFront, ready } from './branchBot';
import { aimHeld, dropHeld, heldNow } from './held';
import { shieldman } from './shieldman';
import { isElite } from './status';
import { has } from './afflict';
import { giftNow } from './gift'; import { openPick } from './gunBot'; import { awakeNow } from './awake'; import { altarBeats, altarSpec } from './altar'; import { allSins, sentenceSpec } from './sentence'; import { ARTS, bodyArts, bodySpec, bodySwaps, outAt } from './oneBody'; import { inBar } from './skillbar';
import { skillCd } from './sets';
import { holyNow } from './holy'; import { wardNow } from './aegis'; import { groundsNow } from './sanctum'; import { spillReach } from './paladinGear'; import { boxNow, countSins, sinCore, sinOn } from './sins'; import { nightOn } from './night'; import { canShape, heroShape } from './shapes'; import { petFoe } from './pet'; import { plantNow } from './might'; import { mounted } from './mount'; import { aimSwap, sinceSwap } from './swap';
import { blastZone, inEllipse } from './zones';
import type { ShapeId, SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

const foes = (): Mon[] => W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind));
const big = (e: Mon): boolean => e.kind === 'boss' || isElite(e);
/** 宣判 (BACKLOG 336); 末日审判 once there is so much against all of them, or the state is nearly over, somebody near. */
function doomPick(h: Hero): SkillKey | null {
  if (openPick(h, 'sentence')) return 'sentence'; const a = awakeNow(), B = (q: string): number => bot('sentence', q) ?? 0;
  return sentenceSpec() && a && !a.released && inBar('sentence') && (allSins() >= B('sins') || foes().some((e) => big(e) && countSins(e) > 4) || a.left < B('left')) && foes().some((e) => Math.abs(e.x - h.x) <= B('near')) ? 'sentence' : null;
}
/** A 惩戒骑士 (BACKLOG 322): first what is not yet against those before him, then the blows that are the harder for it. */
function sinPick(h: Hero): SkillKey | null {
  if (!sinCore()) return null; const woke = doomPick(h); if (woke) return woke; const near = foes().filter((e) => Math.abs(e.y - h.y) < 30);
  if (ready(h, 'avatar') && near.some((e) => Math.abs(e.x - h.x) < (bot('avatar', 'reach') ?? 0)) && !foes().some((e) => e.kind === 'boss' && (e.state === 'wind' || e.state === 'act'))) return 'avatar'; // the box is full, and no boss about to strike (BACKLOG 323)
  if (nightOn() && (h.cds.guard ?? 0) <= 0 && (boxNow()?.v ?? 0) <= (bot('avatar', 'low') ?? 0) && near.some((e) => Math.abs(e.x - h.x) < (bot('avatar', 'open') ?? 0))) return 'guard'; // nearly empty: 开匣
  if (ready(h, 'sunder') && inFront(h, 0, bot('sunder', 'reach') ?? 0, 16).some((e) => !sinOn(e, 'break'))) return 'sunder';
  if (ready(h, 'chains') && inFront(h, 0, bot('chains', 'reach') ?? 0, 38).some((e) => !sinOn(e, 'bind'))) return 'chains';
  // (BACKLOG 331) 威压 and 焚罪 on two of them who lack it, or one who is big; 处刑 on whoever has most of it against him
  for (const [k, s] of [['dread', 'fear'], ['burnSin', 'burn']] as const) { if (!ready(h, k)) continue; const on = near.filter((e) => Math.abs(e.x - h.x) < (bot(k, 'reach') ?? 0) && !sinOn(e, s) && (k === 'dread' || countSins(e) > 0)); if (on.length > 1 || on.some(big)) return k; }
  if (ready(h, 'verdict') && inFront(h, 0, bot('verdict', 'reach') ?? 0, 18).some((e) => countSins(e) >= (bot('verdict', 'sins') ?? 0))) return 'verdict';
  return null;
}
/** Both 龙技 are spent, one of them in the shape she has now. */
const spent = (h: Hero): boolean => { const ks = ['dragonBreath', 'dragonRush'] as const; return ks.every((k) => (h.cds[k] ?? 0) > 0) && ks.some((k) => skillCd(k, W.D.skills[k].cd) - (h.cds[k] ?? 0) < sinceSwap()); };
/** With no boss about: what comes after `s`, both 龙技 spent (BACKLOG 332: his wings too, once he has them; her back, BACKLOG 333). */
const nextShape = (s: ShapeId, close: boolean): ShapeId => { const on: ShapeId = canShape('mount') ? 'mount' : 'free'; return s === 'drill' ? (canShape('wing') ? 'wing' : on) : s === 'wing' ? on : s === 'mount' ? 'free' : close ? 'drill' : s; };
/** 人龙一体 (BACKLOG 337); 真龙降临 after so many 换形, or with the state nearly over, somebody near. */
function bodyPick(h: Hero): SkillKey | null {
  if (!heroShape()) return null; if (openPick(h, 'oneBody')) return 'oneBody'; const a = awakeNow(), B = (q: string): number => bot('oneBody', q) ?? 0;
  return bodySpec() && a && !a.released && inBar('oneBody') && (bodySwaps() >= B('swaps') || a.left < B('left')) && foes().some((e) => Math.abs(e.x - h.x) <= B('near')) ? 'oneBody' : null;
}
/** In it: another shape as soon as a 龙技 has been used in this one, or none is ready, somebody near enough to feel her go; a boss's hand up, and she is the shield. */
function bodyShape(h: Hero, s: ShapeId, due: boolean): ShapeId {
  if (due) return 'ward'; const near = inFront(h, -60, 100, 24).length > 0; if (!near || (s !== 'ward' && !(bodyArts() >= (bot('oneBody', 'arts') ?? 1)) && ARTS.some((k) => ready(h, k)))) return s; // (the shield: put away as soon as nothing is coming)
  const ring = (['drill', 'wing', 'mount', 'free'] as const).filter(canShape), i = ring.indexOf(s as 'drill'); return ring[(i + 1) % ring.length];
}
/** When he can turn her into another: in 人龙一体 a 龙技 need only be out, but for one that goes on striking. */
const turnsAt = (h: Hero): number => (!h.move ? 0 : (bodySpec() && !(h.move as SkillSpec).suck ? outAt(h.mkey, h.move) : null) ?? h.move.cancel ?? 0);
/** A 龙骑士 (BACKLOG 324, 325): 火花 is his shield while a boss raises its hand near him, or with a few before him and her fire ready. Then a drill for whoever is right before him: what the shield has taken goes out with it. Else she flies
 *  and is a drill by turns, another each time both 龙技 are spent. Not oftener than `every` s, but for a boss's blow. */
function shapePick(h: Hero): SkillKey | null {
  const s = heroShape(); if (!s || !ready(h, 'shape') || (h.state === 'move' && h.mt < turnsAt(h)) /* (not before he can: kept waiting, the press would open the panel) */) return null; const due = foes().some((e) => e.kind === 'boss' && e.state === 'wind' && Math.abs(e.x - h.x) < (bot('shape', 'due') ?? 0)), crowd = inFront(h, 0, bot('shape', 'row') ?? 0, 18).length >= (bot('shape', 'crowd') ?? Infinity) && ready(h, 'dragonBreath');
  if (bodySpec()) { const to = bodyShape(h, s, due); if (to === s) return null; aimSwap(to); return 'shape'; }
  const close = inFront(h, 0, bot('shape', 'drill') ?? 0, 16).length > 0, want = due || crowd ? 'ward' : s === 'ward' || (close && giftNow()?.v) ? (close ? 'drill' : 'free') : spent(h) && !foes().some((e) => e.kind === 'boss') /* (kept ready for its blow) */ ? nextShape(s, close) : s;
  if (want === s || (!due && sinceSwap() < (bot('shape', 'every') ?? 0))) return null; aimSwap(want); return 'shape';
}
/** The walking bot sees a boss's hand go up: 火花 his shield before it comes down (BACKLOG 325). True: 换形 is pressed. */
export const wardFirst = (h: Hero): boolean => heroShape() !== null && heroShape() !== 'ward' && foes().some((e) => e.kind === 'boss' && e.state === 'wind') && shapePick(h) !== null && (press('shape'), true);
/** … and the 龙技 as she is now: whoever she can reach; as the shield, the row before it. */
function dragonPick(h: Hero): SkillKey | null {
  const s = heroShape(); if (!s) return null; const far = (k: SkillKey): number => bot(k, 'far') ?? 0;
  for (const k of ['dragonRush', 'dragonBreath'] as const) { if (!ready(h, k)) continue; if (s === 'free' || (s === 'drill' && k === 'dragonBreath') ? petFoe(h, { reach: far(k), deep: 40 }) : inFront(h, k === 'dragonRush' ? 30 : 0, k === 'dragonRush' || s === 'wing' || s === 'mount' ? far(k) : bot(k, 'reach') ?? 0, 16).length) { if (s === 'ward' && k === 'dragonBreath') aimHeld(Infinity); return k; } }
  return mightPick(h, s);
}
/** 龙威 (BACKLOG 334): 守护 with a few about him or something on its way to him, 龙盾格挡 with somebody against the shield, 绞杀 and 践踏 on a few or on one that is big, 振翼 along the row. */
function mightPick(h: Hero, s: ShapeId): SkillKey | null {
  const k = 'dragonMight'; if (!ready(h, k)) return null; const r = bot(k, s) ?? 0, on = inFront(h, s === 'ward' || s === 'wing' ? 0 : -r, r, s === 'wing' ? 40 : 20), few = on.length >= (bot(k, 'crowd') ?? Infinity);
  return few || on.some(big) || (s === 'free' && inComing(h)) ? k : null;
}
/** The shield in the floor (龙盾格挡): shoved once nobody stands in its fire; its time over, it goes by itself. True: it is there. */
export function plantBot(h: Hero): boolean { const p = plantNow(h); if (!p) return false; if (!p.rising && !inFront(h, -10, p.far + 10, 22).length) press('dragonMight'); return true; }
/** 黎明降临 (BACKLOG 335) once there have been so many beats or the state is nearly over, somebody near. */
function dawnPick(h: Hero): SkillKey | null { const a = awakeNow(), B = (q: string): number => bot('altar', q) ?? 0; return altarSpec() && a && !a.released && inBar('altar') && (altarBeats() >= B('beats') || a.left < B('left')) && foes().some((e) => Math.abs(e.x - h.x) <= B('near')) ? 'altar' : null; }
/** 行走圣坛; while it is on 审判之锤 needs no holding: a blow like any other. */
function altarPick(h: Hero): SkillKey | null {
  if (openPick(h, 'altar')) return 'altar'; if (!altarSpec()) return null;
  const K = W.D.skills.lightHammer.hammer!, due = dawnPick(h); if (due) return due;
  if (ready(h, 'pray')) return 'pray'; for (const k of ['aegis', 'sanctum'] as const) if (ready(h, k) && foes().some((e) => Math.abs(e.x - h.x) < (bot(k, 'reach') ?? 0) && Math.abs(e.y - h.y) < 30)) return k; return ready(h, 'lightHammer') && inFront(h, K.from, K.to, bot('lightHammer', 'deep') ?? 0).length ? 'lightHammer' : null;
}
/** 盾击 whenever somebody is before the shield; 破甲斩 on whoever's defenses are whole; 龙息 along the row; 重锤 on a few, or on one that is big; 横扫 on whoever is near. */
export function shieldPick(h: Hero): SkillKey | null {
  const due = altarPick(h) ?? sinPick(h) ?? bodyPick(h) ?? shapePick(h) ?? dragonPick(h); if (due || mounted()) return due; // (any other skill would take him off her back, BACKLOG 333)
  if (ready(h, 'bash')) { const on = inFront(h, 0, bot('bash', 'reach') ?? 0, 16); if (on.length && !(sinCore() && on.every((e) => countSins(e) < (giftNow()?.v ? 1 : bot('bash', 'sins') ?? 0)) && (giftNow()?.left || Infinity) > 2)) return 'bash'; } // (a 惩戒骑士 first has something against them, BACKLOG 329)
  if (ready(h, 'sunder') && inFront(h, 0, bot('sunder', 'reach') ?? 0, 16).some((e) => !has(e, 'break') || big(e))) return 'sunder';
  if (!heroShape() && ready(h, 'dragonBreath') && inFront(h, 12, bot('dragonBreath', 'reach') ?? 0, 18).length) return 'dragonBreath';
  if (ready(h, 'maul')) { const on = inFront(h, -40, bot('maul', 'reach') ?? 0, 14); if ((on.some(big) || on.length >= (bot('maul', 'crowd') ?? Infinity)) && (!sinCore() || on.some((e) => countSins(e) >= (bot('maul', 'sins') ?? 0)))) return 'maul'; }
  if (ready(h, 'lightRush') && inFront(h, 0, bot('lightRush', 'far') ?? 0, 16).length) return 'lightRush';
  if (ready(h, 'swath') && inFront(h, -30, bot('swath', 'reach') ?? 0, 18).length) return 'swath';
  return null;
}
/** 审判之锤, on the way in: at somebody in its reach, nobody nearer; held until it is a 重击. */
function hammerPick(h: Hero): SkillKey | null {
  const K = W.D.skills.lightHammer?.hammer; if (!K || !['idle', 'walk', 'run'].includes(h.state) || !ready(h, 'lightHammer')) return null;
  const near = bot('lightHammer', 'near') ?? 0, deep = bot('lightHammer', 'deep') ?? 0; if (inFront(h, -near, near, deep).length || !inFront(h, near, K.to, deep).length) return null;
  aimHeld(bot('lightHammer', 'hold') ?? 0); return 'lightHammer';
}
/** On the way in: 审讯锁链 on a few of them, 龙突 at somebody along the row, 审判之锤. */
export function farPick(h: Hero): SkillKey | null {
  if (!['idle', 'walk', 'run'].includes(h.state)) return null;
  const woke = dawnPick(h) ?? bodyPick(h); if (woke) return woke;
  if (ready(h, 'chains')) { const on = inFront(h, 0, bot('chains', 'reach') ?? 0, 38); if (on.length >= (bot('chains', 'crowd') ?? Infinity) && on.some((e) => Math.abs(e.x - h.x) > (bot('chains', 'near') ?? 0))) return 'chains'; }
  const own = (bodySpec() ? shapePick(h) : null) ?? dragonPick(h); if (own || mounted()) return own; if (ready(h, 'lightRush') && inFront(h, bot('lightRush', 'near') ?? 0, bot('lightRush', 'far') ?? 0, 16).length) return 'lightRush'; // (BACKLOG 330)
  if (!heroShape() && ready(h, 'dragonRush') && inFront(h, bot('dragonRush', 'near') ?? 0, bot('dragonRush', 'reach') ?? 0, 14).length) return 'dragonRush';
  return hammerPick(h);
}
/** 圣光护盾 (BACKLOG 330) is on and lasts a while yet: he can hold something down in the face of them. */
const sheltered = (): boolean => (wardNow()?.left ?? 0) > (bot('aegis', 'left') ?? 0);
/** … and the floor he is on strikes two of them, or a boss, at each beat: worth another. */
const glowing = (h: Hero): boolean => { const c = sheltered() ? groundsNow().find((q) => inEllipse(q, h.x, h.y)) : undefined, on = c ? foes().filter((e) => inEllipse(c, e.x, e.y)) : []; return on.length > 1 || on.some((e) => e.kind === 'boss'); };
/** 烛台 3 件 (BACKLOG 338), the light about him: what 复苏 gives over a full bar is a blow, for two of them or a boss. */
const spills = (h: Hero): boolean => { const r = sheltered() ? spillReach() : 0, on = r ? foes().filter((e) => Math.abs(e.x - h.x) < r && Math.abs(e.y - h.y) < r / 2) : []; return on.length > 1 || on.some((e) => e.kind === 'boss'); };
/** 复苏 with little life left and nobody near, no boss about to strike. */
export function revivePick(h: Hero): SkillKey | null {
  if (!shieldman() || !['idle', 'walk', 'run'].includes(h.state) || (h.hp >= h.maxHp * (bot('revive', 'below') ?? 0) && !spills(h)) || !ready(h, 'revive')) return null;
  const clear = bot('revive', 'clear') ?? 0; if (!sheltered() && foes().some((e) => Math.abs(e.x - h.x) < clear || (e.kind === 'boss' && e.state === 'wind'))) return null;
  aimHeld(Infinity); return 'revive';
}
/** A boss with nothing in its hands for a while: getting up, its blow just over, knocked out of it. */
const open = (e: Mon): boolean => ['recover', 'interrupted', 'bent', 'down', 'hurt'].includes(e.state);
/** Something thrown is coming down where he is, or flies along his row at him. */
const inComing = (h: Hero): boolean => W.projs.some((p) => !p.dead && (p.k === 'bomb' ? inEllipse(blastZone(p.tx, p.ty, p.A), h.x, h.y) : (p.k === 'orb' || p.k === 'shot') && Math.abs(p.y - h.y) < 20 && (h.x - p.x) * p.vx > 0));
/** 圣骑士 (BACKLOG 321): 祈祷 when nobody near has his hands free, and a stage is lacking or the oldest nearly gone; till they are all on and fresh. */
export function prayPick(h: Hero): SkillKey | null {
  const q = holyNow(); if (!q || altarSpec() /* (the next beat comes of itself: altarPick) */ || !['idle', 'walk', 'run'].includes(h.state) || !ready(h, 'pray')) return null; const on = foes(), clear = bot('pray', 'clear') ?? 0;
  if (!on.length) return null; const at = (k: SkillKey): boolean => on.some((e) => Math.abs(e.x - h.x) < (bot(k, 'reach') ?? 0) && Math.abs(e.y - h.y) < 30), safe = sheltered(), hand = on.some((e) => e.kind === 'boss' && (e.state === 'wind' || e.state === 'act'));
  if (!safe && !hand && ready(h, 'aegis') && at('aegis')) return 'aegis'; // (BACKLOG 330) first the light about him, then the floor under him, then on his knees
  if ((safe || on.some((e) => e.kind === 'boss' && open(e))) && ready(h, 'sanctum') && at('sanctum')) return 'sanctum';
  if (q.n >= q.max && q.left > (bot('pray', 'fresh') ?? 0) && !glowing(h)) return null;
  if (!safe && (on.some((e) => Math.abs(e.x - h.x) < clear && !(e.kind === 'boss' && open(e))) || hand || inComing(h))) return null;
  aimHeld(Infinity); return 'pray';
}
/** While one is held: a boss's blow on its way, or (复苏) somebody come near, and he lets go. */
export function heldBot(h: Hero): void {
  const q = heldNow(); if (!q) return; if (q.k === 'dragonBreath') { if (!inFront(h, 0, (bot('dragonBreath', 'reach') ?? 0) + 10, 20).length) dropHeld(); return; } /* (the shield is up: on till nobody is left in it) */ const wary = bot(q.k, 'wary') ?? 0, up = bot(q.k, 'up') ?? 0, s = q.k === 'pray' ? holyNow() : null; if (s && s.n >= s.max && s.left > 2 * (bot('pray', 'fresh') ?? 0) && !glowing(h)) { dropHeld(); return; } if (wardNow()) return; /* struck or not, he goes on (BACKLOG 330) */
  if ((s && inComing(h)) || foes().some((e) => (e.kind === 'boss' && e.state === 'wind' && Math.abs(e.x - h.x) < wary) || (up > 0 && !(s && e.kind === 'boss' && open(e)) && Math.abs(e.x - h.x) < up))) dropHeld();
}
