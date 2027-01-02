// Combat core: spawning actors, hit detection and hit reactions (damage, hitstun, launch and juggle, boss push and interrupt).
import { boonKill } from './boonHits';
import { takeMark, flawBreak } from './thunderFlaw';
import { diffMon } from './difficulty';
import { fmt, TXT } from './text';
import { DOWN_TIME, FIXED_KM, inert, type MobKind, type MonKind } from './consts';
import { game, W, save, sfx } from './state';
import { rnd } from './util';
import { addNum, banner, burst, dbgBox, flyLift, shake, stop, stoneChips } from './fx';
import { dropLoot } from './loot';
import { heroStats } from './heroStats';
import { directDmg, dodges, heroTerms, monTerms } from './damage';
import { branchTally, moveTag, recordBack, recordDodge, recordBossHit, recordBossInterrupt, recordBreak, recordDeath, recordDmg, recordInterrupt } from './stats';
import { turnTo } from './face';
import type { Box, HitSpec } from './data';
import { bossId, bossOf } from './rooms';
import { killed, mobLv, monCurve, monDef, monHit } from './level';
import type { Actor, Attacker, Facing, Hero, Mon } from './types';
import { isElite, statusOf } from './status';
import { bossDown } from './absorb';
import { bossFell } from './bossEnd';
import { pauseFloor, struckWhilePausing } from './bossPause';
import { freeNext, propHit } from './props';
import { wakeBoss } from './seat';
import { dojoRefill, postBreakable, postDown } from './dojo';
import { afflict, has, onLaunch } from './afflict';
import { leechHit } from './blood';
import { pctHit, restHit } from './ways';
import { possessHit, possessMp } from './possess';
import { linkShare } from './bloodLink';
import { killBonus } from './guillotine';
import { HERO_STOP, weaponCrit } from './saint';
import { guardBlocks, guardHit, guardPerfect, guardTake } from './guard';
import { starGuard, starHit, starStore } from './bloodStar';
import { unleashRow } from './awake';
import { lordRiposte } from './commander';
import { fieldGuard, fieldHit } from './swordField';
import { suitGuard } from './exosuit';
import { musterGuard } from './muster';
import { punchBy } from './colossus';
import { chamberGuard } from './chamber';
import { crackCrystal } from './beetle';
import { pickCopies } from './shadowCopy';
import { bentLeft, lampOnBreak, newTide } from './tide';
import { hintOnBreak } from './bossHint';
import { isExtra } from './sets';
import { gearHit, keptHit } from './saintGear';
import { wellBossNow, wellMob } from './well';
import { boonBreak, boonCombo } from './boonMoves';
import { strikeSpots } from './choice';
import { strikable } from './props';
import { boonPair } from './boonGun';
import { boonSpread } from './boonMage'; import { boonFell } from './boonKnife';
import { encore, sixthNow, sixthOut } from './pistolGear';
import { crystalGuard, crystalHit, graze } from './crystal';
import { pullFrom, stickIn } from './knives';
import { found, fromSmoke } from './smoke';
import { backstab } from './back';
import { chainNote, tie } from './chain'; import { decoyStruck } from './decoy';
import { coat } from './venom';
import { deepOn } from './hunterArts';
import { arrowUp, huntCount, litEarly } from './hunt';
import { isShot, noteNear, strikeWith, takeRound, volleyOver } from './ammo';
import { setFxOf } from './setMoves';
import { foeStruck, machineAlone, strikingNow } from './machines';
import { hitFlash, softHit } from './gunHits';
import { lentHit, markHit, shockHit, type OwnMark } from './reaction';
import { cycleGuard } from './orbs';
import { resonateGuard } from './resonate';
import { hornNow, hornSince } from './stag';
import { bySpirit } from './bond';
import { byPast } from './past';
import { enter, halted } from './ledger';
import { corridorGuard } from './corridor';
import { skillSpec } from './branch';
import { twinBack, twinGuard } from './twinShade'; import { fangNotes } from './ravenGear';
import { chaseArrow, chaseGuard } from './chase';
import { handOn, nestGuard, nestHit } from './nest';
import { tailCounts, tailHangs } from './venomGear';
import { roomX } from './physics';
import { eyedHit, shakeOff } from './eyed';
import { frontK } from './shieldman';
import { holyHit, holyStruck, isRay } from './holy'; import { altarHit } from './altar'; import { handStrikes } from './paladinGear'; import { judgeStrikes } from './judgeGear'; import { artStrikes } from './dragonGear'; import { firstSin, passSins, sentenceGuard } from './sentence'; import { bodyBurns } from './oneBody'; import { wardOff } from './aegis'; import { countSins, sinOn, punishLands, punishMarks, punishUp, sinFells, sinsFor } from './sins'; import { nightOn } from './night'; import { petHit, petStrikes } from './pet';
import { giftLands, giftStore } from './gift';

/** Where the hero stands at the start of every room. */
export const START_X = 90, START_Y = 224;
export function makeHero(): Hero {
  const s = heroStats(), hp = s.hp;
  return { kind: 'hero', team: 0, x: START_X, y: START_Y, z: 0, vx: 0, vy: 0, vz: 0, face: 1, hp, maxHp: hp, mp: s.mp, maxMp: s.mp, state: 'idle', st: 0, move: null, mkey: null, mt: 0, hitDone: new Set(), stun: 0, flash: 0, inv: 0, airAtk: false, cds: Object.fromEntries(Object.keys(W.D.skills).map((k) => [k, 0])), backCd: 0, w: 16, h: 40, km: 1, lm: 1, juggle: 0, anim: 0, jvx: 0, jvy: 0, multiT: 0, slammed: false, waved: false, cast: 0, once: new Set() };
}
/** A monster of kind `type`; a boss is `bid` from data/bosses.json (default: the current dungeon's), with its own final HP and attack. */
export function makeMon(type: MonKind, x: number, y: number, bid = bossId()): Mon {
  const hero = W.hero, B = type === 'boss' ? W.D.bosses[bid] : null, dm = type === 'dummy' ? W.D.absorb.dummy : null, still = inert(type);
  const mob = B || still ? null : W.D.monsters[type as MobKind], P = mob ?? FIXED_KM[type as keyof typeof FIXED_KM];
  // the training post (BACKLOG 24) and story props (BACKLOG 26) never lose HP and never attack; they stand at once;
  // a small monster's numbers follow its level (BACKLOG 64: the room's, the hero's in the 修炼场); a boss has its own
  // the run's difficulty (SPEC M5 2.): level + `lv`, HP × `hp`, attack × `atk` on the 普通 numbers (a boss's from bosses.json)
  // 百星井 (BACKLOG 148, SPEC M5.5 3.): the floor's level and multipliers instead (a boss from its own level on the growth curve)
  const wl = game.well, wb = wl && B ? wellBossNow(wl) : null;
  const lv0 = B ? B.lv : mob ? mobLv() : 0, M0 = B ?? (mob ? monCurve(mob, lv0) : { hp: 1, atk: 0 });
  const M = wb ?? (wl && mob ? wellMob(mob, monCurve, wl) : diffMon(lv0, M0.hp, M0.atk)), lv = M.lv, def = B?.def ?? (lv ? monDef(lv) : 0);
  const hp = M.hp, inv = mob?.spawnInv ?? 0, body = B ? B.body : dm ? [dm.w, dm.h] : mob ? mob.body : [0, 0];
  return { kind: type, team: 1, x, y, z: 0, vx: 0, vy: 0, vz: 0, face: hero && x > hero.x ? -1 : 1, hp, maxHp: hp, atk: M.atk, lv, pdef: def, mdef: def, hit: lv ? monHit(lv) : 0, state: still ? 'idle' : 'spawn', st: 0, stun: 0, flash: 0, inv, cd: rnd(0.8, 1.6), w: body[0], h: body[1], km: P.km, lm: P.lm, juggle: 0, anim: rnd(0, 9), phase: 1, kb: 0, brkCd: 0, hitDone: false, jumped: false, cdir: 1, cx: 0, rec: 0, atkCd: 0, bid: B ? bid : '', mv: '', mk: [], fx: {}, shade: !!B?.card && (B.end === 'choice' ? !!game.well : game.dungeon < save.cleared), end: '', ...(B?.copies ? { copies: pickCopies(B) } : {}), ...(B?.tide ? { tide: newTide(B) } : {}) };
}

/** Switches a monster to state `s` and resets its per-state flags. */
export function go(e: Mon, s: string): void { e.state = s; e.st = 0; e.hitDone = false; e.jumped = false; if (s === 'wind') e.mk = []; }

export function boxHit(a: Facing, box: Box, t: Actor): boolean {
  const f = a.face, lo = f > 0 ? a.x + box[0] : a.x - box[1], hi = f > 0 ? a.x + box[1] : a.x - box[0];
  if (t.x + t.w / 2 < lo || t.x - t.w / 2 > hi) return false;
  if (Math.abs(t.y - a.y) > box[2] + (t.kind === 'boss' ? 8 : 0)) return false;
  const th = (t.state === 'down' || t.state === 'dead') ? 10 : t.h;
  return !(t.z + th < a.z + box[3] || t.z > a.z + box[4]);
}

/**
 * The enemy the hero last struck with a hit of their own (亡骑召唤's knight follows it, BACKLOG 95): unlike `game.focus`,
 * damage over time and 转嫁 never move it (playtest 95: a 瘟魂阵's poison ticks pulled the knight off the hero's target).
 */
export const heroFoe: { m: Mon | null; /** by which move of his (影缚, BACKLOG 297) */ cast: number; /** everybody that move has struck */ all: Set<Mon> } = { m: null, cast: -1, all: new Set() };
/** The number the last hit that landed took (夺血's mouthfuls go into 血星 by it, BACKLOG 114). */
export const lastHit = { dmg: 0 };

/**
 * Applies one hit from `a` to `t`; `srcX` decides the knockback direction; `src` is the hero move a projectile came from
 * (stats) and `cast` its move number (default: the hero's current move). Returns true if it landed.
 */
export function hitTarget(a: Attacker, t: Actor | null | undefined, h: HitSpec & { /** 时停 settled (BACKLOG 254): this much, no crit, what it is made of counted already */ fix?: number; /** its 百分比掉血 × this, past the cap too (共鸣爆发, BACKLOG 260) */ pctK?: number; /** follows on another: undoes neither its stagger nor its launch (影之牙, BACKLOG 300) */ trails?: true; /** moves whom it strikes not at all (a 飞刀 drawn out, BACKLOG 282) */ still?: true; /** draws the 飞刀 out (BACKLOG 282) */ pull?: true; /** a 飞刀 drawn out: a 背刺 as the blow that drew it was, by then it may have turned round (BACKLOG 287) */ fromBack?: number; /** a trap's (BACKLOG 285): not his own hand's, nobody turns round for it or finds him by it */ trap?: true; /** a shadow of his strikes it (BACKLOG 294): nobody turns round for it */ shade?: true; /** ties them together (缚链) */ tie?: true; /** leaves so many in them (BACKLOG 284) */ stick?: number; /** 蓄力射击 (BACKLOG 296): into the 猎物 all that sticks in it goes in deep */ drive?: true; /** an arrow (BACKLOG 289) */ arrow?: true; /** a 毒牙's (BACKLOG 288): so much still to come of its 异常, dealt with it */ rest?: number; /** no crit, into no book of 时停's (时空回廊, BACKLOG 265) */ unbooked?: true; /** how much of its multiplier is what the shield had taken (还礼, BACKLOG 316) */ gave?: number; /** the colour it sets reactions off in, where that is not its skill's own (元素轮转, BACKLOG 262) */ mark?: OwnMark }, srcX: number, src?: string, cast?: number): boolean {
  if (!t || t.dead) return false;
  // story props (BACKLOG 26): only the hero's attacks count, one per move, and they take no damage
  if (t.kind === 'prop') { if (src && byPast(src)) return false; /* nor does a 旧我 choose for him: what lies there waits for a blow of his own (BACKLOG 265) */ const got = a.team === 0 && propHit(t, cast ?? W.hero?.cast ?? 0); if (got && a === W.hero) crystalHit(W.hero!, src ?? W.hero!.mkey ?? '', cast ?? W.hero!.cast); return got; }
  const status = statusOf(t), hero = W.hero, fromHero = a.team === 0;
  // 格挡 (BACKLOG 112): an enemy's hit reaching the hero in the 完美格挡 window misses, and that is the 完美格挡
  // 血星 (BACKLOG 114): a share of the hit it stopped (the formula's number) goes into the star
  // 统领降临 (BACKLOG 115): he strikes back at the one that struck
  if (status === 'inv') { if (!fromHero && t === hero && guardPerfect(hero)) { starGuard(directDmg(monTerms(a, h.mult || 1, hero)), a); lordRiposte(a); fieldGuard(a); suitGuard(a); musterGuard(a); chamberGuard(a); cycleGuard(a); resonateGuard(a); corridorGuard(a); twinGuard(a); nestGuard(a); chaseGuard(a); sentenceGuard(a); shakeOff(hero); if (!('flies' in a)) giftStore(h.mult || 1, true); /* 还礼 (BACKLOG 316); what goes back is given already */ } else if (!fromHero && t === hero) graze(hero, a); return false; } // 擦过去 (BACKLOG 247)
  const key = src ?? hero?.mkey ?? 'other';
  // 跟出来的伤害 (BACKLOG 128): a set's or 史诗's hit takes the formula but brings none of the reactions below
  const extra = fromHero && isExtra(key);
  // 闪避 (BACKLOG 69): a monster hit on the hero may miss; no damage, stagger or knockback; not a status (no outline)
  if (!fromHero && t === hero && dodges(a)) { recordDodge(); addNum(hero, TXT.dodge, 'dodge'); return false; }
  // 雷印 (BACKLOG 134, 雷鸣): the hero's own next hit launches it, or on a boss is a 重击
  const mark = fromHero && !extra && t.kind !== 'hero' && !halted(t) ? takeMark(t as Mon) : null;
  if (mark) h = { ...h, ...mark, ...('lift' in mark && save.cls === 'assassin' ? { lift: Math.max(mark.lift, h.lift ?? 0) } : {}) /* 扫腿 no lower for it (BACKLOG 293); the others' own rule stays */, light: undefined };
  if (a === hero && !extra && t.kind !== 'hero') h = keptHit(h, key); // 白冠 3 件 with 巨剑 kept: every hit heavy (BACKLOG 137)
  if (a === hero && !extra && !h.trap && t.kind !== 'hero') { found(t); if (fromSmoke(key)) h = { ...h, crit: true }; if (h.stick) stickIn(t, h.stick); if (h.tie) tie(t); if (h.drive) deepOn(t); } // 刺客 (BACKLOG 282)
  // the number comes from the one damage formula (BACKLOG 62): poison, 血怒, a circle and 连斩心得 add up as "deal more"
  const back = fromHero && !extra && !h.trap && h.fix === undefined && t.kind !== 'hero' ? h.fromBack ?? backstab(t, key, a === hero && hero && srcX === hero.x ? hero : { x: srcX }) : 0; if (a === hero && !extra && !h.trap && h.pull && t.kind !== 'hero') pullFrom(t, back); // 背刺 (BACKLOG 287)
  const pun = a === hero && !extra && !!h.punish && t.kind !== 'hero', sins = pun ? countSins(t as Mon) : 0; if (pun && h.sin && sins) h = { ...h, mult: (h.mult || 1) + h.sin * sinsFor(key, sins) }; // 惩戒 (BACKLOG 322): what was against it before this blow; 处刑 (331)
  const terms = fromHero ? heroTerms(t as Mon, h.mult || 1, key, cast ?? hero?.cast, h.crit, back, (h.arrow && !extra && t.kind !== 'hero' ? arrowUp(t, key) : 0) + (pun ? punishUp(t as Mon, key) : 0)) : monTerms(a, (h.mult || 1) * (t === hero && !guardBlocks(hero, srcX) ? frontK(hero, srcX) : 1) /* 骑士 (BACKLOG 315) */, t); if (h.unbooked) terms.crit = 1; const crit = terms.crit > 1 && h.fix === undefined;
  const post = t.kind === 'dummy', endless = t.kind === 'post' && t.post?.hp === null; // a 修炼场 post with unlimited HP counts the damage number (BACKLOG 41)
  // 格挡 held (BACKLOG 112): a hit from in front takes only part of the number
  const block = !fromHero && t === hero && guardBlocks(hero, srcX);
  const dmg = h.fix !== undefined ? h.fix : block ? guardTake(directDmg(terms)) : !fromHero && t === hero ? crystalGuard(hero, directDmg(terms)) : directDmg(terms); // 水晶 full takes half (BACKLOG 247); a blow held off by 格挡 leaves it be
  const book = fromHero && !extra && h.fix === undefined && !h.unbooked ? enter(t, dmg, 'direct', key, terms, unleashRow(key, cast ?? hero?.cast)) : false; // 时停 (BACKLOG 254): into the book, not off its HP (a 跟出来的伤害 is not booked: docs/CLASS.md, BACKLOG 257)
  if (fromHero && !post && !book && h.fix === undefined) recordDmg(key, endless ? dmg : Math.min(dmg, Math.max(0, t.hp)), 'direct', terms, unleashRow(key, cast ?? hero?.cast)); if (fromHero && !post && !book) noteNear(t, endless ? dmg : Math.min(dmg, Math.max(0, t.hp)));
  if (fromHero && !post && !book && t.kind !== 'hero') huntCount(t, endless ? dmg : Math.min(dmg, Math.max(0, t.hp)), !!h.trap && !h.still);
  if (fromHero && !extra && !post && h.fix === undefined && t.kind !== 'hero') chainNote(t, dmg, cast ?? hero?.cast ?? 0); // 缚链 (BACKLOG 294)
  if (fromHero && !post && nightOn()) branchTally.nightDmg += endless ? dmg : Math.min(dmg, Math.max(0, t.hp)); // 夜罚者 (BACKLOG 323)
  if (fromHero && !post && petStrikes()) branchTally.petDmg += endless ? dmg : Math.min(dmg, Math.max(0, t.hp)); // 火花 (BACKLOG 324)
  if (back) { recordBack(endless ? dmg : Math.min(dmg, Math.max(0, t.hp))); twinBack(); fangNotes(t as Mon, cast ?? hero?.cast ?? 0); /* 影之牙 (BACKLOG 300) */ }
  if (fromHero && !extra && !post && t.kind !== 'hero') { leechHit(t as Mon, key, dmg, cast ?? hero?.cast ?? 0); } // 饮血 (BACKLOG 46)
  // 鲜血链接 (BACKLOG 94): while an enemy is tied, a share of a hit on the hero goes onto it; the hero loses only the rest
  const due = !fromHero && t === hero ? dmg - linkShare(dmg) : dmg, lost = !fromHero && t === hero ? wardOff(due) : dmg, warded = due - lost /* 圣光护盾 (BACKLOG 330) */, ray = fromHero && isRay(key); // (a ray of 圣能 is part of the blow before it, BACKLOG 321)
  if (!fromHero && t === hero) holyStruck(block ? 0 /* held off behind the shield (BACKLOG 335) */ : h.fix === 0 ? 1 /* a blow all the same: 雷纳德's posts (BACKLOG 326) */ : lost);
  const hp0 = t.hp; lastHit.dmg = lost;
  if (!endless && !book) { t.hp -= lost; if (t.kind === 'boss') pauseFloor(t as Mon); } t.flash = hitFlash(h, t, fromHero, src ?? ''); if (t === hero && game.god && t.hp < 1) t.hp = 1;
  if (!fromHero && t === hero) starStore(Math.min(lost, Math.max(0, hp0))); // 血星 (BACKLOG 114): HP lost to a hit goes into the star
  if (t === hero && dojoRefill(hero)) { /* the 修炼场: no fall, the bar fills up again */ }
  const dir = t.x >= srcX ? 1 : -1;
  if (warded > 0) addNum(t, warded, 'hurt', '#f2b48a');
  if (!book && !(warded > 0 && lost <= 0) && h.fix !== 0 /* the 转靶's sack takes nothing (BACKLOG 317) */) addNum(t, lost, h.fix !== undefined ? 'settle' : fromHero ? (crit ? 'crit' : 'dmg') : 'hurt', fromHero && byPast(key) ? '#efe3c8' : undefined, back > 0); // a 旧我's in ivory (docs/ART.md)
  if (h.gave !== undefined && fromHero) giftLands(t as Mon, key, h.gave, post ? 0 : endless ? dmg : Math.min(dmg, Math.max(0, hp0))); // 还礼 (BACKLOG 316)
  if (fromHero) { if (!ray) { game.combo++; game.comboT = 1.8; game.comboPop = 1; if (game.combo > game.stats.maxCombo) game.stats.maxCombo = game.combo; boonCombo(); } const mine = foeStruck(t as Mon, extra) && !(h.shade && !skillSpec(key)?.kill) /* whom his shadow strikes is not whom he fights (BACKLOG 297) */; if (!post && !game.train && !game.yard && (mine || !game.focus || game.focus.dead)) { game.focus = t as Mon; if (mine) { const n = cast ?? hero?.cast ?? -1; if (heroFoe.cast !== n) heroFoe.all.clear(); heroFoe.m = t as Mon; heroFoe.cast = n; heroFoe.all.add(t as Mon); } } } // the 训练场's posts get no HP bar (BACKLOG 49); a machine's hit does not take the bar off the one the hero fights (BACKLOG 205)
  else {
    game.stats.dmgTaken += lost; if (lost > 0 || warded <= 0) sfx('hurt'); if (t === hero) eyedHit();
    const tag = 'bid' in a ? moveTag(a as Mon) : a.tag; if (t === hero && tag) recordBossHit(tag);
  }
  // `stop: 0` is no hit-stop at all (剑域's swords, BACKLOG 116: they land nearly every frame); no `stop`: the default
  stop(h.stop ?? (fromHero ? HERO_STOP : 0.08)); if (h.shake) shake(h.shake);
  if (t.kind === 'gargoyle') stoneChips(t as Mon);
  burst(t.x, t.y, t.z + flyLift(t) + t.h * 0.55, crit ? 10 : 6, crit ? '#fff1a8' : (fromHero ? '#ffd9a0' : '#ff6b6b'), crit ? 120 : 90, 0.3, crit ? 3 : 2);
  if (!ray) sfx(crit ? 'crit' : 'hit');
  if (fromHero && h.pct && !post && t.kind !== 'hero') pctHit(t as Mon, h.pct, key, h.pctK); // 百分比掉血 (BACKLOG 68)
  if (fromHero && h.rest && !post && t.kind !== 'hero') restHit(t as Mon, h.rest, key); // 引爆 (BACKLOG 288)
  if (fromHero && !extra && !post && t.kind !== 'hero' && !strikingNow()) shockHit(t as Mon, key); // 感电 (BACKLOG 252)
  if (fromHero && !extra && t.kind !== 'hero') fieldHit(t as Mon, key); // 剑域 (BACKLOG 116): a flying sword follows the hit
  if (a === hero && !extra && t.kind !== 'hero') gearHit(hero, t as Mon, h, srcX, key, cast ?? hero.cast); // 白冠 3 件's 双刀, 剑匣 (BACKLOG 137)
  if (a === hero && !extra && t.kind !== 'hero') crystalHit(hero, key, cast ?? hero.cast); // 水晶 (BACKLOG 247)
  if (a === hero && !extra && !h.trap && !h.still && t.kind !== 'hero') tailCounts(t as Mon, key, cast ?? hero.cast); // 蝎尾 (BACKLOG 301): the one that fells counts too
  if (a === hero && !extra && !ray && h.fix === undefined && t.kind !== 'hero' && (post || endless || t.hp > 0)) holyHit(t as Mon, key, cast ?? hero.cast); // 圣能 (BACKLOG 321)
  if (a === hero && !extra && !ray && h.fix === undefined && t.kind !== 'hero') { altarHit(key, cast ?? hero.cast); handStrikes(key); /* 338 */ } // 行走圣坛 (BACKLOG 335): the one that fells counts too
  if (pun) punishLands(t as Mon, key, cast ?? hero.cast, sins + (h.punish !== 'draws' && !sinOn(t as Mon, 'feeble') ? 1 : 0)); // 罪匣 (BACKLOG 322): the 虚弱 this blow itself brings is drawn with the rest (329)
  if (pun && !post) passSins(t as Mon, key, h.punish !== 'draws'); // 宣判 (BACKLOG 336): the one that fells too
  if (a === hero && !extra && key === 'atk3' && t.kind !== 'hero') petHit(t as Mon, key, cast ?? hero.cast); // 火花 (BACKLOG 324)
  if (a === hero && !extra && h.fix === undefined && t.kind !== 'hero') artStrikes(t as Mon, key, cast ?? hero.cast); // 火种 (BACKLOG 340): on fire before this blow; the one that fells too
  if (post) { t.hp = t.maxHp; return true; }
  if (fromHero && !extra && t.kind !== 'hero') possessMp(key); // 降灵's 瘟: MP back on every sword hit, the killing one too (BACKLOG 91)
  if (t.hp <= 0) { t.hp = 0; if (fromHero && t.kind !== 'hero') { boonSpread(t as Mon); boonFell(t as Mon, key); /* 散箭 (BACKLOG 303) */ handOn(t as Mon); /* 毒巢 (BACKLOG 298) */ } /* 星火 (BACKLOG 269) */ if (fromHero && !extra && t.kind !== 'hero') { killBonus(key); if (pun) sinFells(key, cast ?? hero!.cast); encore(t as Mon, key, cast); boonKill(t as Mon); lentHit(t as Mon, key, cast ?? hero?.cast ?? 0, true); markHit(t as Mon, key, cast ?? hero?.cast ?? 0, true, h.mark); } if (t.kind === 'post') postDown(t, dir); else kill(t, dir); return true; } // 迸光 (BACKLOG 152): not after a 跟出来的 hit (no chain)
  if (block) { guardHit(hero!, h, dir); giftStore(h.mult || 1, false); return true; } // no launch, no knockdown: guard stun and a short slide back
  if (fromHero && h.heavy && t.kind === 'beetle') crackCrystal(t as Mon); // 晶甲虫 (BACKLOG 118): the first heavy hit breaks its crystal
  if (fromHero && !extra && t.kind !== 'hero') lentHit(t as Mon, key, cast ?? hero?.cast ?? 0, false); // before its own ailment (BACKLOG 262)
  const coated = a === hero && !extra && !h.trap && !!h.coat && t.kind !== 'hero' && coat(t as Mon, h.coat, key); // 淬毒 (BACKLOG 288): a 毒牙's blade in place of what it does for others
  if (!coated && fromHero && h.status && t.kind !== 'hero') afflict(t as Mon, h.status, key, h.secs); // 裂骨斩's bleed (BACKLOG 86)
  if (pun && h.punish !== 'draws') punishMarks(t as Mon, key); // 虚弱 (BACKLOG 322)
  if (a === hero && !extra && !ray && h.fix === undefined && t.kind !== 'hero') { firstSin(t as Mon, key); /* 宣判 (BACKLOG 336) */ judgeStrikes(t as Mon, key, cast ?? hero.cast); /* 339 */ }
  if (a === hero && !extra && h.fix === undefined && t.kind !== 'hero') bodyBurns(t as Mon, key); // 人龙一体 (BACKLOG 337)
  if (a === hero && !extra && t.kind !== 'hero') nestHit(t as Mon, key); // 毒巢 (BACKLOG 298): after its own
  if (a === hero && !extra && !h.trap && !h.still && t.kind !== 'hero') tailHangs(t as Mon, key); // 蝎尾 (BACKLOG 301): what is still lacking
  if (a === hero && !extra && h.arrow && !h.still && t.kind !== 'hero') chaseArrow(t as Mon); // 围猎 (BACKLOG 299)
  if (fromHero && !extra && t.kind !== 'hero') markHit(t as Mon, key, cast ?? hero?.cast ?? 0, false, h.mark); // 元素反应 (BACKLOG 252)
  if (fromHero && !extra && t.kind !== 'hero') starHit(t as Mon, key); // 血星: 饮血突进 bleeds every enemy it passes (BACKLOG 114)
  if (fromHero && !extra && crit && t.kind !== 'hero') weaponCrit(t as Mon, key, h); // 太刀: a crit bleeds (BACKLOG 92); 轮斩's 太刀 turn (BACKLOG 96)
  if (fromHero && !extra && t.kind !== 'hero') possessHit(t as Mon, key); // 降灵's sword-hit effects (BACKLOG 91)
  if (halted(t)) { if (fromHero && t.kind === 'boss' && t.state === 'seated') wakeBoss(t); /* 鲍尔 struck in 终焉时刻: up from the table, standing still */ if (h.heavy && !extra && breakable(t as Mon)) interrupt(t as Mon); return true; } // 时停 (BACKLOG 254): it stays as it stood
  const lone = fromHero && ((bySpirit(key) && !hornNow() /* 星灵's antlers are his own blow (BACKLOG 264) */) || byPast(key) || (extra && h.light)); // a 精灵's, a line's, a 旧我's, a rod's bolt (避雷针, BACKLOG 266): on a boss only its number
  if (fromHero && h.light) {
    const N = W.D.moves.mage.nudge; if (h.still) return true;
    if (t.kind === 'boss') { if (t.state === 'seated') wakeBoss(t); if (!lone) { struckWhilePausing(t, cast ?? hero?.cast ?? 0); t.kb = dir * bossOf(t).push * N.boss; } }
    else if (!lone && status !== 'armor' && t.km !== 0 && !has(t as Mon, 'bind')) t.x = roomX(t.x + dir * N.mob);
    return true;
  } // a small 飞弹, a line that only lies there (BACKLOG 258)
  if (t.kind === 'boss') {
    const M = bossOf(t);
    if (t.state === 'seated') wakeBoss(t); // striking a seated boss starts the fight (BACKLOG 34)
    if (fromHero && !machineAlone(key) && !lone) struckWhilePausing(t, punchBy() ?? hornSince(t.st) ?? cast ?? hero?.cast ?? 0); // 雷纳德's hand (BACKLOG 107): remembered
    const shot = (!!h.arrow && !h.heavy) || !!h.quick; // an arrow holds no boss off (BACKLOG 289): he walks on, onto what lies there; nor do the first two of the 匕首 (293)
    if (!byPast(key)) t.kb = dir * (shot ? M.push * W.D.moves.mage.nudge.boss : h.heavy ? M.pushHeavy * (key === 'atk3' && save.cls === 'mage' ? W.D.moves.mage.nudge.big : 1) /* a 大飞弹 comes every second: pushed back in full, 老霍克 never got near (BACKLOG 275) */ : M.push);
    if (h.heavy && !extra && breakable(t)) interrupt(t);
    else if (status !== 'armor' && !lone && !shot && ['idle', 'walk', 'recover'].includes(t.state)) { go(t, 'flinch'); t.vx = dir * 20; t.cd = Math.max(t.cd, M.flinchCd ?? 0.5); } // 赛琳娜 (BACKLOG 118): `flinchCd` 0, a flinch does not hold her next move back
    return true;
  }
  // an elite (BACKLOG 32): a heavy hit on its armored wind-up interrupts it; otherwise its armor holds
  if (h.heavy && !extra && t.kind !== 'hero' && breakable(t as Mon)) { interrupt(t as Mon); return true; }
  if (status === 'armor' && (t.kind !== 'hero' || statusOf(t) === 'armor' /* (圣光护盾 broken by this very blow holds him no longer, BACKLOG 330) */)) return true;
  if (fromHero && t.kind === 'post' && t.post?.size === 'boss' && ((h.arrow && !h.heavy) || h.quick)) return true; // what holds no boss off (289, 293) holds no boss-size post off either: its wind-up is there to be broken (BACKLOG 305)
  if (fromHero && h.daze && t.kind !== 'hero' && t.kind !== 'post') t.dazeUp = h.daze[isElite(t) ? 'elite' : 'mob']; // 盾击 (BACKLOG 316)
  const soft = fromHero && !mark && (!!h.trails /* 影之牙 (BACKLOG 300) */ || softHit(h, key, extra)); // a 枪手's follow-ups undo neither a stagger nor a launch (BACKLOG 242)
  t.move = null; t.mkey = null;
  const km = t.km || 1, lm = t.lm === undefined ? 1 : t.lm;
  if ((h.lift && lm > 0 && (t.state !== 'down' || t.juggle < 6)) || (mark && 'lift' in mark) || t.z > 0 || t.state === 'air') {
    const juggle = (t.juggle || 0) + 1, vz = Math.max(t.vz * 0.3, (h.lift || 110) * Math.pow(0.8, juggle - 1) * (lm || 1), 60);
    if (soft && t.state === 'air' && t.vz > vz) { /* knocked up, not leaping of its own accord */ turnTo(t, -dir, extra || h.trap || h.shade ? 'other' : 'hit'); return true; }
    t.juggle = juggle;
    t.state = 'air'; t.st = 0; if (t.kind !== 'hero') onLaunch(t); // a launch breaks a bind (BACKLOG 45)
    t.vz = h.slap && t.z > 0 ? -h.slap : vz; // (空斩's third, BACKLOG 332)
    t.vx = dir * ((h.knock || 40) * 0.5 + 20) * km;
  } else if (t.state !== 'down') {
    const left = soft && t.state === 'hurt' ? t.stun : 0, vx = t.kind !== 'hero' && has(t, 'bind') ? 0 : dir * (h.knock || 40) * km; // (`stun` counts down)
    t.state = 'hurt'; t.st = 0; t.stun = Math.max(left, h.stun || 0.3); if (!(left > 0 && Math.abs(t.vx) > Math.abs(vx) && vx !== 0)) t.vx = vx; t.vy = 0;
  }
  if (fromHero && h.trip && t.state === 'hurt' && t.kind !== 'hero' && t.kind !== 'post' && !isElite(t)) { go(t, 'down'); t.st = DOWN_TIME - h.trip; } // 重锤's crack (BACKLOG 318)
  turnTo(t, -dir, extra || h.trap || h.shade ? 'other' : 'hit');
  return true;
}

/** A boss or elite (BACKLOG 32) or boss-size 修炼场 post (BACKLOG 41) wind-up (before a jump's take-off) can be interrupted by a heavy hit; attack frames cannot. 你的影子 bent over by a lamp (BACKLOG 166): always, whatever the cooldown. */
export function breakable(e: Mon): boolean { return postBreakable(e) || litEarly(e) /* the 猎物 (BACKLOG 289) */ || (!e.ghost && (e.kind === 'boss' || isElite(e)) && !e.dead && (e.state === 'bent' || (e.brkCd <= 0 && e.state === 'wind' && !e.jumped))); }

/** Interrupts a boss or elite wind-up (a `frees` move lets a captive go): short hit-stun, cooldown before the next interrupt, a white-gold burst and "打断！". */
function interrupt(t: Mon): void {
  const boss = t.kind === 'boss', none = litEarly(t) /* it had not begun anything yet: its last move is not the one broken */, tag = boss && !none ? moveTag(t) : ''; if (tag) recordBossInterrupt(tag); recordBreak(); if (!game.dojo && !game.train) save.flags.breaks++; boonBreak(); // 碎星 (BACKLOG 153)
  flawBreak(t); if (t.dead) return; // 破绽 (BACKLOG 134): the 重创 and the ring, while it is still in its wind-up
  // a move marked `frees` (大工头's 冲压, BACKLOG 33): interrupting it lets the next captive go
  if (boss && !none && bossOf(t).attacks[t.mv]?.frees) freeNext(bossOf(t).captives ?? []);
  t.bentLeft = Math.max(bentLeft(t), lampOnBreak(t)); // never shorter than staying bent over would have been
  if (none) t.mv = ''; // (nor does it look or spill as if it were: 倒转)
  go(t, 'interrupted'); t.vx = 0; t.vy = 0; t.brkCd = boss ? bossOf(t).brkCd : t.kind === 'post' ? W.D.dojo.brkCd : W.D.monsters[t.kind as 'golem'].brkCd ?? 0; if (boss) { recordInterrupt(bossOf(t).name); hintOnBreak(t); }
  const z = t.z + t.h * 0.6;
  burst(t.x, t.y, z, 18, '#fff6d8', 160, 0.45, 3); burst(t.x, t.y, z, 10, '#e8c872', 110, 0.4, 2);
  W.parts.push({ t: 'ringfx', x: t.x, y: t.y, z: 0, r: 6, vr: 300, life: 0.3, max: 0.3, col: '#fff6d8' });
  addNum(t, TXT.interrupt, 'brk'); shake(4); stop(0.14); sfx('brk');
}

export function kill(e: Actor, dir: number): void {
  e.dead = true; e.state = 'dead'; e.st = 0; e.move = null; e.inv = 99;
  if (e === W.hero) { recordDeath(); e.vz = 200; e.vx = dir * 80; sfx('fail'); game.overT = 1.6; return; }
  const m = e as Mon; m.fx = {}; m.noted = undefined; m.coat = undefined; if (m.echo) { m.echo.g.dead = true; m.echo = undefined; } // 慢半拍 goes with it (BACKLOG 165)
  m.vz = m.kind === 'boss' ? 0 : Math.max(m.vz, 190); m.vx = dir * 100 * (m.km || 1);
  dropLoot(m); killed(m); // EXP (BACKLOG 61)
  if (m.kind === 'boss') { bossFell(m); bossDown(m); game.slow = 1.5; game.flashT = 0.5; shake(8); sfx('roar'); if (!game.choice) banner(fmt(TXT.bannerBossDown, { name: bossOf(m).name })); } // 你的影子 kneels: it is not over (BACKLOG 166b)
}

type MeleeSpec = HitSpec & { box: Box; gun?: true; close?: { within: number; mult: number; heavy: boolean } };
/** 散弹 (BACKLOG 202): what `h` does to an enemy as close as its `close` says; anyone farther, and any other hit, takes it as it is. */
const inFace = (e: Facing, h: MeleeSpec, m: Mon): HitSpec => (h.close && boxHit(e, [h.box[0], h.close.within, ...h.box.slice(2)] as unknown as Box, m) ? { ...h, mult: (h.mult ?? 1) * h.close.mult, heavy: h.close.heavy } : h);
const timesK = (h: HitSpec, k: number): HitSpec => ({ ...h, mult: (h.mult ?? 1) * k });
/** One melee hit from `e` with box `h.box`; `multi` marks a multi-hit tick (lighter hit-stop). */
/** `once`: enemies already struck this cast are skipped, and the ones struck now are added (a `once` multi-hit, BACKLOG 46). */
export function meleeHits(e: Actor, h: MeleeSpec, multi: boolean, once?: Set<Actor>): boolean {
  let any = false; dbgBox(e, h.box, multi ? 0.1 : 0.16);
  const hero = W.hero;
  if (e === hero) strikeSpots((s) => boxHit(e, h.box, s), { heavy: h.heavy, cast: hero.cast, key: hero.mkey ?? undefined, own: !setFxOf(hero.move) }); // not 灰烬 5 件's finisher; 天洞's last blow (BACKLOG 166b)
  const R = e === hero && isShot(h, hero.mkey) ? takeRound(hero.mkey) : null, struck: Mon[] = []; // 双枪客's bullets (BACKLOG 209)
  if (e.team === 0) { const hh = multi ? Object.assign({}, h, { stop: 0.025 }) : h; for (const m of W.ents) { if (!m.dead && !once?.has(m) && boxHit(e, h.box, m) && (R ? strikeWith(R.ammo, m, R.k === 1 ? inFace(e, hh, m) : timesK(inFace(e, hh, m), R.k), e.x, undefined, undefined) : hitTarget(e, m, inFace(e, hh, m), e.x))) { any = true; once?.add(m); if (R && strikable(m)) struck.push(m); } }
    if (R) { volleyOver(R.ammo, struck, (h.mult ?? 1) * R.k, hero!.mkey ?? 'other', hero!.cast); if (sixthNow()) sixthOut(hero!); boonPair(hero!); } }
  else { decoyStruck(e, h.box); if (hero && !hero.dead && boxHit(e, h.box, hero)) any = hitTarget(e, hero, h, e.x); }
  return any;
}
