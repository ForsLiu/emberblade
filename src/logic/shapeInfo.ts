// What the boxes of words say of 换形 and of what 火花 is (BACKLOG 324, docs/STORY.md 选项的效果（换形，324）, 龙技的样子那一行（324）): a cell of the panel, the 龙技 as each shape has it, the lines 普攻 and 举盾 have on top. Every number is
// read from what the fight reads.
import { W } from './state';
import { fill, TXT } from './text';
import { fillWords } from './padKeys';
import { inBar, keyLabel } from './skillbar';
import { tickCount, tickDmg } from './afflict';
import { shaped } from './branch';
import { heroUp, faithTime, keyDmg, plainDmg } from './damage';
import { heroStats } from './heroStats';
import { heldTime } from './held';
import { heroSpeeds } from './pace';
import { classMoves } from './heroClass';
import { knows } from './absorb';
import { canShape, heroShape, petName, shapesKnown, shapeSpec } from './shapes';
import { bodyArts, bodySpec, leaveMult } from './oneBody';
import { SHAPES, type ShapeId, type SkillKey, type SkillSpec } from './data';
import { multiHits, type InfoLine, type InfoPart } from './skillInfo';

const num = (v: number, d = 2): string => String(Number(v.toFixed(d))), pct = (v: number): string => num(v * 100, 1);
const T = () => TXT.pick.shapes, core = () => W.D.branches.dragon.core!.shapes!;
const blow = (mult: number, key: string) => ({ 倍率: pct(mult), 数字: key === 'pet' ? keyDmg(mult, key) : plainDmg(mult, 'phys', heroUp(null, key)) });
const burns = () => ({ 数字: tickDmg(null, 'burn', 'atk1'), 次数: tickCount('burn') });

/** 龙技 `k` in shape `id`: its name there, the parts it strikes with, and the short lines under it. Null: no form for it. */
function formOf(k: SkillKey, id: ShapeId): { name: string; part: InfoPart; more: InfoPart | null; notes: string[] } | null {
  const raw = W.D.skills[k], f = raw?.forms?.[id]; if (!f) return null; const s = shaped(raw as unknown as SkillSpec, id), t = T(), name = t.names[k]?.[id] ?? '', P = s.pet, parts = TXT.tip.parts;
  const made = (part: string, mult: number, n = 1): InfoPart => ({ part, mult, n, dmg: Number(blow(mult, k).数字) });
  if (P?.kind === 'fire') return { name, part: made(parts.breath, P.blast.mult ?? 1, P.n), more: null, notes: [t.follows] };
  if (P?.kind === 'pounce') { const q = faithTime(P.pin, heroStats().fai); return { name, part: made(parts.pounceOn, P.hit.mult ?? 1), more: null, notes: [fill(t.pin, { 秒: [num(q), num(q * (W.D.status.bind.elite ?? 1))] })] }; }
  if (s.spout && s.held) return { name, part: made(parts.breath, s.spout.mult ?? 1, Math.round(s.held.full / s.spout.every)), more: null, notes: [fill(t.holdOn, { 秒: num(heldTime(s, k)) }), t.asShield] };
  if (s.swoop) { const b = s.swoop.blast.mult ?? 1; return { name, part: made(parts.swoop, s.swoop.body.mult ?? 1), more: made(parts.landing, b), notes: [fill(t.wing.lands, blow(b, k))] }; } // (BACKLOG 332)
  if (s.glide && s.multi) return { name, part: made(parts.hits, s.multi.mult ?? 1), more: null, notes: [t.through, t.wing.anew, fill(t.heavy, { 招名: name })] };
  if (s.burrow) return { name, part: made(parts.drill, s.burrow.blast.mult ?? 1), more: null, notes: t.dig }; // (BACKLOG 325)
  if (id === 'mount' && s.multi) return { name, part: made(parts.ride, s.multi.mult ?? 1), more: null, notes: [t.through, fill(t.heavy, { 招名: name })] }; // (BACKLOG 333)
  if (s.orbit) return { name, part: made(parts.breath, s.orbit.hit.mult ?? 1), more: null, notes: [fill(t.might.round, { 秒: num(s.orbit.time) }), t.might.ash] }; // 龙威 (BACKLOG 334)
  if (s.plant) { const q = s.hits?.[0].mult ?? 1; return { name, part: made(parts.breath, s.plant.hit.mult ?? 1, Math.floor(s.plant.full / s.plant.every + 1e-9)), more: made(parts.ram, q), notes: [fill(t.might.planted, { 秒: num(s.plant.full) }), perfectPlant(), fill(t.might.takes, { 百分比: pct(core().ward.guard.take) }), fill(t.might.shove, blow(q, k))] }; }
  if (s.suck && s.multi) { const end = s.hits?.at(-1)?.mult ?? 1; return { name, part: made(parts.wring, s.multi.mult ?? 1, multiHits(s.multi)), more: made(parts.finish, end), notes: [t.might.draws, fill(t.might.last, blow(end, k))] }; }
  if (s.gust) return { name, part: made(parts.wind, s.gust.hit.mult ?? 1, s.gust.at.length), more: null, notes: [t.might.blows] };
  if (k === 'dragonMight') return { name, part: made(parts.ride, s.hits?.[0].mult ?? 1), more: null, notes: [t.might.ups, fill(t.heavy, { 招名: name })] };
  if (s.multi) { const end = s.hits?.at(-1)?.mult ?? 1; return { name, part: made(parts.drill, s.multi.mult ?? 1, multiHits(s.multi)), more: made(parts.finish, end), notes: [t.through, fill(t.stopHit, blow(end, k))] }; }
  if (id === 'mount') return { name, part: made(parts.breath, s.hits?.[0].mult ?? 1), more: null, notes: [t.mount.rolls] }; // (BACKLOG 333)
  const wall = s.ram?.wall.mult; return { name, part: made(parts.ram, s.hits?.[0].mult ?? 1), more: wall ? made(parts.ramWall, wall) : null, notes: wall ? [fill(t.intoWall, blow(wall, k))] : [] };
}
const said = (p: InfoPart): string => fill(p.n > 1 ? T().many : T().one, { 倍率: pct(p.mult), 数字: p.dmg, 段数: p.n });

/** The lines of 龙技 `k` for a 龙骑士, the shape she is in first, and the numbers behind that one; null: nobody's but his. */
export function formLines(k: SkillKey): { lines: InfoLine[]; parts: InfoPart[] } | null {
  const now = heroShape(); if (!now || !W.D.skills[k]?.forms) return null; const ids = [now, ...shapesKnown().filter((id) => id !== now)], lines: InfoLine[] = [], parts: InfoPart[] = [];
  for (const id of ids) { const f = formOf(k, id); if (!f) continue; const dim = id === now ? {} : { col: 'dim' as const }; lines.push({ text: fill(T().form, { 样子: shapeSpec(id).name, 招名: f.name }) + said(f.part), ...dim }, ...[...f.notes, ...(W.D.skills[k].forms?.[id]?.aloft ? [TXT.tip.hoverAir] : [])].map((text) => ({ text: '　' + text, ...dim }))); if (id === now) parts.push(f.part, ...(f.more ? [f.more] : [])); }
  return { lines, parts };
}
/** One round of 普攻 in shape `id`: as 换剑's box has it. */
function chain(id: ShapeId): string {
  const m = id === 'drill' ? W.D.moves.knight.drill : id === 'wing' ? { ...classMoves(), ...W.D.moves.knight.wing } : id === 'mount' ? W.D.moves.knight.mount : classMoves(), ms = [m.atk1, m.atk2, m.atk3], hits = ms.flatMap((q) => q.hits ?? []); return fill(TXT.pick.atk, { 段数: hits.length, 倍率: pct(hits.reduce((a, h) => a + (h.mult ?? 1), 0)), 数字: hits.reduce((a, h) => a + keyDmg(h.mult ?? 1, 'atk1'), 0), 秒: num((ms[0].cancel + ms[1].cancel + ms[2].dur) / (1 + heroSpeeds('atk1').aspd)) });
}
/** What 盾砸 brings with it in shape `id`. */
const biteLine = (id: 'free' | 'ward'): string => fill(id === 'free' ? T().biteFree : T().biteWard, { 龙名: petName(), ...blow(core()[id].bite.mult, 'pet') });
const spoutLine = (): string => fill(T().spout, blow(core().ward.spout.mult ?? 1, 'pet'));
/** With a drill (BACKLOG 325). */
const longLast = (): string => fill(T().heavy, { 招名: T().longLast });
/** With wings (BACKLOG 332): the three cuts together; how long the shield holds him up. */
const cutsLine = (): string => { const M = W.D.moves.knight.wing, hits = [M.air, M.air2, M.air3].flatMap((q) => q.hits ?? []); return fill(T().wing.cuts, { 段数: hits.length, 倍率: pct(hits.reduce((a, h) => a + (h.mult ?? 1), 0)), 数字: hits.reduce((a, h) => a + keyDmg(h.mult ?? 1, 'air'), 0) }); };
const upThere = (tpl: string): string => fill(tpl, { 秒: num(core().wing.air.guard) });
/** 普攻's own line `all` as she is now: with a drill its first sentence is another. */
/** On her back (BACKLOG 333): the stamp a jump ends in. */
const stampLine = (): string => fill(T().mount.stamp, blow(W.D.moves.knight.mount.air.hits![0].mult ?? 1, 'air'));
export const atkWords = (all: string): string => (heroShape() === 'mount' ? T().mount.atk + fill(T().heavy, { 招名: T().mount.third }) : heroShape() === 'wing' ? T().wing.atk + all.split('。').slice(1).join('。') + fill(T().heavy, { 招名: T().wing.third }) : heroShape() === 'drill' ? T().atkDrill + all.split('。').slice(1).join('。') + longLast() : all + (atkMore() ?? ''));
/** … on top of 普攻's own words and of 举盾's, as she is now; null: nothing. */
const atkMore = (): string | null => { const s = heroShape(); return s === 'free' || s === 'ward' ? biteLine(s) : null; };
export const guardMore = (): string | null => (heroShape() === 'ward' ? spoutLine() : heroShape() === 'wing' ? upThere(T().wing.guard) : null);
/** … what 举盾's box begins with. */
export const guardFirst = (): string | null => (heroShape() === 'mount' ? T().mount.guard : null);
/** … 跳跃's: with wings all of it is another. */
export const jumpWords = (all: string): string => (heroShape() === 'wing' ? T().wing.jump : heroShape() === 'mount' ? stampLine() : all);
/** … 前滚翻's and 后跳's. */
export const rollWords = (all: string): string => (heroShape() === 'mount' ? T().mount.roll : all), backWords = (all: string): string => (heroShape() === 'mount' ? fill(T().mount.back, { 龙名: petName() }) + all : all);
const keysIn = (tpl: string): string => fillWords(tpl.replaceAll('{换形}', keyLabel('shape')));
/** What is said of the shape that skill `k` teaches. */
const words = (k: SkillKey): { form: string[]; try: string } => (W.D.skills[k].teaches === 'mount' ? T().mount : T().wing);
/** How a shape a star core has taught is had (the card, its own box): by 换形's key, if that is on the bar. */
export const tryShape = (k: SkillKey): string => (inBar('shape') ? keysIn(words(k).try) : T().wing.noBar);
/** … what its own box says. */
export const formWords = (k: SkillKey): string[] => words(k).form.map((l, i) => (i === 1 && !inBar('shape') ? T().wing.noBar : keysIn(l)));

const where = (id: ShapeId): string => { const s = shapeSpec(id), b = 'needs' in s ? T().boss[id] : undefined; return fill(T().learn, { 地下城: W.D.dungeons.find((d) => d.boss === b)?.name ?? '' }); };
/** 龙盾格挡's first moments (BACKLOG 334). */
const perfectPlant = (): string => { const v = W.D.skills.guard.inv!; return fill(T().might.perfect, { 秒: num(v[1] - v[0]) }); };
/** 龙威's line in a cell's box (BACKLOG 334); null while he has not learned it: then the box is as it was. */
const might = (id: ShapeId): { name: string; line: string; f: NonNullable<ReturnType<typeof formOf>> } | null => { const f = knows('dragonMight') ? formOf('dragonMight', id) : null; return f && { name: f.name, line: fill(T().might.line, { 招名: f.name }) + said(f.part) + '。', f }; };
/** Which of her fires burn. */
const burning = (...names: (string | undefined)[]): string => fill(T().burns, { 招名: names.filter(Boolean).join(T().and), ...burns() });
/** 翼形's (BACKLOG 332). */
function wingBox(): string[] {
  const t = T(), w = t.wing, a = formOf('dragonBreath', 'wing')!, b = formOf('dragonRush', 'wing')!; const q = might('wing'); return [chain('wing'), w.up, cutsLine(), w.stay, ...(q ? [t.might.three] : [w.again, upThere(w.hold)]), fill(t.breath, { 招名: a.name }) + said(a.part) + '。', ...a.notes, fill(t.rush, { 招名: b.name }) + said(b.part) + '。', ...(q ? [q.line, t.might.blows] : [t.through]), fill(t.heavy, { 招名: w.heavies }), burning(a.name, q?.name)];
}
/** 骑乘's (BACKLOG 333). */
function mountBox(): string[] {
  const t = T(), m = t.mount, a = formOf('dragonBreath', 'mount')!, b = formOf('dragonRush', 'mount')!; const q = might('mount'); return [chain('mount'), m.bite, m.firm, ...(q ? [] : [fill(m.fast, { 百分比: pct(core().mount.speed - 1) })]), stampLine(), m.cannot, m.off, fill(t.breath, { 招名: a.name }) + said(a.part) + '。', fill(t.rush, { 招名: b.name }) + said(b.part) + '。', t.through, ...(q ? [q.line] : []), fill(t.heavy, { 招名: q ? m.heavies + t.and + q.name : m.heavies }), burning(W.D.skills.dragonBreath.name)];
}
/** What she goes off with as she leaves shape `id` in 人龙一体 (BACKLOG 337), for whoever has learned it; as she is now, with what has been used in it. */
const leaves = (id: ShapeId): InfoLine | null => { const C = W.D.skills.oneBody.awaken!.oneBody!; return knows('oneBody') ? { text: fill(T().leave[id], blow(leaveMult(C.leave[id], id === heroShape() ? bodyArts() : 0), 'oneBody')), ...(bodySpec() ? {} : { col: 'dim' as const }) } : null; };
/** The line each box gives up for it: the 龙技's own say it too, or it is there to be seen. */
const given = (id: ShapeId): string => { const t = T(); return { free: t.follows, ward: fill(t.might.planted, { 秒: num(shaped(W.D.skills.dragonMight as unknown as SkillSpec, 'ward').plant!.full) }), drill: t.reach, wing: t.might.blows, mount: t.through }[id]; };
/** The box for cell `id` of the panel. */
export function shapeBox(id: ShapeId): { name: string; lines: InfoLine[]; off: boolean } {
  const q = plainBox(id), last = q.off ? null : leaves(id); if (!last) return q; return { ...q, lines: [...q.lines.filter((l) => !(knows('dragonMight') && l.text === given(id))), last] };
}
function plainBox(id: ShapeId): { name: string; lines: InfoLine[]; off: boolean } {
  const t = T(), s = shapeSpec(id), off = !canShape(id), name = id === heroShape() ? fill(t.now, { 名字: s.name }) : s.name; if (off) return { name, off, lines: [{ text: where(id) }] };
  if (id === 'wing') return { name, off, lines: wingBox().map((text) => ({ text })) };
  if (id === 'mount') return { name, off, lines: mountBox().map((text) => ({ text })) };
  const a = formOf('dragonBreath', id), b = formOf('dragonRush', id), L: string[] = [chain(id)], g = core().ward.guard; if (!a || !b) return { name, off, lines: [] };
  if (id === 'free') L.push(biteLine('free')); else if (id === 'ward') L.push(biteLine('ward'), fill(t.take, { 百分比: pct(g.take) }), fill(t.walks, { 百分比: pct(1 - g.move) }), spoutLine()); else if (id === 'drill') L.push(t.reach, t.stillGuard, longLast());
  const q = might(id), fewer = (notes: string[], ...out: string[]): string[] => (q ? notes.filter((l) => !out.includes(l)) : notes), hit = q?.f.more?.mult ?? 1; // (with 龙威 on it a box gives up what the 龙技's own say too: twelve lines, docs/STORY.md 龙威（334）)
  L.push(fill(t.breath, { 招名: a.name }) + said(a.part) + '。', ...(q && id === 'ward' ? [] : fewer(a.notes, t.dig[1])), fill(t.rush, { 招名: b.name }) + said(b.part) + '。', ...(q && id === 'ward' ? [] : fewer(b.notes, t.through)));
  const last = id === 'drill' ? [] /* (said already) */ : [fill(t.heavy, { 招名: b.name })], own = !q ? [] : [q.line, ...(id === 'free' ? q.f.notes : id === 'ward' ? [q.f.notes[0], q.f.notes[3]] : [fill(t.might.drawsLast, blow(hit, 'dragonMight'))])]; if (id === 'free') L.push(...last, ...own); else L.push(...own, ...last);
  L.push(id === 'ward' ? fill(t.burnWard, burns()) : burning(a.name, id === 'free' ? q?.name : undefined)); if (id === 'free') L.push(q ? t.might.goesOn : t.burnsOn); return { name, off, lines: L.map((text) => ({ text })) };
}
/** 换形 itself: what it does, and a line for each cell. */
export function shapeLines(): InfoLine[] {
  const t = T(), now = heroShape(); return [...t.how.map((text) => ({ text })), { text: fill(t.count, { 个数: shapesKnown().length }) }, ...SHAPES.map((id): InfoLine => { const s = shapeSpec(id), n = id === now ? fill(t.now, { 名字: s.name }) : s.name; return canShape(id) ? { text: fill(TXT.pick.head, { 名字: n, 特色: TXT.pick.short[id] ?? '' }) } : { text: fill(TXT.pick.head, { 名字: n, 特色: where(id) }), col: 'dim' }; })];
}
