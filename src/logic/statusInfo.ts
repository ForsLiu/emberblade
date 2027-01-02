// What a status on the HUD is (BACKLOG 236, docs/STORY.md 状态的提示): the info box while the mouse is over the hero's heat, swords,
// 弹巢, machines, buffs, sets, 史诗, 残光… Its number now, what it does, how it comes and goes. Every number comes from the
// functions the fight reads. `TELL` has one entry per StatusId, so a new status without one does not compile; render/hud.ts marks where
// each is drawn, ui/skillTip.ts shows the box. Pure (no DOM).
import { save, W } from './state';
import { fill, TXT } from './text';
import { skillSpec, branchData } from './branch';
import { awakeNow } from './awake';
import { awakenLines } from './awakeInfo';
import { burialWaves } from './twinShade';
import { nextSnap } from './nest';
import { lastTraps } from './chase'; import { altarBeats } from './altar'; import { allSins, leastBox } from './sentence'; import { bodyArts, bodySpec, bodySwaps } from './oneBody';
import { rageSpd, rageTier, rageUp } from './blood';
import { circles, runeUp } from './rune';
import { chainStacks, heroWeapon, weaponSpec } from './saint';
import { keptNow } from './saintGear';
import { optionInfo } from './optionInfo';
import { magNow } from './gunner';
import { crystalNow } from './crystal';
import { beltNow, pouch, stuckIn } from './knives';
import { hiddenIn, smokeCrit } from './smoke';
import { imprintHud } from './shade';
import { decoyHud } from './decoy';
import { fireSide } from './hunterArts';
import { pullCoat, venomHud } from './venom';
import { huntCore, preyNow } from './hunt';
import { trapsNow } from './traps';
import { dyeNow } from './reaction';
import { orbsNow } from './orbs';
import { netNow } from './resonate';
import { pastsWait } from './past';
import { ledgerNow } from './ledger';
import { corridorNow } from './corridor';
import { stillNow } from './still';
import { driftNow, driftOn } from './drift';
import { bondOf, bonded, bondUp, heads, heldShare, nextOut } from './bond';
import { ammoName, kindsNow } from './ammo';
import { aceIn } from './pistolGear';
import { heatNow, heatUp, lockSecs } from './heat';
import { loadSecs } from './cannonGear';
import { legionAll, legionNow, machinesUp, runsLow } from './machines';
import { musterNow } from './muster';
import { frenzyBuff } from './frenzy';
import { drainBuff } from './drain';
import { possessAll, tombMax, tombNext, tombStacks } from './runeSets';
import { possessBuffs, type PossessBuff } from './possess';
import { gearCells, type GearCell } from './gearHud';
import { epicEffect, setEffect } from './gearInfo';
import { boonLines, boonsOn } from './boons';
import { boonMv } from './boonMoves';
import { eyedUp } from './eyed';
import { learned } from './absorb';
import { giftNow, giftUp } from './gift';
import { holyNow, holyTaken, holyUp } from './holy'; import { wardNow } from './aegis'; import { haloNow } from './sanctum'; import { boxNow, nearestSins } from './sins'; import { nightNow } from './night'; import { heroShape, petName, shapeSpec } from './shapes';
import { heroMoves } from './heroClass';
import type { CircleKind } from './rune';
import type { InfoLine } from './skillInfo';

/** Every status the HUD shows on the hero. `boon`: one per 残光 (`who` its id). */
export const STATUS_IDS = ['rage', 'circles', 'chain', 'weapon', 'mag', 'crystal', 'knives', 'imprint', 'decoy', 'venom', 'prey', 'campfire', 'smoke', 'dye', 'spirits', 'held', 'past', 'ledger', 'drift', 'ammo', 'heat', 'machines', 'awake', 'frenzy', 'drain', 'ice', 'fire', 'plague', 'tomb', 'armor', 'acc', 'epic', 'boon', 'eyed', 'gift', 'holy', 'reliquary', 'pet', 'ward', 'halo'] as const;
export type StatusId = (typeof STATUS_IDS)[number];
/** One status on the HUD. */
export interface StatusRef { id: StatusId; who?: string }
export interface StatusInfo { name: string; lines: InfoLine[]; blocks?: InfoLine[][] }

/** Up to `d` decimals, no trailing zeros; a share as a percentage; seconds left as the HUD counts them (whole, rounded up). */
const num = (v: number, d = 1): string => String(Number(v.toFixed(d)));
const pct = (v: number): string => num(v * 100);
const left = (v: number): number => Math.ceil(v);
/** Seconds left to a tenth, where the text beside it has tenths too (BACKLOG 271). */
const tenth = (v: number): string => num(Math.ceil(v * 10 - 1e-6) / 10);
/** Why a set or a 史诗 does not work. */
const offText = (c: GearCell): string => (c.why && 'branch' in c.why ? fill(TXT.status.set.off.branch, { 分支: c.why.branch }) : fill(TXT.status.set.off.lv, { 等级: c.why?.lv ?? 0 }));
/** The lines of a status: what it is now, then how it comes and goes in small print. */
const said = (name: string, now: (string | null)[], how: string[] = []): StatusInfo => ({ name, lines: [...now.filter((t): t is string => !!t).map((text) => ({ text })), ...how.map((text) => ({ text, col: 'dim' as const }))] });

const possessed = (kind: CircleKind) => (): StatusInfo | null => {
  const b: (PossessBuff & { left: number }) | undefined = possessBuffs().find((q) => q.kind === kind), T = TXT.status.possess; if (!b) return null;
  return said(T.name[kind], T[kind].map((l) => fill(l, { 秒: left(b.left), 百分比: pct(kind === 'ice' ? b.taken : b.aspd), 数字: num(b.mp) })), [T.how, possessAll() ? T.all : T.one]);
};
const cellOf = (kind: GearCell['kind']): GearCell | undefined => gearCells().find((c) => c.kind === kind);
const setTold = (kind: 'armor' | 'acc') => (): StatusInfo | null => {
  const c = cellOf(kind), T = TXT.status.set; if (!c) return null;
  const rows = c.tiers.map((t): InfoLine => ({ text: fill(TXT.gear.setRow, { 件数: t, 效果: setEffect(c.id, t) }), ...(c.lit.includes(t) ? {} : { col: 'dim' as const }) }));
  return { name: c.name, lines: [{ text: c.dim ? offText(c) : fill(T.now, { 件数: c.n, 总件数: c.total }) }, ...rows] };
};

/** What each status says now; null while it is not on. */
const TELL: Record<StatusId, (who?: string) => StatusInfo | null> = {
  rage: () => {
    const R = branchData()?.core?.rage, T = TXT.status.rage; if (!R) return null;
    return said(T.name, [rageTier() ? fill(T.now, { 百分比: [pct(rageUp()), pct(rageSpd())] }) : T.off, ...R.map((r) => fill(T.tier, { 百分比: [pct(r.below), pct(r.dmg - 1), pct(r.spd)] }))], T.how);
  },
  circles: () => {
    const T = TXT.status.circles, up = branchData()?.core?.inBuff; if (up === undefined || !circles.length) return null;
    return said(T.name, [fill(T.now, { 个数: circles.length, 秒: left(Math.min(...circles.map((c) => c.life))) }), fill(runeUp() ? T.in : T.out, { 百分比: pct(up) })], T.how);
  },
  chain: () => {
    const T = TXT.status.chain, C = branchData()?.core?.chain, n = chainStacks(); if (!C || !n) return null;
    return said(T.name, [fill(T.now, { 层数: n, 百分比: pct(C.step * n) }), ...T.each.map((l) => fill(l, { 百分比: pct(C.step) }))], [fill(T.life, { 秒: num(C.life) }), fill(T.gap, { 秒: num(C.gap) })]);
  },
  weapon: () => {
    const w = heroWeapon(), k = keptNow(); if (!w) return null;
    const o = optionInfo(w); return { name: o.name, lines: [{ text: o.short, col: 'say' }, ...o.lines, ...(k ? [{ text: fill(TXT.status.kept, { 兵器名: weaponSpec(k.w)?.name ?? '', 秒: left(k.left) }) }] : []), { text: TXT.tip.note, col: 'dim' }] };
  },
  mag: () => {
    const m = magNow(), T = TXT.status.mag; if (!m) return null;
    return said(T.name, [m.load === null ? fill(T.now, { 剩余: m.left, 总数: m.n }) : T.load, aceIn() && m.load === null ? T.ace : null], T.how);
  },
  knives: () => { const b = beltNow(), T = huntCore() ? TXT.status.quiver : TXT.status.knives; return b && said(T.name, [fill(T.now, { 个数: b.left }), b.stuck ? fill(T.out, { 个数: b.stuck }) : null], T.how.flatMap((l, i) => [fill(l, { 秒: num(pouch().back) }), ...(i === 0 && pullCoat() ? [fill(TXT.tip.pullCoat, { 层数: pullCoat()!.coat })] : [])])); }, // 飞刀 (BACKLOG 282)
  imprint: () => { const q = imprintHud(), T = TXT.status.imprint; return q && said(T.name, [q.mark ? fill(T.now, { 秒: left(q.mark.left) }) : T.none], [T.how]); }, // 影舞者 (BACKLOG 287)
  decoy: () => { const q = decoyHud(), T = TXT.status.decoy; return q && said(T.name, [fill(T.now, { 秒: left(q.left) })], [fill(TXT.tip.decoyHits, { 百分比: String(Math.round(W.D.skills.decoy.decoy!.k * 100)) })]); }, // 影分身 (BACKLOG 294)
  venom: () => { const q = venomHud(true), T = TXT.status.venom; return q && said(T.name, [q.sorts.length ? fill(T.now, { 层数: q.layers, 个数: q.sorts.length }) : q.taint ? null : T.none, q.taint ? fill(T.taint, { 秒: left(q.taint.left), 个数: q.taint.n }) : null, nextSnap() && !awakeNow() /* else the 觉醒's says it */ ? fill(TXT.status.awake.tide, { 倍数: num(nextSnap()!) }) : null], [T.how]); }, // 毒牙 (BACKLOG 288)
  prey: () => { const q = preyNow(), n = trapsNow().filter((t) => !t.bit).length, T = TXT.status.prey; return huntCore() && said(T.name, [q ? (stuckIn(q.m) ? fill(T.now, { 个数: stuckIn(q.m) }) : T.bare) : T.none, n ? fill(T.traps, { 个数: n }) : null]); }, // 猎人 (BACKLOG 289)
  campfire: () => { const f = fireSide(W.hero), T = TXT.status.campfire; return f && said(T.name, [fill(T.now, { 秒: left(f.K.time - f.t), 百分比: num(f.K.heal * 100) })]); }, // 营火 (BACKLOG 296)
  smoke: () => { const T = TXT.status.smoke; return hiddenIn() && said(T.name, [T.now, smokeCrit() ? T.crit : null]); },
  crystal: () => { const c = crystalNow(), T = TXT.status.crystal; return c && said(T.name, c.full ? [T.full, T.block] : [fill(T.now, { 个数: c.lit })], T.how); }, // 水晶 (BACKLOG 247)
  dye: () => { const d = dyeNow(), T = TXT.status.dye; return d && said(T.name, [d.mark ? fill(T.now, { 印名: TXT.tip.marks[d.mark] }) : T.none, orbsNow().length ? fill(T.orbs, { 个数: orbsNow().length, 秒: left(Math.min(...orbsNow().map((o) => o.left))) }) : null], [T.how]); }, // 元素师 (BACKLOG 252)
  spirits: () => { // 召唤师 (BACKLOG 253)
    const l = bonded(), T = TXT.status.spirits; if (!l.length) return null; const kinds = [...new Set(l.map((q) => q.src))], next = nextOut();
    return said(T.name, [netNow() ? T.free : fill(T.now, { 个数: heads(l), 百分比: pct(heldShare()) }), ...kinds.filter((k) => heads(bondOf(k)) > 1).map((k) => fill(T.row, { 精灵名: skillSpec(k as never)?.name ?? '', 个数: heads(bondOf(k)), 百分比: pct(bondUp(k)) }))], next ? [fill(T.next, { 精灵名: skillSpec(next.src as never)?.name ?? '' })] : []);
  },
  held: () => { const k = heldShare(), T = TXT.status.spirits; return k > 0 ? said(T.name, [fill(T.held, { 百分比: pct(k) })]) : null; }, // the share of the MP bar they hold (BACKLOG 272)
  past: () => { const l = pastsWait(), T = TXT.status.past; return l.length ? said(T.name, [fill(T.now, { 个数: l.length, 秒: left(l[0].left) })], [corridorNow() ? fill(T.more, { 个数: corridorNow()!.after.length }) : T.how]) : null; }, // 奇术师 (BACKLOG 254)
  ledger: () => { const b = ledgerNow(), T = TXT.status.ledger; return b && said(T.name, [fill(T.now, { 数字: b.sum, 秒: left(b.left) })], [stillNow() ? T.still : T.how]); },
  drift: () => { const D = driftOn(), T = TXT.status.drift; return D && said(T.name, [fill(T.now, { 秒: [left(driftNow()!.left), num(D.past)], 倍数: num(D.cd) })], [TXT.tip.driftFoes]); }, // BACKLOG 261
  ammo: () => {
    const l = kindsNow().map((a) => optionInfo(a)); if (!l.length) return null;
    const note: InfoLine = { text: TXT.tip.note, col: 'dim' }; if (l.length < 2) return { name: l[0].name, lines: [{ text: l[0].short, col: 'say' }, ...l[0].lines, note] };
    return { name: ammoName(), lines: [note], blocks: l.map((o) => [{ text: fill(TXT.pick.head, { 名字: o.name, 特色: o.short }), col: 'head' as const }, ...o.lines]) };
  },
  heat: () => {
    const h = heatNow(), C = branchData()?.core?.heat, T = TXT.status.heat, load = loadSecs(); if (!h || !C) return null;
    const now = h.lock > 0 ? T.lock.map((l) => fill(l, { 秒: tenth(h.lock) })) : [Math.round(h.v) ? fill(T.now, { 数字: [num(h.v, 0), h.max], 百分比: pct(heatUp()) }) : fill(T.none, { 数字: [0, h.max] }), ...(h.red > 0 ? T.red.map((l) => fill(l, { 秒: tenth(h.red) })) : [])];
    return said(T.name, [...now, ...(load ? T.load.map((l) => fill(l, { 秒: tenth(load) })) : [])], [fill(T.hot, { 秒: num(lockSecs()) }), fill(T.cool, { 秒: num(C.wait) }), T.vent]);
  },
  machines: () => {
    const n = legionNow(), C = branchData()?.core, T = TXT.status.machines; if (!legionAll() || C?.legion === undefined) return null;
    const low = machinesUp().filter((q) => !q.gear && runsLow(q)).length;
    return said(T.name, [fill(T.now, { 个数: n, 百分比: pct(C.legion * n) }), low ? fill(T.low, { 个数: low }) : null, musterNow() ? T.still : null], T.how.map((l) => fill(l, { 百分比: pct(C.legion!) })));
  },
  awake: () => {
    const a = awakeNow(), s = a && skillSpec(a.key), T = TXT.status.awake; if (!a || !s) return null;
    return said(s.name, [fill(T.now, { 秒: left(a.left) }), !s.unleash ? null : a.released ? T.done : fill(T.ready, { 解放名: s.unleash.name }), ...awakenLines(s), s.unleash?.burial && !a.released ? fill(T.burial, { 个数: burialWaves(s.unleash.burial) }) : null, nextSnap() && s.unleash?.tide ? fill(T.tide, { 倍数: num(nextSnap()!) }) : null, s.unleash?.last && !a.released ? (lastTraps() ? fill(T.last, { 个数: lastTraps() }) : T.lastNone) : null, s.unleash?.dawn && !a.released ? fill(T.dawn, { 个数: altarBeats(), 百分比: num(s.unleash.dawn.per * altarBeats() * 100, 0) }) : null, s.unleash?.doom && !a.released ? fill(T.doom, { 个数: allSins(), 百分比: num(s.unleash.doom.per * allSins() * 100, 0) }) : null, bodySpec() ? (bodyArts() ? fill(T.arts, { 个数: bodyArts(), 百分比: num(bodySpec()!.per * bodyArts() * 100, 0) }) : T.artsNone) : null, s.unleash?.wall && !a.released ? fill(T.wall, { 个数: bodySwaps(), 百分比: num((s.unleash.wall.per / (s.unleash.wall.hit.mult ?? 1)) * bodySwaps() * 100, 0) }) : null]);
  },
  frenzy: () => {
    const f = frenzyBuff(), T = TXT.status.frenzy; if (!f) return null;
    return said(T.name, [fill(T.now, { 秒: left(f.left), 百分比: pct(f.dmg) }), fill(T.spd, { 百分比: pct(f.aspd) }), f.n > 1 ? fill(T.stack, { 层数: f.n }) : null, fill(T.bad, { 百分比: [pct(f.drain / f.tick), pct(f.def)] })], T.how);
  },
  drain: () => {
    const b = drainBuff(), T = TXT.status.drain; return b && said(T.name, [fill(T.now, { 秒: left(b.left), 百分比: pct(b.str) })], T.how);
  },
  ice: possessed('ice'), fire: possessed('fire'), plague: possessed('plague'),
  tomb: () => {
    const n = tombStacks(), T = TXT.status.tomb; return n ? said(T.name, [fill(T.now, { 层数: n, 百分比: pct(tombNext() * n) })], [...T.how, ...(tombMax() ? [fill(T.max, { 层数: tombMax() })] : [])]) : null;
  },
  armor: setTold('armor'), acc: setTold('acc'),
  epic: () => {
    const c = cellOf('epic'), b = save.bag[save.worn.weapon], fx = b && W.D.equipment[b.id]?.fx; if (!c || !fx) return null;
    return { name: c.name, lines: [...(c.dim ? [{ text: offText(c) }] : []), { text: epicEffect(fx), ...(c.dim ? { col: 'dim' as const } : {}) }] };
  },
  eyed: () => { const up = eyedUp(), T = TXT.status.eyed; return up > 0 ? said(T.name, [fill(T.now, { 百分比: String(Math.round(up * 100)) })], [...T.how, ...(learned('guard') ? [giftNow() ? T.shield : T.guard] : [])]) : null; }, // 被看准 (BACKLOG 312)
  gift: () => { const q = nightNow()?.on ? null : giftNow(), T = TXT.status.gift; return q && said(T.name, [q.v > 0 ? fill(T.now, { 百分比: pct(giftUp(heroMoves().atk3)), 秒: left(q.left) }) : T.none], [T.how]); }, // 还礼 (BACKLOG 316)
  holy: () => { const q = holyNow(), T = TXT.status.holy; return q && said(T.name, q.n ? [fill(T.now, { 个数: q.n, 秒: left(q.left) }), fill(T.how, { 百分比: [pct(holyUp()), pct(holyTaken())] })] : [T.none]); }, // 圣能 (BACKLOG 321)
  ward: () => { const q = wardNow(); return q && said(skillSpec('aegis')!.name, [fill(TXT.status.ward.now, { 数字: Math.ceil(q.v), 秒: left(q.left) })]); }, // 圣光护盾 (BACKLOG 330)
  halo: () => { const q = haloNow(W.hero); return q && said(skillSpec(q.k)!.name, [fill(TXT.status.halo.now, { 秒: left(q.left) })]); }, // in a 圣域, on the light of a 光之冲锋
  reliquary: () => { const q = boxNow(), T = TXT.status.reliquary, n = W.hero ? nearestSins(W.hero) : 0; const f = nightNow(); return q && said(T.name, [f?.on ? fill(T.form, { 秒: left(f.left) }) : q.full ? T.full : fill(T.now, { 个数: [Math.floor(q.v), q.max] }), !f?.on && !q.full && q.v >= (leastBox() ?? Infinity) ? T.early : null, n ? fill(T.foe, { 个数: n }) : null]); }, // 罪匣 (BACKLOG 322)
  pet: () => { const s = heroShape(), T = TXT.status.pet, cd = W.hero?.cds.shape ?? 0; return s && said(petName(), [fill(T.now, { 样子: shapeSpec(s).name }), cd > 0 ? fill(T.ready, { 秒: left(cd) }) : null, T.how]); }, // 龙骑士 (BACKLOG 324)
  boon: (who) => {
    const s = who && boonsOn().includes(who) ? W.D.well.boons[who] : undefined, T = TXT.status.boon; if (!s) return null;
    return said(s.name, [...boonLines(who!), who === 'shatter' && boonMv.shatter > 0 ? fill(T.shatter, { 秒: left(boonMv.shatter) }) : null], [T.how]);
  },
};

/** The info of status `s` now, or null while it is not on (or its number has just run out). */
export const statusInfo = (s: StatusRef): StatusInfo | null => (W.hero ? TELL[s.id](s.who) : null);
/** Every status on now: the HUD must draw and mark each (tests). */
export const statusesOn = (): StatusRef[] => STATUS_IDS.flatMap((id): StatusRef[] => (id === 'boon' ? boonsOn().map((who) => ({ id, who })) : [{ id }])).filter((s) => statusInfo(s));
