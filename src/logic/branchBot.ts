// Auto-fight rules for branch skills (SPEC M3 10., BACKLOG 46–48): both bots ask `branchPick` each step and press what it
// returns; the numbers are each skill's `bot` in data/skills.json. A skill is only picked when it is learned, on the bar, ready and paid for.
import { inert, VW } from './consts';
import { game, save, W } from './state';
import { awakeKey, awakeNow } from './awake';
import { knownSkills, knows } from './absorb';
import { branchData, isBranchKey, isSkillKey, skillIds, skillSpec } from './branch';
import { inBar } from './skillbar';
import { circles, filledCircles } from './rune';
import { heroWeapon, lastSkill } from './saint';
import { aimSwap, sinceSwap } from './swap';
import { crownFast } from './saintGear';
import { aimDraw, chargeNow } from './draw';
import { drawArt } from './blade';
import { frenzyBuff } from './frenzy';
import { grabCount, grabReach } from './drain';
import { epicHeld, setBonus } from './sets';
import { castable, possessBuff } from './possess';
import { tombStacks } from './runeSets';
import { tierOf } from './afflict';
import { linksOf } from './bloodLink';
import { mpCost } from './blood';
import { knightNow } from './knight';
import { fieldNow } from './swordField';
import { boonOn } from './boons';
import type { SkillKey, WeaponId } from './data';
import { WEAPONS } from './data';
import { gunPick } from './gunBot';
import { magePick } from './mageBot';
import { knifePick } from './knifeBot';
import { perClass } from './heroClass';
import type { Hero, Mon } from './types';

const FREE = ['idle', 'walk', 'run', 'move'];

/** Skill `k` can be cast now: learned, on the bar (SPEC M3.6 1.), off cooldown, enough mana (an HP cost never stops a cast), 降灵 with a circle out. */
function ready(h: Hero, k: SkillKey): boolean {
  const sk = skillSpec(k); return !!sk && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && h.mp >= mpCost(k) && castable(k);
}
/** Living, fighting enemies from `lo` to `hi` px in front of the hero, within `depth` px of its row. */
function inFront(h: Hero, lo: number, hi: number, depth: number): Mon[] {
  return W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.y - h.y) <= depth && (e.x - h.x) * h.face >= lo && (e.x - h.x) * h.face <= hi);
}
/** 夺血 is ready and an enemy is in grab reach in front (the walking bot also grabs a boss to sit out a swing, BACKLOG 88). */
export function drainNear(h: Hero): boolean {
  // 饿狼 (BACKLOG 135, SPEC M5 11.): its box is deeper, and the bot waits for `bot.crowd` enemies in it, a boss counting
  // as `boss` (BACKLOG 145: a boss alone is enough)
  const r = bot('drain', 'reach'), g = grabReach('drain'), crowd = g.n > 1 ? W.D.epics.hungryWolf?.bot.crowd ?? 1 : 1;
  return r !== undefined && ready(h, 'drain') && grabCount('drain', inFront(h, 0, r, (skillSpec('drain')?.grab?.box[2] ?? 14) * g.depth)) >= crowd;
}
/**
 * 饿狼 in hand (BACKLOG 145, Q146): with its crowd in reach (drainNear) the bots grab at or under `bot.below` of max HP (1:
 * whatever the HP: the strength × caught is the point, not the heal), in 血星 too; undefined without it.
 */
const wolfBelow = (): number | undefined => (grabReach('drain').n > 1 ? W.D.epics.hungryWolf?.bot.below : undefined);
/** Whether the bots grab with 夺血 at HP share `f`: with 饿狼 at or under its `below`; in 血星 only deep in 残血; else under `drain.bot.below`. */
function drainLow(f: number): boolean {
  const wb = wolfBelow(), sb = starDrainBelow();
  return wb !== undefined ? f <= wb : sb !== undefined ? f < sb : f < (bot('drain', 'below') ?? -1);
}
/** Skill `k`'s bot number `f` (data/skills.json `bot`), or undefined. */
const bot = (k: SkillKey, f: string): number | undefined => skillSpec(k)?.bot?.[f];

/**
 * The branch skill the bot should cast now, or null (also null while the hero cannot act). The six basic skills a level
 * or a star core teaches go by their rules whatever the branch (SPEC M3.6 12.: before 转职 too); the rest by the branch's.
 */
export function branchPick(h: Hero): SkillKey | null {
  if (h.dead || !FREE.includes(h.state)) return null;
  return perClass(PICKS)(h);
}
/** Whose rules pick: the 枪手's are in logic/gunBot.ts (BACKLOG 204); the 魔法师's in logic/mageBot.ts (BACKLOG 247), the 刺客's in logic/knifeBot.ts (282). */
const PICKS: Record<string, (h: Hero) => SkillKey | null> = { swordsman: swordPick, gunner: gunPick, mage: magePick, assassin: knifePick, knight: shieldPick };
/** 骑士 (BACKLOG 316): 盾击 whenever somebody is before the shield. */
function shieldPick(h: Hero): SkillKey | null { return ready(h, 'bash') && inFront(h, 0, bot('bash', 'reach') ?? 0, 16).length ? 'bash' : null; }
function swordPick(h: Hero): SkillKey | null {
  const f = h.hp / h.maxHp;
  // 裂骨斩 while HP is high (for 血刃 it pushes the hero into 血怒; in 暴走 血刃 does not look at HP), when something stands in reach
  const above = bot('cleave', 'above'), reach = bot('cleave', 'reach'), wild = save.branch === 'blood' && !!frenzyBuff();
  if (above !== undefined && reach !== undefined && (f > above || wild) && ready(h, 'cleave') && inFront(h, -4, reach, 18).length) return 'cleave';
  // 夺血 (BACKLOG 88) when HP is low and an enemy is in grab reach, whatever the branch; in 血星 only deep in 残血
  // (its `bot.drainBelow`, SPEC M5 1b: the round is spend HP, fight in 血怒, and 血星坠's heal closes it)
  if (drainNear(h) && drainLow(f)) return 'drain';
  if (!save.branch) {
    // before 转职: a circle at the target (the circle skills take turns), 拔刀术 in dash reach, 剑气斩 farther (SPEC M3.6 12.)
    const ck = circlePick(h, null); if (ck) return ck;
    return drawPick(h, (k) => ready(h, k)) ?? slashPick(h, (k) => ready(h, k));
  }
  if (save.branch === 'blood') {
    const sk = starPick(h, f); if (sk) return sk; // 血星 (BACKLOG 114)
    // in 血星 every skill paid in HP drops a 血光 (SPEC M4 11.): 暴走 and 饮血突进 go out whenever something is there (BACKLOG 117)
    const star = !!awakeNow()?.key && awakeNow()!.key === awakeKey();
    // 暴走 (BACKLOG 90) while HP is high, in a boss room or with a crowd around (ahead or behind)
    const fa = bot('frenzy', 'above'), fr = bot('frenzy', 'range') ?? 0;
    const around = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= fr && Math.abs(e.y - h.y) <= (skillSpec('frenzy')?.pull?.depth ?? 0));
    // 血誓部 2 件 (BACKLOG 135, SPEC M5 11.): in 暴走, again as soon as it is ready with `bot.crowd` around (whatever the HP)
    const again = (setBonus('bloodOath').bot as { crowd: number } | undefined)?.crowd;
    if (again !== undefined && frenzyBuff() && ready(h, 'frenzy') && around.length >= again) return 'frenzy';
    if (fa !== undefined && f > fa && ready(h, 'frenzy')) {
      if (W.ents.some((e) => e.kind === 'boss' && !e.dead) || around.length >= ((star ? skillSpec(awakeKey()!)?.bot?.frenzyCrowd : undefined) ?? bot('frenzy', 'crowd') ?? Infinity)) return 'frenzy';
    }
    const lk = linkPick(h); if (lk) return lk; // 鲜血链接 (BACKLOG 94, 144)
    // 断头台 (BACKLOG 94, 修炼场 only): a target under half its HP `near`–`reach` px in front (65–105; it leaps about 60 px and strikes
    // 0–60 px ahead of where it lands: one closer is leapt over, playtest 94)
    const gn = bot('guillotine', 'near') ?? 0, gr = bot('guillotine', 'reach'), gb = bot('guillotine', 'below');
    if (gr !== undefined && gb !== undefined && ready(h, 'guillotine') && inFront(h, gn, gr, skillSpec('guillotine')?.slam?.depth ?? 0).some((e) => e.hp / e.maxHp < gb)) return 'guillotine';
    // 饮血突进 when low, or into a crowd in front
    const reach = bot('bloodRush', 'reach'), below = bot('bloodRush', 'below');
    if (reach !== undefined && ready(h, 'bloodRush')) {
      const n = inFront(h, 0, reach, 18).length;
      if (n && (star || (below !== undefined && f < below) || n >= (bot('bloodRush', 'crowd') ?? Infinity))) return 'bloodRush';
    }
  }
  if (save.branch === 'rune') {
    const lk = lordPick(h); if (lk) return lk; // 统领降临 (BACKLOG 115)
    // 镇魂斩 when enough circles hold enemies, or there are many circles anyway
    if (circles.length && ready(h, 'requiem') && (filledCircles() >= (bot('requiem', 'filled') ?? Infinity) || circles.length >= (bot('requiem', 'any') ?? Infinity))) return 'requiem';
    // 亡骑召唤 (BACKLOG 95, 修炼场 only): no knight out and an enemy within `sight` px (either side)
    const ks = bot('deathKnight', 'sight');
    if (ks !== undefined && !knightNow() && ready(h, 'deathKnight') && inFront(h, -ks, ks, ks).length) return 'deathKnight';
    const ck = circlePick(h, branchData()?.bot ?? null); if (ck) return ck;
    // 剑冢 3 件 (BACKLOG 136, SPEC M5 11.): with stacks waiting, the next skill is a sword skill with an enemy in reach
    const tb = setBonus('swordTomb').bot as { reach?: number; sword?: string[] } | undefined;
    if (tb?.sword && tombStacks() > 0) { const sk = tb.sword.find((k) => isSkillKey(k) && ready(h, k as SkillKey) && inFront(h, -4, tb.reach ?? 0, 24).length); if (sk) return sk as SkillKey; }
    // 降灵 (BACKLOG 91): with a circle out, when no 降灵 buff is on or it has under `refresh` s left; 守墓人 5 件 with
    // `bot.circles` circles out (it takes them all); 剑冢 3 件 (no buff) whenever no stacks are waiting
    const pb = possessBuff(), gk = (setBonus('gravekeeper').bot as { circles?: number } | undefined)?.circles ?? 1;
    if (ready(h, 'possess') && circles.length >= gk && (tb?.sword ? tombStacks() === 0 : !pb || pb.left < (bot('possess', 'refresh') ?? 0))) return 'possess';
  }
  // 雷鸣 in hand (BACKLOG 145, SPEC M5.5 1e): 血刃 and 灵阵师 too, after their own rules, charge 拔刀术 full at a target in its reach
  if (save.branch !== 'saint') return thunderDraw(h);
  if (save.branch === 'saint') {
    const fk = fieldPick(h); if (fk) return fk; // 剑域 (BACKLOG 116)
    const sw = swapPick(h); if (sw) return sw;
    const hold = fieldHold(h);
    // 连斩心得: not the same branch skill twice running while another skill is ready
    const ok = (k: SkillKey) => ready(h, k) && (!hold || mpCost(k) <= 0) && (k !== lastSkill() || !knownSkills().some((o) => o !== k && skillOk(h, o)));
    const near = inFront(h, 0, Infinity, 24).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0], d = near ? Math.abs(near.x - h.x) : Infinity;
    // 轮斩 (BACKLOG 96, 修炼场 only) whenever ready with an enemy in its first turn's reach; 流光连斩 into `crowd` or more within `reach` px
    const wr = bot('wheel', 'reach'), fr = bot('flurry', 'reach');
    if (wr !== undefined && ok('wheel') && inFront(h, 0, wr, skillSpec('wheel')?.turns?.[0].box[2] ?? 0).length) return 'wheel';
    if (fr !== undefined && ok('flurry') && inFront(h, 0, fr, skillSpec('flurry')?.multi?.box[2] ?? 0).length >= (bot('flurry', 'crowd') ?? Infinity)) return 'flurry';
    const W2 = skillSpec('rift')?.wave, far = bot('rift', 'far');
    // 裂空波 at a far target, or into a row of enemies in its line
    if (W2 && near && ok('rift') && ((far !== undefined && d > far && d <= W2.range) || inFront(h, 0, W2.range, W2.depth ?? 18).length >= (bot('rift', 'crowd') ?? Infinity))) return 'rift';
    // 拔刀术 at a target in dash reach, 剑气斩 at one farther along the line
    return drawPick(h, ok) ?? slashPick(h, ok);
  }
  return null;
}
/**
 * 鲜血链接 (BACKLOG 94; SPEC M5.5 1d., BACKLOG 144): in 暴走, with something in front within reach that is a boss or an
 * elite, or `bot.frenzy` enemies or more, or anything at all while a boss is in the room (`bot.boss`). With 狼牙 3 件 on, the walking bot also asks on the way in
 * (rangedPick; the line reaches 200 px): the set only shows while linked. Not without it: that moved the chapter 2 levels
 * (血刃 seed 19 ended 观星台 at Lv41.6 > 41).
 */
function linkPick(h: Hero): SkillKey | null {
  const lr = bot('bloodLink', 'range');
  if (lr === undefined || !frenzyBuff() || !ready(h, 'bloodLink')) return null;
  const fr = inFront(h, 0, lr, skillSpec('bloodLink')?.link?.depth ?? 0), lb = bot('bloodLink', 'boss');
  const go = fr.some((e) => tierOf(e) !== 'mob') || fr.length >= (bot('bloodLink', 'frenzy') ?? Infinity) || (fr.length > 0 && !!lb && W.ents.some((e) => e.kind === 'boss' && !e.dead));
  return go ? 'bloodLink' : null;
}
/** In 血星's state: the HP share under which the bot grabs with 夺血 (`bot.drainBelow` of the 觉醒技), else undefined. */
function starDrainBelow(): number | undefined {
  const a = awakeNow(); return a && a.key === awakeKey() ? skillSpec(a.key)?.bot?.drainBelow : undefined;
}
/**
 * 血星 (BACKLOG 114, SPEC M4 10. and 11.): opened with HP over `bot.above` when a boss is on screen or `bot.crowd` enemies
 * are within `bot.near` px; released once the store holds `bot.share` of 血星坠's shares or under `bot.left` s are left.
 */
function starPick(h: Hero, f: number): SkillKey | null {
  const k = awakeKey(), s = k ? skillSpec(k) : undefined, b = s?.bot; if (!k || !s?.awaken?.star || !b || !knows(k) || !inBar(k)) return null;
  const a = awakeNow();
  if (a?.key === k) return !a.released && (a.store >= h.maxHp * (s.unleash?.fall?.rings.share ?? Infinity) * (b.share ?? Infinity) || a.left < (b.left ?? 0)) ? k : null;
  if (a || !ready(h, k) || !(f > (b.above ?? Infinity))) return null;
  const boss = W.ents.some((e) => e.kind === 'boss' && !e.dead && e.x >= game.camX && e.x <= game.camX + VW);
  const crowd = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.hypot(e.x - h.x, e.y - h.y) <= (b.near ?? 0)).length >= (b.crowd ?? Infinity);
  return boss || crowd ? k : null;
}
/**
 * 统领降临 (BACKLOG 115, SPEC M4 10. and 12.): opened once a circle is out or in a boss room (as the shared rule: a boss on
 * screen or a crowd near); released with `bot.crowd` enemies on screen, or a boss on screen and under `bot.bossLeft` s left.
 */
function lordPick(h: Hero): SkillKey | null {
  const k = awakeKey(), s = k ? skillSpec(k) : undefined, b = s?.bot; if (!k || !s?.awaken?.lord || !b || !knows(k) || !inBar(k)) return null;
  const a = awakeNow(), seen = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && e.x >= game.camX && e.x <= game.camX + VW);
  const boss = seen.some((e) => e.kind === 'boss');
  if (a?.key === k) return !a.released && (seen.length >= (b.crowd ?? Infinity) || (boss && a.left < (b.bossLeft ?? 0))) ? k : null;
  if (a || !ready(h, k)) return null;
  return circles.length || W.ents.some((e) => e.kind === 'boss' && !e.dead) ? k : null;
}
/**
 * 剑域 (BACKLOG 116, SPEC M4 10. and 13.): opened when a boss is on screen or `bot.crowd` enemies are within `bot.near` px
 * (the shared rule); released once the state sent `bot.swords` swords or under `bot.left` s are left.
 */
function fieldPick(h: Hero): SkillKey | null {
  const k = awakeKey(), s = k ? skillSpec(k) : undefined, b = s?.bot; if (!k || !s?.awaken?.field || !b || !knows(k) || !inBar(k)) return null;
  const a = awakeNow();
  if (a?.key === k) return !a.released && (a.store >= (b.swords ?? Infinity) || a.left < (b.left ?? 0)) ? k : null;
  if (a || !ready(h, k)) return null;
  const boss = W.ents.some((e) => e.kind === 'boss' && !e.dead && e.x >= game.camX && e.x <= game.camX + VW);
  const crowd = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.hypot(e.x - h.x, e.y - h.y) <= (b.near ?? 0)).length >= (b.crowd ?? Infinity);
  return boss || crowd ? k : null;
}
/**
 * 换剑 (BACKLOG 92, SPEC M3.6 12.): at most every `bot.every` s; 巨剑 when a boss winds up within `bot.near` px, 双刀 with
 * `bot.crowd` or more enemies within `bot.far` px in front, 光剑 when the nearest in front is farther than `bot.far`, else 太刀.
 * The pick is handed to the panel (logic/swap.ts aimSwap); nothing when it is the weapon in hand.
 */
function swapPick(h: Hero): SkillKey | null {
  // 剑域 (BACKLOG 116): in its state every 换剑 sends swords, so the bot swaps more often (`bot.swapEvery` of the 觉醒技)
  // 白冠 2 件 (BACKLOG 137, SPEC M5 11.): 换剑 is free and its next move quick, so outside 剑域 too
  const fe = fieldNow() ? skillSpec(awakeNow()!.key)?.bot?.swapEvery : crownFast() ? Object.values(W.D.skills).find((s) => s.awaken?.field)?.bot?.swapEvery : undefined;
  const every = fe ?? bot('swap', 'every'), far = bot('swap', 'far'), near = bot('swap', 'near'), crowd = bot('swap', 'crowd');
  if (every === undefined || far === undefined || near === undefined || crowd === undefined || !ready(h, 'swap') || sinceSwap() < every) return null;
  const { m, d } = nearest(h, 24); if (!m) return null;
  const boss = W.ents.find((e) => e.kind === 'boss' && !e.dead && e.state === 'wind' && Math.abs(e.x - h.x) <= near && Math.abs(e.y - h.y) <= 24);
  let pick: WeaponId = boss ? 'great' : inFront(h, 0, far, 24).length >= crowd ? 'dual' : d > far ? 'light' : 'tachi';
  // in 剑域 (and with 白冠 2 件) the swap itself is the point (it sends swords, SPEC M4 13.): the weapon that fits is in hand, so the next one (BACKLOG 117)
  if (fe !== undefined && pick === heroWeapon()) pick = WEAPONS[(WEAPONS.indexOf(pick) + 1) % WEAPONS.length];
  if (pick === heroWeapon()) return null;
  aimSwap(pick); return 'swap';
}
/**
 * A circle at the target, the circle skills taking turns: when there is room for one more (`B.circles`, no limit without
 * a branch's numbers) or the oldest is running out (`B.refresh`).
 */
function circlePick(h: Hero, B: { circles?: number; refresh?: number } | null): SkillKey | null {
  const ks = skillIds().filter((k) => skillSpec(k)?.circle && ready(h, k));
  const reach = ks.length ? bot(ks[0], 'reach') : undefined;
  if (reach === undefined || !(circles.length < (B?.circles ?? Infinity) || circles[0].life < (B?.refresh ?? 0)) || !inFront(h, 0, reach, 24).length) return null;
  const last = ks.indexOf(circles[circles.length - 1]?.src ?? '');
  return ks.find((_, i) => i > last) ?? ks[0];
}
/** The nearest living, fighting enemy in front within `depth` px of the row, and how far it is. */
function nearest(h: Hero, depth: number): { m: Mon | undefined; d: number } {
  const m = inFront(h, 0, Infinity, depth).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
  return { m, d: m ? Math.abs(m.x - h.x) : Infinity };
}
/**
 * 拔刀术 (BACKLOG 87) at the nearest target in its row when it is from `bot.from` to `bot.to` px away, a boss only when `bot.boss` is not 0 (Q55:
 * past a boss the hero stands on the wrong side to interrupt it); the charge is aimed so the dash ends `bot.over` px past it.
 * With a weapon in hand (BACKLOG 93): 太刀 reaches `dist` × as far; 光剑 does not dash, so a boss is fine and anything up
 * to the full beam's range is a target (charged full). With 蓄锋 taken it is held `well.bot.edge` s past full, for its first light (BACKLOG 158; to the end the hero stood still too long and fell twice as often).
 */
function drawPick(h: Hero, ok: (k: SkillKey) => boolean): SkillKey | null {
  const { m, d } = nearest(h, 24), a = drawArt('draw'), beam = a?.beam, hold = boonOn('edgeHold') ? W.D.well.bot.edge : 0;
  if (beam) { if (!m || !ok('draw') || d > beam.range[1]) return null; aimDraw('draw', Infinity, hold); return 'draw'; }
  const lo = bot('draw', 'from'), hi = (bot('draw', 'to') ?? NaN) * (a?.dist ?? 1);
  if (!m || (m.kind === 'boss' && !bot('draw', 'boss')) || !ok('draw') || lo === undefined || !(hi >= 0) || d < lo || d > hi) return null;
  aimDraw('draw', drawWant(d), hold); return 'draw';
}
/** 雷鸣 in hand with `bot.full` (SPEC M5 11., M5.5 1e): every branch's bots charge 拔刀术 full, so the bolt falls. */
const thunderBot = (): boolean => epicHeld() === 'thunder' && !!W.D.epics.thunder?.bot?.full;
/** 血刃 and 灵阵师 (BACKLOG 145): 拔刀术 by its rule (drawPick) only with 雷鸣 in hand; it is not their own skill otherwise. */
const thunderDraw = (h: Hero): SkillKey | null => (thunderBot() ? drawPick(h, (k) => ready(h, k)) : null);
/** How far the bots aim 拔刀术's dash at a target `d` px off: `bot.over` past it; with 雷鸣 in hand (epics.json `thunder.bot.full`) charged full. */
export const drawWant = (d: number): number => (thunderBot() ? Infinity : d + (bot('draw', 'over') ?? 0));
/** 剑气斩 (BACKLOG 87) at the nearest target from `bot.from` to `bot.to` px away in its line (within the wave's depth). */
function slashPick(h: Hero, ok: (k: SkillKey) => boolean): SkillKey | null {
  const w = skillSpec('slash')?.wave, { m, d } = nearest(h, w?.depth ?? 10), lo = bot('slash', 'from'), hi = bot('slash', 'to');
  return m && ok('slash') && lo !== undefined && hi !== undefined && d >= lo && d <= hi ? 'slash' : null;
}
/** While 拔刀术 charges: the skill to press into the sheath when it is ready (both bots press it at once). */
export function storePick(h: Hero): SkillKey | null {
  const k = chargeNow()?.k, st = k ? skillSpec(k)?.charge?.store : undefined;
  return h.state === 'charge' && st && ready(h, st) ? st : null;
}
/**
 * A branch skill to cast from a distance, while the bots are still closing in (剑圣's 裂空波, 拔刀术 and 剑气斩 are ranged by rule;
 * the other branches' rules want the hero next to the target, so they only ask `branchPick` up close: 血刃's 鲜血链接 with
 * 狼牙 3 件 on, and 血刃's and 灵阵师's 拔刀术 with 雷鸣 in hand, BACKLOG 145).
 */
export function rangedPick(h: Hero): SkillKey | null {
  if (save.branch === 'saint') return branchPick(h);
  if (!save.branch) return drawPick(h, (k) => ready(h, k)) ?? slashPick(h, (k) => ready(h, k));
  if (!FREE.includes(h.state)) return null;
  return (save.branch === 'blood' && linksOf() > 1 ? linkPick(h) : null) ?? thunderDraw(h);
}
/** Any skill `k` can be cast now: learned, on the bar, off cooldown, enough mana. */
function skillOk(h: Hero, k: string): boolean {
  const sk = skillSpec(k); return !!sk && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && h.mp >= mpCost(k) && castable(k);
}

/** Skills the bots may also press at random: every learned 通用 one on the bar (the branch skills go by their rules). */
export function randomSkills(): string[] {
  const hold = !!W.hero && fieldHold(W.hero); // saving mana for 剑域: only the free ones
  return knownSkills().filter((k) => inBar(k) && !isBranchKey(k) && !skillSpec(k)?.lob && !skillSpec(k)?.fan && !skillSpec(k)?.guard && (!hold || mpCost(k) <= 0)); // 格挡 is the walking bot's own rule (logic/guardBot.ts)
}
/**
 * 剑圣 (M4 playtest; CI of #131: a whole 星阶 without 剑域): 剑域 is learned, on the bar and off cooldown, not on, but the
 * mana is short; the bot then spends no mana on anything else until it can open.
 */
export function fieldHold(h: Hero): boolean {
  if (save.branch !== 'saint') return false;
  const k = awakeKey(); return !!k && !!skillSpec(k)?.awaken?.field && !awakeNow() && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && h.mp < mpCost(k);
}
