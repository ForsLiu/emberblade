// Skill info (BACKLOG 77, docs/STORY.md M3.5 用的文案·技能信息): what the box shows for a skill, line by line. Every number
// comes from the skill data and the functions the fight uses: damage from damage.plainDmg (the formula with no defense
// and no crit), HP costs and heals from blood.ts, 霸体 and 无敌 windows from status.moveSpan. Text from data/text.json
// `tip`. ui/skillTip.ts places and draws it.
import { awakeTime } from './awake';
import { awakenLines } from './awakeInfo';
import { W, save } from './state';
import { STEP } from './consts';
import { fill, TXT } from './text';
import { fillWords } from './padKeys';
import { faithPower, faithTime, plainDmg, heroUp, heroPctCap, typeOf } from './damage';
import { tickCount, tickDmg, type DotKind } from './afflict';
import { heroStats } from './heroStats';
import { hpCost, hpCostOf, hpShare, healOf, lowHpOf, mpCost, starShare } from './blood';
import { linksOf, shareNow } from './bloodLink';
import { lightMult, sipCount } from './bloodStar';
import { moveSpan } from './status';
import { heroSpeeds, realTime } from './pace';
import { skillBonus, skillCd } from './sets';
import { optionBlocks } from './optionInfo';
import { finishOf, setParts } from './setMoves';
import { ballsOf, fanOf, pillarOf } from './setForms';
import { gearSkillLines } from './gearInfo'; import { backLine, coatsOver, fiveLine, knifeLines, preyLine, pullLines, setBlows } from './knifeInfo'; import { starsOf } from './hunterGear';
import { otherBranchSkill, schoolName, skillSpec, takesPassives } from './branch';
import { PEOPLE } from './story';
import { trialFree } from './train';
import { buffOf, sipHeal, whiffCd } from './drain';
import { frenzyOf, layerTime } from './frenzy';
import { possessOf } from './possess';
import { graveSize } from './runeSets';
import { backOf, holdMax } from './draw';
import { thousandOf } from './saintGear';
import { fanMove, magSize } from './gunner';
import { ammoName } from './ammo';
import { artWeapon, chargeOf, cutOf, drawArt, slashWaves, weaponPct } from './blade';
import { turnMarks, type Turn } from './wheel';
import { MARKS } from './reaction';
import { strikeMany } from './elementGear';
import { holdOf } from './summonGear'; import { haltAs, selfK } from './chronoGear';
import { killHealOf } from './guillotine';
import { armShare, bombsAt, isArm } from './exosuit';
import { colossusNow, punchMult } from './colossus';
import { rainRounds } from './chamber';
import { stormWaves } from './orbs'; import { burialWaves, twinSwap } from './twinShade'; import { lastMult } from './chase'; import { dawnMult } from './altar'; import { doomMult, restMult } from './sentence'; import { bodyArts, leaveMult, wallMult } from './oneBody';
import { netNow } from './resonate'; import { corridorNow } from './corridor';
import { leavesPast, pastSooner } from './past';
import { machinesOut } from './machines';
import { wardBlow, wardHp } from './aegis'; import { stagesFor } from './holy'; import { burns } from './cannonGear'; import { springK } from './clockGear'; import { blowLines, heldLines, judgeLines, sinArtLines, nightLines, openInfo, raisedLines, rayLines, sinLines } from './shieldInfo'; import { holyCore } from './holy'; import { stageEvery } from './held'; import { formLines, guardFirst, guardMore, formWords, shapeLines } from './shapeInfo'; import { heroShape, petName, shapesKnown } from './shapes';
import { heatNow, heatUp, heatUpAt, ventBlow } from './heat'; import type { BranchId, Hoard, MeleeHit, MoveSpec, SkillKey, SkillSpec, Sweep, Trail } from './data';

/** One line of the box: `col` 'mp' (blue), 'hp' (red), 'dim' (small print), 'say' (the description), 'head' (an option's name, BACKLOG 235). */
export interface InfoLine { text: string; col?: 'mp' | 'hp' | 'dim' | 'say' | 'head' }
/** One damage part: its name, multiplier, hits and the number per hit. */
export interface InfoPart { part: string; mult: number; n: number; dmg: number }
export interface SkillInfo {
  name: string;
  lines: InfoLine[];
  /** 换剑's and 换弹's options, a block each, side by side under the lines (BACKLOG 235, logic/optionInfo.ts). */
  blocks?: InfoLine[][];
  /** The numbers behind the lines (tests). */
  parts: InfoPart[]; mp: number; hp: number; cd: number; armor: [number, number] | null; inv: [number, number] | null;
}

type Hit = { mult?: number; t?: number };
type Timed = { mult?: number; t: number };
/** Skill data as the info reads it. */
type Spec = MoveSpec & {
  name: string; cls?: string; desc?: string; lv: number; mp?: number; cd?: number; hp?: number; lowHp?: number; heal?: number; from?: string;
  unleash?: { fall?: { pull: { mult: number; time: number; every: number }; blast: { mult: number }; rings: { mult: number } }; charge?: { mult: number; rows: number[] }; carpet?: NonNullable<SkillSpec['unleash']>['carpet']; colossus?: NonNullable<SkillSpec['unleash']>['colossus']; rain?: NonNullable<SkillSpec['unleash']>['rain']; storm?: NonNullable<SkillSpec['unleash']>['storm']; stag?: NonNullable<SkillSpec['unleash']>['stag']; burial?: NonNullable<SkillSpec['unleash']>['burial']; tide?: NonNullable<SkillSpec['unleash']>['tide']; last?: NonNullable<SkillSpec['unleash']>['last']; dawn?: NonNullable<SkillSpec['unleash']>['dawn']; doom?: NonNullable<SkillSpec['unleash']>['doom']; wall?: NonNullable<SkillSpec['unleash']>['wall'] };
  awaken?: { lord?: { burst: { mult: number }; riposte: { mult: number } }; suit?: { land: { blast: { mult?: number } }; guns: { mult: number }; fist: { mult: number }; shoulder: { blast: { mult?: number } } }; muster?: { small: { mult?: number }; arc: { hit: Hit }; land: { mult?: number } }; chamber?: NonNullable<SkillSpec['awaken']>['chamber']; cycle?: NonNullable<SkillSpec['awaken']>['cycle']; resonate?: NonNullable<SkillSpec['awaken']>['resonate']; corridor?: NonNullable<SkillSpec['awaken']>['corridor']; twin?: NonNullable<SkillSpec['awaken']>['twin']; altar?: NonNullable<SkillSpec['awaken']>['altar']; sentence?: NonNullable<SkillSpec['awaken']>['sentence']; oneBody?: NonNullable<SkillSpec['awaken']>['oneBody'] };
  circle?: { t: number; erupt: Hit; status: string }; detonate?: Timed; cut?: Timed; panel?: { first?: number; way?: true }; spout?: SkillSpec['spout']; pet?: SkillSpec['pet']; orbit?: SkillSpec['orbit']; plant?: SkillSpec['plant']; gust?: SkillSpec['gust']; grab?: { mult: number; ticks: number[] }; pull?: { mult: number }; summon?: { mult?: number; third: { mult: number } }; turns?: Turn[]; wave?: Timed & { pierce?: boolean; n?: number }; maul?: SkillSpec['maul']; ward?: SkillSpec['ward']; ground?: SkillSpec['ground']; trail?: SkillSpec['trail']; burst?: SkillSpec['burst']; sinFire?: SkillSpec['sinFire']; hammer?: SkillSpec['hammer'];
};

/** Up to `d` decimals, no trailing zeros (0.24, 2, 1.4). */
const num = (v: number, d = 2): string => String(Number(v.toFixed(d)));

/** Hits a `multi` deals to an enemy that stays in it the whole time: the same timer as logic/hero.ts runMove, one step at a time. */
export function multiHits(m: { from: number; to: number; every: number; once?: boolean }): number {
  if (m.once) return 1;
  let t = 0, timer = 0, n = 0;
  for (let i = 0; i < 100000; i++) {
    t += STEP; if (t > m.to + 1e-9) break;
    if (t >= m.from) { timer -= STEP; if (timer <= 0) { timer = m.every || 0.1; n++; } }
  }
  return n;
}

/** Small blows of 引力井 before it shuts (logic/arcane.ts updatePit): the first at once. */
export const pitTicks = (p: { time: number; every: number }): number => Math.ceil(p.time / p.every - 1e-6);
/** The data of skill `k` (BACKLOG 83: by id, whatever the branch). */
const specOf = (k: SkillKey): Spec | undefined => skillSpec(k) as unknown as Spec | undefined;

/** 人龙一体's goings-off, by shape (BACKLOG 337). */
const LEAVES = { free: 'leaveFree', ward: 'leaveWard', drill: 'leaveDrill', wing: 'leaveWing', mount: 'leaveMount' } as const;
/** The damage parts of `s` as [text key, multiplier, hits], in the order the move deals them. */
function partsOf(s: Spec, ring = false): [keyof typeof TXT.tip.parts, number, number][] {
  const out: [keyof typeof TXT.tip.parts, number, number][] = [];
  // the same multipliers in a row count as one part with several hits
  const add = (p: keyof typeof TXT.tip.parts, mult: number | undefined, n = 1): void => {
    if (!mult) return; const l = out[out.length - 1];
    if (l && l[0] === p && l[1] === mult) l[2] += n; else out.push([p, mult, n]);
  };
  // a hit after a multi-hit's last cut is its 收尾 (流光连斩, BACKLOG 96)
  const late = (h: { t: number }): boolean => !!s.multi && h.t > s.multi.to, knives = s.cls === 'assassin'; // (扫腿 is no cut)
  const mixed = !!s.hits?.some((h) => h.gun) && s.hits.some((h) => !h.gun); // 回旋踢射 (BACKLOG 204): the kick, then the shots
  for (const h of s.hits ?? []) if (!late(h)) { const c = h.close; add(c || h.gun ? 'bullet' : mixed ? 'kick' : h.stick ? 'fan' : (h as { status?: string }).status === 'blind' ? 'sand' : knives ? 'hit' : s.cls === 'knight' && s.hits!.length > 1 ? 'swing' : 'hits', h.mult); if (c) add('close', (h.mult ?? 1) * c.mult); } // 散弹 (BACKLOG 202): from afar, in its face
  if (!s.fan) for (const q of s.shots ?? []) { add(q.boom ? 'shell' : 'bullet', q.mult); add('blast', q.boom?.mult); } // 加农炮 (BACKLOG 205)
  if (s.machine) { if (s.machine.kind === 'windup') add('selfBlow', s.machine.blast.mult); else if (s.machine.kind === 'guard') add('ironGuard', s.machine.grab.hit.mult); else add(s.machine.kind, s.machine.mult); }
  if (s.hold) add('bullet', s.hold.shot.mult); // 加特林: each shot (BACKLOG 214)
  if (s.barrage) add('shell', s.barrage.mult, s.barrage.at.length);
  if (s.rally) add('turret', s.rally.turret.mult, s.rally.turret.n); // 齐射 (BACKLOG 208): what one 炮台 fires
  if (s.rally) { add('bee', s.rally.bee.mult); add('ironGuard', s.rally.guard.blast.mult); } // each of the others (BACKLOG 215)
  if (s.overload) add('blast', s.overload.blast.mult); // 超载: each machine
  if (s.star) add('star', s.star.mult); if (s.pit) { add('pit', s.pit.hit.mult, pitTicks(s.pit)); add('pitShut', s.pit.blast.mult); } if (s.slit) add('slit', s.slit.mult); // 引星, 引力井, 空间切割 (BACKLOG 249)
  if (s.ball) add('fireball', s.ball.blast.mult); if (s.darts) add('icicle', s.darts.mult, s.darts.n); if (s.strike) add('strike', s.strike.mult); if (s.wall) { add('wall', s.wall.hit.mult); add('shards', s.wall.burst.mult); } if (s.cloud) add('cloud', s.cloud.hit.mult); if (s.rain) add('fireRain', s.rain.hit.mult, s.rain.n); /* BACKLOG 259 */ if (s.portal) add('door', s.portal.back.hit.mult); if (s.turn) add('hits', s.turn.mult); /* BACKLOG 261 */ if (s.trade) add('taut', s.trade.mult);  if (s.chord) add('snap', s.chord.mult); if (s.spirit) { add(({ wolf: 'pounce', salamander: 'spit', bird: 'swoop', golem: 'smash' } as const)[s.spirit.kind], s.spirit.hit.mult); if (s.spirit.land) add('drop', s.spirit.land.mult); } // BACKLOG 250
  if (s.multi) add(s.moveY ? 'ray' : s.multi.gun ? 'bullet' : s.trail ? 'ram' : s.cls === 'knight' ? (s.rush ? 'drill' : 'breath') : s.multi.status === 'burn' ? 'flame' : knives ? 'jab' : 'hits', s.multi.mult, multiHits(s.multi));
  if (s.fan) { const f = fanMove(s, magSize() || W.D.moves.gunner.mag, ring).shots!; add('bullet', f[0].mult, f.length); } // 快枪: a full 弹巢
  if (s.lob) add('hits', s.lob.mult);
  if (s.smoke) add('smoke', s.smoke.blast.mult); if (s.trap?.mult) add('trap', s.trap.mult); if (s.trap?.blast) add('blast', s.trap.blast.mult); /* 296 */ if (s.rainOf) add('arrow', s.rainOf.hit.mult, s.rainOf.n); /* BACKLOG 285 */ if (s.imprint) add('land', s.imprint.jump.blast.mult); /* BACKLOG 287 */ if (s.kill) add('hit', s.kill.mult); /* BACKLOG 294 */ if (s.acid) add('hit', s.acid.mult); if (s.rend) add('hit', s.rend.mult, s.rend.n); /* 295 */ if (s.snap) add('kinds', s.snap.mult); /* BACKLOG 288 */ if (s.brand) add('arrow', s.brand.mult); /* 289 */ if (s.hook) add('hook', s.hook.mult); /* 锁链钩 (BACKLOG 284) */ if (s.blink) add('blast', s.blink.blast.mult); // 烟雾弹 (BACKLOG 282), 闪现 (BACKLOG 247)
  for (const h of s.hits ?? []) if (late(h)) add(knives ? 'lastJab' : 'finish', h.mult);
  // 轮斩 (BACKLOG 96): one part per weapon, 双刀's cuts counted as the fight deals them
  for (const u of s.turns ?? []) add(u.weapon, u.mult, u.t === undefined ? multiHits({ from: u.from!, to: u.to!, every: u.every! }) : 1);
  if (s.cut) add('hits', s.cut.mult);
  if (s.wave) add('hits', s.wave.mult, s.wave.n ?? 1); // 双刀's 剑气斩 sends two (BACKLOG 93)
  if (s.ward) add('blast', wardBlow(s.ward, stagesFor('aegis'))); if (s.ground) add('floorLight', s.ground.hit.mult); /* BACKLOG 330 */ if (s.sinFire) add('sinFire', s.sinFire.hit.mult); if (s.burst) add('blast', s.burst.blast.mult); if (s.maul) { add('shield', s.maul.blast.mult); add('split', s.maul.crack.mult); } if (s.slam) { add('slam', s.slam.mult); add('slamWave', s.slam.wave?.mult); }
  if (s.circle) add('erupt', s.circle.erupt.mult);
  if (s.detonate) add('detonate', s.detonate.mult);
  if (s.grab) add('drain', s.grab.mult, s.grab.ticks.length); // 夺血's mouthfuls (BACKLOG 88)
  if (s.pull) add('roar', s.pull.mult); // 暴走's roar (BACKLOG 90)
  if (s.summon) { add('knight', s.summon.mult); add('knight', s.summon.third.mult); } // 亡骑召唤's strikes and every third one (BACKLOG 95)
  // 血星坠 (BACKLOG 114): the mouthfuls while it drags, the burst, each ring (the 血光 has no fixed multiplier: its lines say how it goes)
  const fa = s.unleash?.fall; if (fa) { add('pull', fa.pull.mult, sipCount(fa)); add('blast', fa.blast.mult); add('ring', fa.rings.mult); }
  // 统领降临 (BACKLOG 115): the 魂爆, his strike back after a 完美格挡, 全军冲锋 one hit a row (the 亡灵版本 are × the skill's own: the lines say so)
  const lo = s.awaken?.lord; if (lo) { add('burst', lo.burst.mult); add('lord', lo.riposte.mult); }
  const su = s.awaken?.suit; if (su) { add('landing', su.land.blast.mult); add('suitGun', su.guns.mult, 2); add('fist', su.fist.mult); add('shoulder', su.shoulder.blast.mult); } // 天降重装 (BACKLOG 217): the box, a press of 普攻, the third up close
  const cp = s.unleash?.carpet; if (cp) { add('bomb', cp.blast.mult, bombsAt(cp, heatNow()?.v ?? 0) - 1); add('lastBomb', cp.last.mult); } // 地毯轰炸 (BACKLOG 218): as many as at the heat now
  const mu = s.awaken?.muster; if (mu) { add('small', mu.small.mult); add('arc', mu.arc.hit.mult); add('landing', mu.land.mult); } // 总动员 (BACKLOG 219)
  const co = s.unleash?.colossus; if (co) add('colossus', punchMult(co, colossusNow()?.n ?? machinesOut().filter((q) => q.M.kind !== 'windup').length)); // 总装巨像: of as many as are out now
  const db = s.awaken?.chamber; if (db) { add('extra', db.extra.mult, db.extra.n); add('bullet', db.ring.mult, db.ring.n); add('blast', db.glue.blast.mult); } // 双弹舱 (BACKLOG 220)
  const rn = s.unleash?.rain; if (rn) add('rain', rn.hit.mult, rainRounds(rn)); // 弹雨: as many rounds as it would be now
  if (s.awaken?.resonate) { add('netFlare', s.awaken.resonate.flare.mult); add('netPull', s.awaken.resonate.guard.hit.mult); } const sg = s.unleash?.stag; if (sg) { add('stag', sg.tread.mult!); add('antler', sg.horn.hit.mult!); } // 共鸣核心 (BACKLOG 263)
  if (s.awaken?.cycle) add('orb', s.awaken.cycle.hit.mult); const sm = s.unleash?.storm; if (sm) add('storm', sm.hit.mult, stormWaves(sm)); // 元素轮转, 元素天灾 (BACKLOG 262): as many waves as with the orbs about him now
  if (s.awaken?.twin) add('stabBack', s.awaken.twin.guard.mult); const bu = s.unleash?.burial; if (bu) add('burial', bu.hit.mult, burialWaves(bu)); const td = s.unleash?.tide; if (td) add('tide', td.hit.mult, td.waves); /* 毒巢 (BACKLOG 298) */ const la = s.unleash?.last; if (la) add('last', lastMult(la)); if (s.awaken?.altar) add('floorLight', s.awaken.altar.foot.hit.mult); const da = s.unleash?.dawn; if (da) add('dawn', dawnMult(da)); if (s.awaken?.sentence) add('swordWave', s.awaken.sentence.wave.mult ?? 1); const dj = s.unleash?.doom; if (dj) add('doomBlade', doomMult(dj)); const rs = s.awaken?.sentence?.rest, vb = W.D.skills.verdict.hits?.[0]; if (rs && vb) add('aftershock', restMult(vb, rs.k, 1)); const ob = s.awaken?.oneBody; if (ob) { const now = bodyArts() ? heroShape() : null, all = shapesKnown(); for (const id of now ? [now, ...all.filter((q) => q !== now)] : all) add(LEAVES[id], leaveMult(ob.leave[id], id === now ? bodyArts() : 0, ob.per)); add('breath', ob.flare.hit.mult); } const fw = s.unleash?.wall; if (fw) add('bigDragon', wallMult(fw)); /* 人龙一体 (BACKLOG 337) */ /* 宣判 (BACKLOG 336) */ /* 行走圣坛 (BACKLOG 335): with the beats there have been */ /* 围猎 (BACKLOG 299): with the traps on the floor now */ // 影缚, 影葬 (BACKLOG 297): as many waves as it would be now
  const cr = s.awaken?.corridor; if (cr) { add('bigBolt', (W.D.moves.mage.atk3.bolts?.find((q) => q.heavy)?.mult ?? 0) * cr.bolt); add('again', cr.burst.mult); } // 时空回廊 (BACKLOG 265)
  const ch = s.unleash?.charge; if (ch) add('charge', ch.mult); // each row strikes once; one enemy is on one row, or two (review 115)
  // a skill with only one striking part calls it 伤害
  if (out.length === 1 && out[0][0] === 'hits') out[0][0] = 'hit';
  return out;
}
const basic = (f: SkillSpec['from']): boolean => 'level' in f || ('core' in f && W.D.dungeons.find((d) => d.boss === f.core)?.chapter === 1); // one of the six of chapter one
/** Where skill `k` comes from: 开局, a level (BACKLOG 85), a boss's star core, or the master on picking the branch. */
export function fromLine(s: SkillSpec): string | null {
  const D = W.D, T = TXT.tip, f = s.from;
  if ('start' in f) return T.fromStart;
  if ('master' in f) return fill(T.fromMaster, { 师父名: PEOPLE[f.master]?.name ?? '' });
  if ('core' in f) { const d = D.dungeons.find((x) => x.boss === f.core); return d ? fill(T.fromCore, { 地下城: d.name }) : null; }
  if ('level' in f) return fill(T.fromLevel, { 等级: f.level });
  if ('lake' in f || 'awaken' in f) return T.fromLake; // 格挡 (BACKLOG 112), the 觉醒技 (BACKLOG 113): 幕间《觉醒》
  return null;
}

/**
 * The lines for the ailment a skill puts on (BACKLOG 86, docs/STORY.md M3.6 技能信息): damage over time from a hit's or a
 * circle's `status` (裂骨斩's bleed, 炎魂阵's burn and the break it builds to), 冰魂阵's slow layers and the freeze they
 * build to. Numbers from data/status.json and the same faith functions as logic/afflict.ts.
 */
function ailmentLines(s: Spec, key: SkillKey | null): string[] {
  const T = TXT.tip, S = W.D.status, out: string[] = [], fai = heroStats().fai, pow = faithPower(fai);
  // 轮斩's 太刀 turn: its crit bleeds (BACKLOG 96, logic/wheel.ts turnMarks)
  const sts = new Set([s.ball?.blast.status, s.darts?.status, s.wall?.chill, s.rain?.hit.status, s.spirit?.hit.status, s.acid?.status, s.spout?.status, s.pet?.kind === 'fire' ? s.pet.blast.status : undefined, s.rend && 'bleed', s.sinFire?.hit.status, s.fire && 'burn', s.awaken?.oneBody && 'burn', s.orbit?.hit.status, s.plant?.hit.status, s.gust?.hit.status, s.circle?.status, s.multi?.status, ...(s.hits ?? []).map((x) => (x as { status?: string }).status), ...(s.turns ?? []).map((u) => turnMarks(u.weapon).critStatus)].filter(Boolean) as string[]);
  for (const st of sts) {
    if (st === 'bleed' || st === 'burn' || st === 'poison') out.push(fill(T.dot, { 名称: T.dots[st], 数字: tickDmg(null, st as DotKind, key), 次数: tickCount(st as DotKind, s.sinFire?.hit.secs) }));
    // 瘟魂阵 (BACKLOG 95): the poison runs on after leaving the circle; the poisoned take more from the hero (logic/afflict.ts vulnOf)
    if (st === 'poison' && s.circle?.status === 'poison') {
      out.push(fill(T.poisonAfter, { 秒: num(faithTime(S.poison.time, fai)) }));
      out.push(fill(T.poisonVuln, { 百分比: num((S.poison.vuln ?? 0) * pow * 100, 1) }));
    }
    if (st === 'burn' && !s.acid /* (at once, BACKLOG 295) */) out.push(fill(T.breakAt, { 次数: S.burn.breakAt, 百分比: num(Math.min(1, S.break.def * pow) * 100, 1) }));
    if (st === 'slow') {
      if (s.circle) out.push(fill(T.slowTick, { 秒: num(W.D.circles.tick) }));
      out.push(fill(T.slowLayer, { 百分比: num(S.slow.amt * pow * 100, 1), 秒: num(faithTime(S.slow.life, fai)) }));
      out.push(fill(T.freezeAt, { 层数: S.slow.freezeAt }));
    }
  }
  return out;
}

/** A 霸体 or 无敌 line: the whole move, or from–to seconds (real seconds at the hero's speeds, `w` from spanNow); null when none. */
function spanLine(a: boolean | readonly [number, number] | null | undefined, w: [number, number] | null, tpl: string, all: string): string | null {
  if (!w) return null;
  return a === true ? all : fill(tpl, { 起: num(w[0]), 止: num(w[1]) });
}

/**
 * The info of skill `k` as branch `b` has it (default: the save's branch), for the hero as they are now; null when the
 * key has no skill there or there is no hero.
 */
export function skillInfo(k: SkillKey, b: BranchId | null = save.branch): SkillInfo | null {
  const h = W.hero, raw = specOf(k), data = skillSpec(k); if (!h || !raw || !data) return null;
  const T = TXT.tip, mine = b === save.branch, lid = mine && data.guard ? openInfo() : null; if (lid) return lid; // 开匣 (BACKLOG 323)
  // 剑气斩 as the weapon in hand sends it (BACKLOG 93: the same function the fight uses), for the hero's own branch
  const waves = mine && raw.wave ? slashWaves(k, raw.wave) : null;
  const s = (waves ? { ...raw, wave: { ...raw.wave, ...waves[0].w, n: waves.length } } : raw) as Spec;
  const type = typeOf(k), up = mine ? heroUp(null, k) : 0, low = lowHpOf(s, h), dur = s.dur;
  const lines: InfoLine[] = [];
  const push = (text: string | null, col?: InfoLine['col']): void => { if (text) lines.push(col ? { text, col } : { text }); };
  // school · category · type (docs/STORY.md M3.6 技能信息); a skill that hurts nobody (降灵, 换剑) has no type
  const head = { 派别: data.school === 'common' ? T.common : !save.branch && !b && basic(data.from) ? fill(T.basic, { 分支: schoolName(data.school) }) /* not of any branch yet (BACKLOG 306b) */ : schoolName(data.school), 类别: T.cats[data.cat], 类型: T[type] };
  push(fill(data.type ? T.head : T.headNoType, head));
  push(fill(TXT.level.need, { 等级: s.lv }));
  push(fromLine(data));
  push(s.desc ? fill(s.desc, { 龙名: petName(), 数字: s.ward ? wardHp(s.ward, h.maxHp, stagesFor('aegis')) : 0, 个数: s.barrage?.at.length ?? (s.strike && (mine ? strikeMany(s.strike.n) : s.strike.n)) ?? (s.machine?.kind === 'bee' ? s.machine.n : 0), 秒: num(s.ground?.time ?? s.wall?.time ?? s.cloud?.time ?? s.portal?.time ?? s.turn?.back ?? s.drift?.time ?? s.smoke?.time ?? s.trap?.time ?? s.fire?.time ?? s.chain?.time ?? s.decoy?.time ?? stageEvery(data, mine ? k : null)), 次数: s.rend?.n ?? (s.multi ? multiHits(s.multi) : s.hits?.length ?? 0) }) : null, 'say');
  // another branch's skill for a hero who has changed class: none of their passives (SPEC M3.6 6.)
  if (otherBranchSkill(k, b) && !(mine && leavesPast(k))) push(T.otherBranch);
  // the parts a set adds (BACKLOG 131: 巡夜者's rings, 灰烬's 收尾), from the data the fight reads (logic/setMoves.ts)
  // on a 枪手 (BACKLOG 211): 散弹 as 黄铜 5 件's balls, 快枪 with 灰烬 5 件's ring for its last shot
  const bf = mine ? fanOf(k) : null, hb = s.hits?.[0], balls = bf?.speed && hb ? ballsOf(bf, hb) : null;
  const made = mine && data.cls === 'mage' ? (skillBonus(k) as { hoard?: Hoard; sweep?: Sweep; trail?: Trail }) : null; // BACKLOG 256
  const drake = mine ? formLines(k) : null; /* as 火花 is now (BACKLOG 324) */ const own = (drake ? [] as ReturnType<typeof partsOf> : made?.hoard ? [] as ReturnType<typeof partsOf> : made?.sweep ? [['ray', made.sweep.mult, made.sweep.hits]] as ReturnType<typeof partsOf> : made?.trail ? [['fireball', made.trail.blast.mult ?? 1, made.trail.n]] as ReturnType<typeof partsOf> : balls ? [['bullet', balls[0].mult!, balls.length], ...(balls[0].close ? [['close', balls[0].mult! * balls[0].close.mult, balls.length]] : [])] as ReturnType<typeof partsOf> : partsOf(s, mine && !!finishOf(k))).filter(([p]) => !(mine && (p === 'hits' || p === 'hit') && pillarOf(k))); // 晨曦 5 件: the pillar takes the hit's place (BACKLOG 132)
  const parts: InfoPart[] = [...(mine && data.cls === 'assassin' ? setBlows(k, own) : own), ...(mine ? setParts(k).map(([p, m]): [keyof typeof T.parts, number, number] => [p, m, 1]) : [])].map(([p, mult, n]) => ({ part: T.parts[p], mult, n, dmg: plainDmg(mult * low, type, mine && (p === 'bomb' || p === 'lastBomb') ? up - heatUp() : up) })); // 地毯轰炸 burns the heat first: none of its bonus (BACKLOG 218)
  for (const p of parts) {
    const v = { 部分: p.part, 倍率: num(p.mult * 100, 1), 数字: p.dmg, 段数: p.n };
    push(fill(p.n > 1 ? T.many : T.one, v));
  } if (drake) { lines.push(...drake.lines); parts.push(...drake.parts); }
  // 拔刀术 (BACKLOG 87): the cut's damage from no charge to full, from the same data the release reads (logic/draw.ts)
  // with the weapon in hand (BACKLOG 93): 太刀's quicker charge, 巨剑's harder cut, 双刀's cuts (each one's share), as logic/draw.ts releases it
  const ch = mine ? chargeOf(k) : data.charge, rel = data.release;
  if (ch && rel?.beam) { const st = mine ? starsOf(k) : null, each = st?.mult ?? 1, part = st ? T.parts.eachArrow /* 追星 (BACKLOG 302) */ : rel.beam.arrow ? T.parts.arrow /* 蓄力射击 (BACKLOG 296) */ : T.parts.pillar; // 星光炮 (BACKLOG 214)
    const mm = ch.mult.map((m) => m * each), dm = mm.map((m) => plainDmg(m * low, type, up)); parts.push({ part, mult: mm[0], n: 1, dmg: dm[0] }, { part, mult: mm[1], n: 1, dmg: dm[1] });
    push(fill(T.ranged, { 部分: part, 倍率: mm.map((m) => num(m * 100, 1)), 数字: dm }));
  } else if (ch && rel?.shot) { // 致命一枪 (BACKLOG 216)
    const dm = ch.mult.map((m) => plainDmg(m * low, type, up)); ch.mult.forEach((m, i) => parts.push({ part: T.parts.bullet, mult: m, n: 1, dmg: dm[i] }));
    push(fill(T.ranged, { 部分: T.parts.bullet, 倍率: ch.mult.map((m) => num(m * 100, 1)), 数字: dm }));
  } else if (ch && rel) {
    // 千刃 (BACKLOG 137): 光剑's beam goes out as `split`, each × `mult` (saintGear.thousandSplit, as fireWave sends it)
    const th = mine && drawArt(k)?.beam ? thousandOf(k) : null;
    const cm = ch.mult.map((m) => (mine ? cutOf(k, rel.cut!, m) : { mult: m, n: 1 })).map((c) => (th ? { ...c, mult: c.mult * th.mult, n: th.split } : c)), [lo, hi] = cm.map((c) => plainDmg(c.mult * low, type, up));
    parts.push({ part: T.parts.hit, mult: cm[0].mult, n: cm[0].n, dmg: lo });
    push(fill(T.ranged, { 部分: T.parts.hit, 倍率: cm.map((c) => num(c.mult * 100, 1)), 数字: [lo, hi] }));
    // 剑术院 5 件 (BACKLOG 137): the cut back, at the same charge (logic/draw.ts backPress repeats the release's cut)
    if (mine && backOf(k)) { parts.push({ part: T.parts.back, mult: cm[0].mult, n: cm[0].n, dmg: lo }); push(fill(T.ranged, { 部分: T.parts.back, 倍率: cm.map((c) => num(c.mult * 100, 1)), 数字: [lo, hi] })); }
  }
  // 血星 (BACKLOG 114): the 血光 from the cheapest payment to the dearest one of the 通用 or this branch's skills makes in the
  // state (bloodStar.lightMult, the fight's function)
  const star = data.awaken?.star;
  if (star) {
    const shares = Object.values(W.D.skills).filter((o) => !o.awaken && (o.cls === undefined || o.cls === data.cls) && (o.school === 'common' || o.school === data.school)).map((o) => starShare(o, star)).filter((f) => f > 0);
    const lm = [Math.min(...shares), Math.max(...shares)].map((f) => lightMult(star, f)), ld = lm.map((m) => plainDmg(m, type, up));
    parts.push({ part: T.parts.bloodLight, mult: lm[0], n: 1, dmg: ld[0] }, { part: T.parts.bloodLight, mult: lm[1], n: 1, dmg: ld[1] });
    push(fill(T.ranged, { 部分: T.parts.bloodLight, 倍率: lm.map((m) => num(m * 100, 1)), 数字: ld }));
  }
  // 剑域 (BACKLOG 116): a flying sword and each sword of 万剑齐发, from the lightest weapon's to the heaviest's (swordField.swordHit's data)
  const fld = data.awaken?.field;
  if (fld) {
    const fm = Object.values(fld.swords).map((w) => w.mult), sm = [Math.min(...fm), Math.max(...fm)], sd = sm.map((m) => plainDmg(m, type, up));
    for (const part of [T.parts.sword, T.parts.volley]) {
      parts.push({ part, mult: sm[0], n: 1, dmg: sd[0] }, { part, mult: sm[1], n: 1, dmg: sd[1] });
      push(fill(T.ranged, { 部分: part, 倍率: sm.map((m) => num(m * 100, 1)), 数字: sd }));
    }
  }
  // 排热冲击 (BACKLOG 207): from cold to full, the bonus of that heat with it (heat.ts ventBlow and heatUpAt, as the blow lands)
  const R = s.ring;
  if (R) {
    const at = [0, 1].map((q) => ventBlow(R, q).mult), dm = at.map((m, i) => plainDmg(m, type, mine ? up - heatUp() + heatUpAt(i * (heatNow()?.max ?? 0)) : up));
    at.forEach((m, i) => parts.push({ part: T.parts.vent, mult: m, n: 1, dmg: dm[i] }));
    push(fill(T.ranged, { 部分: T.parts.vent, 倍率: at.map((m) => num(m * 100, 1)), 数字: dm }));
  }
  // 魔法师's sets (BACKLOG 256): 引星 from a tap to full, as logic/mageSets.ts lets it go
  if (made?.hoard && s.star) { const hm = made.hoard.mult.map((m) => (s.star!.mult ?? 1) * m), hd = hm.map((m) => plainDmg(m * low, type, up)); hm.forEach((m, i) => parts.push({ part: T.parts.star, mult: m, n: 1, dmg: hd[i] })); push(fill(T.ranged, { 部分: T.parts.star, 倍率: hm.map((m) => num(m * 100, 1)), 数字: hd })); }
  const hm = s.hammer; if (hm) { const dm = hm.mult.map((m) => plainDmg(m * low, type, up)); hm.mult.forEach((m, i) => parts.push({ part: T.parts.hammer, mult: m, n: 1, dmg: dm[i] })); push(fill(T.ranged, { 部分: T.parts.hammer, 倍率: hm.mult.map((m) => num(m * 100, 1)), 数字: dm })); if (mine && holyCore()) { const q = hm.side, part = { part: T.parts.sideHammer, mult: q.mult, n: 1, dmg: plainDmg(q.mult * low, type, up) }; parts.push(part); push(fill(T.one, { 部分: part.part, 倍率: num(q.mult * 100, 1), 数字: part.dmg })); } /* BACKLOG 321 */ } if (parts.length) push(T.note, 'dim'); // 审判之锤 (BACKLOG 318)
  // special effects
  const close = s.hits?.find((x) => x.close)?.close; if (s.shots?.some((x) => x.boom)) push(T.shellPush); else if ((s.lunge?.[2] ?? 0) < 0) push(T.slideBack); if (close) push(fill(T.closeHeavy, { 倍数: num(close.mult) })); // 散弹
  // 重炮手 (BACKLOG 207): only on their own 重火器
  if (s.hold) push(T.holdOn);
  if (ch?.heavyAt === 1) { push(T.drawFull); if (rel?.beam?.drive) push(T.drawDeep); if (ch.armed) push(T.drawArmed); push(T.chargeBreak); } /* 蓄力射击 (BACKLOG 296) */ else if (ch?.heavyAt) push(T.chargeHalf);
  if (ch?.hot) { push(T.chargeHot); push(T.chargeBreak); }
  if (data.heat && b === data.school) push(fill(s.multi ? T.heatDone : s.hold ? T.heatSec : s.barrage || ch ? T.heatEach : T.heatShot, { 数字: num(data.heat * (s.multi ? multiHits(s.multi) : 1) * (mine ? armShare(k) : 1)) }));
  if (s.hold) push(T.holdStop);
  if (s.barrage) push(T.mortarNear);
  if (R) { push(T.ventHot); push(T.ventZero); push(T.ventLocked); }
  if (s.lob) { push(T.lobWay); push(fill(T.lobFuse, { 秒: num(s.lob.fuse) })); push(fill(T.lobShot, { 倍数: num(s.lob.shot) })); } // 手雷
  if (s.machine?.kind === 'windup') push(T.windupRun); // 发条兵
  if (s.machine?.kind === 'turret') { push(fill(T.springTime, { 秒: num(s.machine.life * (mine ? springK() : 1)) })); push(T.turretWait); push(T.turretMany); } // 哨戒炮台
  if (s.machine?.kind === 'bee') push(T.beeFollow); // 旋翼蜂, 铁卫, 超载 (BACKLOG 215)
  if (s.machine?.kind === 'guard') { push(T.guardGrab); push(T.guardStops); }
  if (s.machine?.kind === 'bee' || s.machine?.kind === 'guard') push(fill(T.springTime, { 秒: num(s.machine.life * (mine ? springK() : 1)) }));
  if (s.overload) { push(fill(T.overloadBack, { 秒: num(s.overload.back) })); push(T.rallyNone); }
  if (s.rally) { push(T.rallyFirst); push(T.rallyNone); } // 齐射
  if (s.fan) { push(T.fanLeft); push(T.fanFull); } // 快枪
  if (s.hover) { push(fillWords(T.hoverDrift)); push(T.hoverAir); } // 滞空射击
  for (const l of knifeLines(s, k, b)) push(l); // 刺客 (BACKLOG 282, 284)
  if (s.blink) { push(T.blinkThrough); if (!made?.trail) push(T.blinkBurst); push(T.hoverAir); } // 闪现 (BACKLOG 247)
  if (s.star) push(T.starMost); if (s.moveY) push(fillWords(T.rayMove)); if (s.pit) { push(T.pitPull); push(T.pitShut); } if (s.slit) push(T.slitAll); // BACKLOG 249
  if (s.darts) push(T.icicleSlow); if (s.spirit) { const P = s.spirit; if (P.kind !== 'bird') push(T.spiritWait); if (P.kind === 'wolf') push(T.wolfSlow); if (P.blows) push(fill(T.birdBlows, { 次数: P.blows })); if (P.hit.pct) { push(fill(T.birdPct, { 百分比: num(P.hit.pct * 100, 1) })); push(fill(T.pctCap, { 数字: Math.round(heroPctCap(k)) })); } if (P.land) { push(T.golemNear); push(T.golemTrade); push(T.golemWhere); } } // BACKLOG 250
  if (s.wall) { push(T.wallHolds); push(T.wallBroken); push(T.wallChill); } if (s.cloud) { push(T.cloudCast); push(T.cloudBolt); } if (s.rain) push(T.rainFree); // BACKLOG 259
  if (s.strike || s.cloud) { const S = W.D.status.shock, fai = heroStats().fai; if (s.strike) push(T.strikeHeavy); push(fill(T.shock, { 秒: num(faithTime(S.time, fai)), 百分比: num(S.pct * faithPower(fai) * 100) })); push(fill(T.pctCap, { 数字: Math.round(heroPctCap(k)) })); } // 雷击 (BACKLOG 252)
  if (s.lowHp) { push(fill(T.lowHpMax, { 倍数: num(1 + s.lowHp) })); push(fill(T.lowHpNow, { 倍数: num(low) })); }
  if (s.heal) push(fill(T.heal, { 数字: Math.round(healOf(s, h)) }));
  for (const line of ailmentLines(coatsOver(s, k, b) ? { ...s, hits: [] } : mine && burns(k) ? { ...s, hits: [{ status: 'burn' } as never] } : s, mine ? k : null)) push(line); // (加特林's burn while its bullets burn, BACKLOG 221)
  if (s.spirit) push(b && W.D.branches[b]?.core?.bond && b === data.school ? (s.spirit.kind === 'golem' ? T.golemStays : T.spiritBound) : fill(T.spiritStay, { 秒: num(s.spirit.life) })); // 立约 (BACKLOG 253)
  if (s.halt) { const H = mine ? haltAs(s.halt) : s.halt; push(fill(T.haltBook, { 秒: num(H.book), 百分比: num((H.more - 1) * 100) })); push(T.haltAgain); push(T.haltHeavy); push(T.haltBoss); push(fill(T.haltWorn, { 秒: num(H.again.reset), 百分比: num(H.again.k * 100) })); } // 时停 (BACKLOG 254)
  if (s.portal) { push(T.portalWalk); push(T.portalShots); push(T.portalFoes); } if (s.turn) { push(fill(T.turnHp, { 秒: num(s.turn.back) })); push(T.turnSafe); push(T.turnPast); } // BACKLOG 261
  if (s.drift) { const F = s.drift.fade; push(T.driftFoes); push(fill(T.driftWorn, { 秒: num(F.after), 到: num(F.by), 百分比: num((1 - F.to) * 100) })); push(fill(T.driftFresh, { 秒: num(F.reset) })); push(fill(T.driftCd, { 倍数: num(s.drift.cd) })); push(fill(T.driftPast, { 秒: num(s.drift.past) })); }
  if (s.chord) { push(T.chordHeavy); push(fill(T.chordMore, { 百分比: num(s.chord.more * 100) })); push(T.chordSlack); push(fill(T.chordAgain, { 倍数: num(s.chord.again) })); if (!(mine && netNow())) push(fill(T.chordBack, { 秒: num(s.chord.off) })); /* 共鸣核心 (BACKLOG 263): at once */ push(T.tradeNone); } // BACKLOG 260
  if (s.trade) { push(T.tradeSafe); push(T.tradeTaut); push(T.tradeGolem); push(T.tradeNone); }
  const C = W.D.circles, inBuff = b ? W.D.branches[b]?.core?.inBuff : undefined;
  // 守墓人 3 件 (BACKLOG 136): its circles last longer
  if (s.circle) { push(fill(T.circle, { 秒: num((mine ? graveSize().life : undefined) ?? C.life) })); if (inBuff) push(fill(T.inBuff, { 百分比: num(inBuff * 100, 1) })); }
  if (s.detonate) push(T.detonate);
  if (data.teaches) for (const l of formWords(k)) push(l); /* 翼形 (BACKLOG 332) */ if (s.panel?.way) lines.push(...shapeLines()); else if (s.panel) { push(T.swapSlow); if (s.panel.first) { push(T.ammoFull); push(fill(T.ammoFirst, { 倍数: num(s.panel.first) })); } else push(T.swapChain); } // 换剑 (BACKLOG 92), 换弹 (BACKLOG 209)
  // 鲜血链接 and 断头台 (BACKLOG 94): from the same data and functions the fight reads (logic/bloodLink.ts, logic/guillotine.ts)
  if (data.link) { push(fill(T.linkShare, { 百分比: num((mine ? shareNow(data.link, linksOf()) : data.link.share) * 100, 1) })); push(fill(T.linkTime, { 秒: num(data.link.time, 1) })); }
  if (data.exec) push(fill(T.execMult, { 倍数: num(data.exec.mult) }));
  if (data.onKill) { push(fill(T.killHeal, { 数字: Math.round(killHealOf(data, h)) })); if (data.onKill.reset) push(T.killReset); }
  if (data.summon) { push(T.knightFocus); push(fill(T.knightTime, { 秒: num(data.summon.life, 1) })); } // 亡骑召唤 (BACKLOG 95)
  if (s.runs) push(fillWords(T.runTurn)); // 双枪连射 (BACKLOG 216)
  else if (s.move && s.multi?.gun && !s.hover) { push(T.danceWalk); push(T.danceEnd); } // 枪舞
  else if (s.move && s.multi && s.backSpeed === 0) push(T.jabsOn); // 乱刺 (BACKLOG 284)
  else if (s.move && s.multi && !s.hover && s.multi.status !== 'burn') push(fillWords(T.flurryWalk)); // 流光连斩 (BACKLOG 96)
  if (rel?.shot) { push(T.aimCrit); push(T.aimMore); push(T.aimBreak); } // 致命一枪
  if (s.turns) { push(T.wheelEach); push(T.wheelKeep); } // 轮斩 (BACKLOG 96)
  if (s.aspd) push(T.aspd); for (const l of pullLines(s, b)) push(l); /* 乱刺 (BACKLOG 284) */ push(preyLine(s, k, b)); /* 289 */ if (parts.length) { push(backLine(k, b)); push(fiveLine(k, b)); } // 背刺 (287), 五毒 (288)
  if (ch && (rel?.beam || rel?.shot)) push(fill(rel.beam?.arrow ? T.arrowFire : T.chargeFire, { 秒: num(holdMax(ch)) })); else if (ch) { push(fill(T.charge, { 秒: num(holdMax(ch)) })); push(T.drawMore); if (ch.store) push(T.drawStore); }
  if (s.wave?.pierce === false) push(T.slashFirst);
  if (Object.values(W.D.skills).some((o) => o.charge?.store === k)) push(T.slashStore);
  // 兵器精通 (BACKLOG 93): 剑圣's own 拔刀术 and 剑气斩 go by the weapon in hand; 光剑 gives every 剑光 百分比掉血
  const wn = mine ? artWeapon(k) : null; if (wn) push(fill(T.weaponNow, { 兵器名: wn }));
  // 轮斩's 光剑 turn carries it whatever is in hand (BACKLOG 96)
  const pct = (mine && (s.wave || drawArt(k)?.beam) ? weaponPct(k) : 0) || Math.max(0, ...(s.turns ?? []).map((u) => turnMarks(u.weapon).pct ?? 0));
  if (pct) { push(fill(T.pct, { 百分比: num(pct * 100, 1) })); push(fill(T.pctCap, { 数字: Math.round(heroPctCap(k)) })); }
  // 夺血 (BACKLOG 88): the heal per mouthful, the strength buff (信仰 as logic/drain.ts), bosses, the short cooldown on a whiff
  const g = data.grab;
  if (g) {
    const bf = buffOf(data);
    push(fill(T.drainHeal, { 数字: Math.round(sipHeal(h, g)) }));
    if (bf.time) push(fill(T.drainStr, { 百分比: num(bf.str * 100, 1), 秒: num(bf.time, 1) }));
    push(T.drainBoss); push(fill(T.drainWhiff, { 秒: num(mine ? whiffCd(k, g) : g.whiff.cd, 1) }));
  }
  // 暴走 (BACKLOG 90): the buff at the hero's 信仰 now, from the same function the fight uses (logic/frenzy.ts)
  const fz = frenzyOf(data);
  if (fz) {
    push(fill(T.frenzyDmg, { 秒: num(mine ? layerTime(fz.time) : fz.time, 1), 百分比: num(fz.dmg * 100, 1) }));
    push(fill(T.frenzySpd, { 百分比: num(fz.aspd * 100, 1) }));
    push(fill(T.frenzyDrain, { 百分比: [num((fz.drain / fz.tick) * 100, 1), num(fz.def * 100, 1)] }));
    push(T.frenzyFloor);
  }
  // 降灵 (BACKLOG 91): the buff for each circle kind at the hero's 信仰 now, from the same function the fight uses (logic/possess.ts)
  const ice = possessOf(data, 'ice'), fire = possessOf(data, 'fire'), plague = possessOf(data, 'plague');
  if (ice && fire && plague) {
    push(fill(T.possessTime, { 秒: num(ice.time, 1) }));
    push(fill(T.possessIce, { 百分比: num(ice.taken * 100, 1) }));
    push(fill(T.possessFire, { 百分比: num(fire.aspd * 100, 1) }));
    push(fill(T.possessPlague, { 数字: num(plague.mp, 1) }));
    push(T.possessNeed);
  }
  // 觉醒技 (BACKLOG 113, docs/STORY.md 觉醒技): the common lines; the state's time as awake.ts opens it (信仰 lengthens it)
  if (data.awaken) push(fill(T.awakeTime, { 秒: num(mine ? awakeTime(data) : data.awaken.time, 1) }));
  if (data.awaken && data.unleash) {
    push(fill(T.awakeUnleash, { 解放名: data.unleash.name })); push(T.awakeKeep); push(T.awakeOnce);
  }
  for (const l of awakenLines(data, mine)) push(l); // 觉醒技 (its own lines: the status info shows them too, BACKLOG 236)
  // 元素师 (BACKLOG 252): only on their own 元素 skills
  const mk = data.mark; if (mk && b === data.school) push(fill(T.react, { 印名: [T.marks[mk], ...MARKS.filter((x) => x !== mk).map((x) => T.marks[x])] }));
  const three = mine && leavesPast(k) ? corridorNow() : null; if (three) push(fill(T.corSkill, { 个数: three.after.length, 秒: num(three.after[0] * pastSooner()), 百分比: num(selfK(three.mult, true) * 100) })); // 时空回廊 (BACKLOG 265)
  const pc = data.past && b ? W.D.branches[b]?.core?.past : undefined; if (pc && !three) push(fill(T.past, { 秒: num(pc.after), 百分比: num((mine ? selfK(pc.mult, false) : pc.mult) * 100) })); // 旧我 (BACKLOG 254)
  // 神器 and 史诗 (BACKLOG 128, docs/STORY.md 技能信息（M5 新增）): the set or 史诗 that changes it, last of its effects
  if (mine) for (const l of gearSkillLines(k)) push(l);
  if (mine && data.cat === 'gun' && takesPassives(k) && ammoName()) push(fill(T.ammoNow, { 子弹名: ammoName() })); // 双枪客 (BACKLOG 209)
  const bl = (s.maul ? [s.maul.blast] : s.burst ? [s.burst.blast] : s.sinFire ? [s.sinFire.hit] : s.hits) as MeleeHit[] | undefined; for (const l of [...heldLines(data, mine ? k : null), ...judgeLines(data), ...sinArtLines(data, mine), ...nightLines(data), ...(s.burst ? [] : blowLines(mine && pillarOf(k) ? bl?.map((q) => ({ ...q, mult: pillarOf(k)!.mult })) /* 晨曦 5 件 (BACKLOG 327) */ : bl, mine)), ...sinLines(bl, k, mine), ...rayLines(data, k, mine)]) push(l); // 盾击, 还礼 (BACKLOG 316)
  // costs, cooldown, 霸体 and 无敌
  // trying a master's skill in the 训练场 is free with a shorter cooldown (logic/hero.ts trySkill reads the same two functions)
  // 血星 (BACKLOG 114): in its state a mana cost shows as HP (blood.ts mpCost, hpCost: what trySkill pays)
  const free = mine && trialFree(k), mp = free ? 0 : mine && !s.awaken?.resonate /* what they hold may pay: its own line says so */ ? mpCost(k) : s.mp ?? 0, hp = free ? 0 : mine ? hpCost(h, k) : hpCostOf(s, h);
  if (mp) push(fill(s.hold ? T.holdMp : T.mp, { 数字: mp }), 'mp');
  if (s.spirit && b === data.school && !(mine && netNow())) push(fill(T.held, { 百分比: num((mine ? holdOf(s.spirit) : s.spirit.hold) * 100) }), 'mp'); // 立约 (BACKLOG 253)
  if (hp) { push(fill(T.hp, { 百分比: num((mine ? hpShare(k) : s.hp ?? 0) * 100, 1), 数字: hp }), 'hp'); push(T.hpFloor, 'dim'); }
  // the cooldown cut and the speeds (BACKLOG 67): the same functions as logic/hero.ts, for the hero's own branch
  const cd = mine ? twinSwap(k) ?? skillCd(k, s.cd ?? 0) : s.cd ?? 0, sp = heroSpeeds(k);
  const spanNow = (a: typeof s.armor | typeof s.inv): [number, number] | null => {
    const w = moveSpan(a, dur); return w && mine ? [realTime(k, s, w[0], sp), realTime(k, s, w[1], sp)] : w;
  };
  // 拔刀术: no 霸体 or 无敌 while charging; the windows are the release's, counted from the release (on its own clock)
  const relSpan = (a: typeof s.armor | typeof s.inv): [number, number] | null => {
    const w = moveSpan(a, dur), m = { ...s, cut: rel?.cut } as Spec; return w && mine ? [realTime(k, m, w[0], sp), realTime(k, m, w[1], sp)] : w;
  };
  // 格挡 (BACKLOG 112): its 完美格挡 window is plain seconds from the press, at any speed (status.guardInv reads the same `inv`)
  const gd = data.guard, byArm = mine && isArm(k), armor = byArm ? null : rel ? relSpan(rel.armor) : spanNow(s.armor), /* 天降重装's arm fires it, the hero is not in the move: no 霸体 (BACKLOG 217) */ inv = rel ? relSpan(rel.inv) : g ? spanNow(g.inv) : gd ? moveSpan(s.inv, dur) : spanNow(s.inv);
  if (gd?.gift && inv) { if (mine && guardFirst()) push(guardFirst()); for (const l of raisedLines(gd, inv[1] - inv[0], cd)) push(l); if (mine) push(guardMore()); } // 举盾 (BACKLOG 316; 324)
  else if (gd && inv) {
    push(fill(T.guardPerfect, { 秒: num(inv[1] - inv[0], 1) })); push(T.guardSlow);
    push(fill(T.guardTake, { 百分比: num(gd.take * 100, 1) })); push(T.guardBack); if (gd.breakBy.length) push(T.guardBreak); push(fill(T.guardCd, { 秒: num(cd, 1) }));
  }
  if (cd) push(fill(T.cd, { 秒: num(cd, Number.isInteger(cd) ? 0 : 1) }));
  push(spanLine(rel ? rel.armor : s.armor, armor, T.armor, T.armorAll));
  // the 解放's 霸体 (BACKLOG 126): the whole move (a data test keeps every 解放's window the whole move)
  if (data.unleash?.armor) push(T.unleashArmor);
  if (g) push(T.invGrab); // 夺血: invincible from the catch to the throw (only when something is caught)
  else push(spanLine(rel ? rel.inv : s.inv, inv, rel ? T.invAfter : data.awaken ? T.invOpen /* or it reads as the 解放's (BACKLOG 305c) */ : T.inv, T.invAll));
  const blocks = s.panel ? optionBlocks(k, mine) : [];
  return { name: s.name, lines, ...(blocks.length ? { blocks } : {}), parts, mp, hp, cd, armor, inv };
}
