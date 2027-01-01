// What each option of 换剑 and 换弹 does (BACKLOG 235, docs/STORY.md 选项的效果): the few words under its name on the panel
// (render/swapPanel.ts) and the lines of the info box (ui/skillTip.ts), the skill info of 换剑 and 换弹 and the panel alike.
// Every number comes from the data and the functions the fight reads (saint.weaponMove, blade.ts, damage.ts, afflict.ts),
// asked for the option's weapon instead of the one in hand. What worn gear, a 残光 or the 觉醒 on now adds to an option
// comes after it. Pure (no DOM).
import { W } from './state';
import { fill, TXT } from './text';
import { heroStats } from './heroStats';
import { faithPower, faithTime, heroPctCap, keyDmg as dmg } from './damage';
import { tickCount, tickDmg } from './afflict';
import { weaponMove, weaponSpec } from './saint';
import { chargeOf, cutOf, drawArt, slashWaves } from './blade';
import { fullTime } from './draw';
import { heroSpeeds } from './pace';
import { thousandOf } from './saintGear';
import { epicNow, setBonus } from './sets';
import { boonOn } from './boons';
import { fieldNow, swordHit } from './swordField';
import { chamberNow } from './chamber';
import { ammoSpec, kindsNow } from './ammo';
import { knows } from './absorb';
import { isShape, pickNow, type PickId } from './swap';
import { shapeBox } from './shapeInfo';
import { AMMO, WEAPONS, type AmmoCore, type AmmoId, type SwordCase, type WeaponId } from './data';
import type { InfoLine } from './skillInfo';

export interface OptionInfo { id: PickId; name: string; short: string; lines: InfoLine[] }
type Vars = Parameters<typeof fill>[1];

/** Up to `d` decimals, no trailing zeros; a share as a percentage. */
const num = (v: number, d = 2): string => String(Number(v.toFixed(d)));
const pct = (v: number): string => num(v * 100, 1);
const isWeapon = (id: PickId): id is WeaponId => (WEAPONS as readonly string[]).includes(id);
/** {倍率} and {数字} of one blow. */
const blow = (mult: number, key: string): Vars => ({ 倍率: pct(mult), 数字: dmg(mult, key) });
const boon = (id: string): Record<string, number> => W.D.well.boons[id] as unknown as Record<string, number>;
const epicTitle = (fx: string): string => W.D.equipment.find((q) => q.fx === fx)?.name ?? fx;

/** One round of the attack chain with weapon `id`: its hits, multipliers and damage summed, the seconds it takes at the hero's attack speed. */
export function chainOf(id: WeaponId): { n: number; mult: number; dmg: number; time: number } {
  const ms = (['atk1', 'atk2', 'atk3'] as const).map((k) => weaponMove(k, W.D.moves[k], id)), hits = ms.flatMap((m) => m.hits ?? []);
  return {
    n: hits.length, mult: hits.reduce((a, h) => a + (h.mult ?? 1), 0), dmg: hits.reduce((a, h) => a + dmg(h.mult ?? 1, 'atk1'), 0),
    time: (ms[0].cancel + ms[1].cancel + ms[2].dur) / (1 + heroSpeeds('atk1').aspd),
  };
}

/** 普攻, 拔刀术 and 剑气斩 with weapon `id`, then its own marks. `mine`: with what the hero wears. */
function weaponLines(id: WeaponId): string[] {
  const T = TXT.pick, w = weaponSpec(id)!, S = W.D.skills, out: string[] = [];
  const c = chainOf(id); out.push(fill(T.atk, { 段数: c.n, 倍率: pct(c.mult), 数字: c.dmg, 秒: num(c.time) }));
  const C = chargeOf('draw', id)!, th = drawArt('draw', id)?.beam ? thousandOf('draw') : null;
  const cuts = S.draw.charge!.mult.map((m) => cutOf('draw', S.draw.release!.cut!, m, id)).map((q) => (th ? { mult: q.mult * th.mult, n: th.split } : q)), n = cuts[0].n;
  out.push(fill(n < 2 ? T.draw : th ? T.drawBeams : T.drawCuts, { 段数: n, 倍率: cuts.map((q) => pct(q.mult)), 数字: cuts.map((q) => dmg(q.mult, 'draw')) }));
  const ws = slashWaves('slash', S.slash.wave!, false, false, id), m = ws[0].w.mult ?? 1;
  out.push(fill(ws.length > 1 ? T.slashMany : T.slash, { 段数: ws.length, ...blow(m, 'slash') }));
  const vars: Record<WeaponId, Vars[]> = {
    great: [{ 百分比: pct((w.draw?.depth ?? 1) - 1) }],
    tachi: [{ 秒: num(fullTime(C)), 百分比: pct((w.draw?.dist ?? 1) - 1) }, {}, { 数字: tickDmg(null, 'bleed', 'atk1'), 次数: tickCount('bleed') }],
    dual: [],
    light: [{ 秒: num(w.atk3?.hits?.[0].stun ?? 0) }, {}, {}, { 百分比: pct(w.pct ?? 0) }],
  };
  T.fx[id].forEach((l, i) => out.push(fill(l, vars[id][i] ?? {})));
  if (w.pct) out.push(fill(TXT.tip.pctCap, { 数字: Math.round(heroPctCap('slash')) }));
  return out;
}

/** What 致命一枪 aimed full makes of a kind (荒野's bullet too). */
const aimVars = (a: AmmoCore, key: string): Record<AmmoId, Vars> => ({
  fire: { 倍数: num(a.fire.aim.tick) }, glue: {}, burst: blow(a.burst.aim.mult, key), pierce: { 百分比: pct(a.pierce.aim.pct) }, bounce: { 个数: a.bounce.aim.n },
});
const ammoCore = (): AmmoCore => W.D.branches.pistol.core!.ammo!;

function ammoLines(id: AmmoId): string[] {
  const T = TXT.pick, a = ammoCore(), S = W.D.status, fai = heroStats().fai, wide = W.hero?.w ?? 16, bind = faithTime(S.bind.time, fai), out: string[] = [];
  const vars: Record<AmmoId, Vars[]> = {
    fire: [{ 数字: tickDmg(null, 'burn', 'atk1'), 次数: tickCount('burn') }],
    glue: [{ 百分比: pct(S.slow.amt * faithPower(fai)), 秒: num(faithTime(S.slow.life, fai), 1) }, { 秒: num(a.glue.every) }, { 层数: a.glue.full, 秒: [num(bind, 1), num(bind * (S.bind.elite ?? 1), 1)] }],
    burst: [blow(a.burst.blast.mult ?? 1, 'atk1'), { 个数: Math.round((2 * a.burst.blast.r) / wide) }],
    pierce: [{}, { 百分比: pct(a.pierce.pct) }, { 秒: num(a.pierce.every) }],
    bounce: [{}, { 百分比: pct(a.bounce.mult) }, { 个数: Math.round(a.bounce.reach / wide) }],
  };
  T.fx[id].forEach((l, i) => out.push(fill(l, vars[id][i] ?? {})));
  if (id === 'fire') out.push(fill(TXT.tip.breakAt, { 次数: S.burn.breakAt, 百分比: pct(Math.min(1, S.break.def * faithPower(fai))) }));
  if (id === 'pierce') out.push(fill(TXT.tip.pctCap, { 数字: Math.round(heroPctCap('atk1')) }));
  if (knows('deadeye')) out.push(fill(T.aim[id], aimVars(a, 'deadeye')[id]));
  return out;
}

/** What 白冠, 剑匣, 剑鸣 and 剑域 add as weapon `id` comes into hand (`now`: the one there). */
function weaponExtra(id: WeaponId, now: WeaponId | null): string[] {
  if (id === now) return [];
  const T = TXT.pick.gear, out: string[] = [], w = weaponSpec(id)!, cr = setBonus('whiteCrown') as { first?: number; keep?: number; dual?: { mult: number } }, f = fieldNow();
  if (cr.first) out.push(fill(T.crownFast, { 百分比: pct(cr.first) }));
  if (cr.keep && now) {
    const share = now === 'dual' ? cr.dual?.mult ?? 0 : weaponSpec(now)?.pct ?? 0;
    out.push(fill(T.crownKeep, { 兵器名: weaponSpec(now)?.name ?? '', 秒: num(cr.keep) }) + fill(T.crownKept[now], { 百分比: pct(share) }));
  }
  const swords = f ?? W.D.skills.swordField.awaken!.field!, sm = swordHit(swords, id).mult ?? 1;
  if (epicNow() === 'swordCase') { const e = W.D.epics.swordCase as SwordCase; out.push(fill(T.swordCase, { 个数: f ? e.awake : e.n, ...blow(sm, epicTitle('swordCase')) })); }
  if (boonOn('swordCall')) {
    const ws = slashWaves('slash', W.D.skills.slash.wave!, false, true, id), k = w.slash?.twin ? boon('swordCall').dual : boon('swordCall').mult;
    out.push(fill(T.swordCall, { 段数: ws.length, ...blow((ws[0].w.mult ?? 1) * k, W.D.well.boons.swordCall.name) }));
  }
  if (f) {
    out.push(fill(T.field, { 个数: f.swapVolley, ...blow(sm, 'swordField') }));
    if (id === 'great') out.push(TXT.tip.fieldGreat); if (id === 'tachi') out.push(TXT.tip.fieldTachi);
    if (id === 'light') out.push(fill(TXT.tip.fieldLight, { 百分比: pct(f.swords.light.pct ?? 0) }));
  }
  return out;
}

/** What 荒野, 赌徒, 满膛, 回头客 and 双弹舱 add to kind `id` (`now`: the one loaded). */
function ammoExtra(id: AmmoId, now: AmmoId | null): string[] {
  const T = TXT.pick.gear, out: string[] = [], a = ammoCore();
  if (id !== now) {
    const v = (setBonus('frontier') as { volley?: { mult: number } }).volley, wild = W.D.sets.frontier.name;
    if (v) out.push(fill(T.wild, blow(v.mult, wild)) + fill(T.wildFull[id], aimVars(a, wild)[id]));
    if ((setBonus('gambler') as { ace?: true }).ace) out.push(T.ace);
    if (boonOn('topUp')) out.push(fill(T.topUp, { 次数: boon('topUp').every, ...blow(boon('topUp').mult, W.D.well.boons.topUp.name) }));
  }
  if (epicNow() === 'comeBack') out.push(fill(T.home[id], { 百分比: pct((W.D.epics.comeBack as { mult: number }).mult) }));
  const C = chamberNow(), other = C && now ? (id === now ? kindsNow()[1] : now) : null;
  if (C && other) {
    const both = (p: AmmoId, q: AmmoId): boolean => (id === p && other === q) || (id === q && other === p), o = ammoSpec(other)!.name;
    // of a pair with 爆裂弹 or 跳弹, the kind that is carried along to whom the other brings in
    const carried = (by: AmmoId): string => (id === by ? o : ammoSpec(id)!.name);
    let more = '';
    if (both('fire', 'glue')) more = fill(T.chamberFire, blow(C.glue.blast.mult ?? 1, 'twinChamber'));
    else if (both('pierce', 'bounce')) more = fill(T.chamberBack, { 百分比: pct(a.bounce.mult) });
    else if (both('burst', 'bounce')) more = T.chamberHops;
    else if (id === 'burst' || other === 'burst') more = fill(T.chamberBurst, { 子弹名: carried('burst') });
    else if (id === 'bounce' || other === 'bounce') more = fill(T.chamberBounce, { 子弹名: carried('bounce') });
    out.push(fill(T.chamber, { 子弹名: o }) + more);
  }
  return out;
}

/** Option `id`: its name (what is in hand says so), the few words, its effect. `mine` false: as the 拜师 panel shows another branch's. */
export function optionInfo(id: PickId, mine = true): OptionInfo {
  if (isShape(id)) { const q = shapeBox(id); return { id, name: q.name, short: TXT.pick.short[id] ?? '', lines: q.lines }; } // 换形 (BACKLOG 324)
  const T = TXT.pick, now = mine ? pickNow() : null, w = isWeapon(id), name = (w ? weaponSpec(id) : ammoSpec(id))?.name ?? '';
  const lines = w ? [...weaponLines(id), ...(mine ? weaponExtra(id, now as WeaponId | null) : [])] : [...ammoLines(id), ...(mine ? ammoExtra(id, now as AmmoId | null) : [])];
  return { id, name: id === now ? fill(w ? T.inHand : T.loaded, { 名字: name }) : name, short: T.short[id] ?? '', lines: lines.map((text) => ({ text })) };
}

/** The info box while the panel is open: what is pointed at, else what is in hand. */
export function panelInfo(id: PickId): { name: string; lines: InfoLine[] } {
  const o = optionInfo(id); if (isShape(id) && shapeBox(id).off) return { name: o.name, lines: [{ text: o.short, col: 'say' }, ...o.lines] };
  return { name: o.name, lines: [{ text: o.short, col: 'say' }, ...o.lines, { text: TXT.tip.note, col: 'dim' }, { text: TXT.pick.hold, col: 'dim' }] };
}

/** Every option of skill `k` for its skill info, a block each ([] for a skill with no panel). */
export function optionBlocks(k: string, mine = true): InfoLine[][] {
  const ids: readonly PickId[] = k === 'swap' ? WEAPONS : k === 'ammo' ? AMMO : [];
  return ids.map((id) => { const o = optionInfo(id, mine); return [{ text: fill(TXT.pick.head, { 名字: o.name, 特色: o.short }), col: 'head' as const }, ...o.lines]; });
}