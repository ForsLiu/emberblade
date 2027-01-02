// Player-facing text (data/text.json): names live in the other data files, sentences and labels here.
import { z } from 'zod';
import text from '../../data/text.json';
import { SLOTS, STAT_KEYS } from './schema';
import { FIXED_ACTS } from './keysSchema';

const s = z.string();
const SetWords = z.record(s, z.partialRecord(z.enum(['2', '3', '5']), z.array(s).min(1)));
/** Every key is required so a typo in data/text.json is caught at startup and by `npm run check`. */
export const TextSchema = z.object({
  pageTitle: s, title: s, subtitle: s,
  /** The panel when frame after frame throws (BACKLOG 186, docs/STORY.md M7 用的文案·加载和出错). */
  crash: z.object({ title: s, text: s, copy: s, copied: s, reload: s }),
  /** The title's last line when the stored characters cannot be read, are a newer game's, or nothing can be stored (BACKLOG 189, M7 用的文案·存档). */
  saveNote: z.object({ bad: s, newer: s, blocked: s }),
  /** Another page stored since (BACKLOG 226): over the game once, and under the title. */
  saveOther: z.tuple([s, s]),
  /** 游玩时长 (BACKLOG 190, M7 用的文案·时长): the two ways to write it, 皮普的本子 before and after the first ending, the result of the first ending. */
  time: z.object({ long: s, short: s, book: s, bookEnd: s, result: s }),
  /** Equipment tier names, indexed by `equipment[].tier`. */
  tiers: z.array(s).min(1),
  resultTime: s, resultCombo: s, resultComboValue: s, resultHurt: s, resultGold: s, resultLoot: s, resultLootNone: s, lootItem: s,
  /** 陨落 panel: heading, the forgotten-thing line, and the small things it picks from (docs/STORY.md 陨落时忘掉的小事). */
  fallTitle: s, fallForgot: s, forgotten: z.array(s).min(1),
  forgeMax: s, forgeNext: s, /** what a success gives, and that a failure takes nothing (BACKLOG 235) */ forgeGain: s, forgeSafe: s, forgeOk: s, forgeFail: s, forgeFails: s,
  /** Next to the greyed 强化 button until 布鲁诺 is lit (docs/STORY.md 界面（M2 新增）). */
  forgeClosed: s,
  bagGet: s,
  hudGold: s, hudRoom: s, hudDiff: s, hudCount: s, /** before the running sum of a 记账 (BACKLOG 254) */ hudBook: s, hudCombo: s, hudCrit: s, hudTimes: s, /** On 重炮手's heat bar while it is locked (BACKLOG 207) */ hudLocked: s, /** and while it glows before that (BACKLOG 221) */ hudRed: s, /** 举灯的人 (BACKLOG 166) */ hudLamp: s, hudKeys: s, hudDoor: s, hudDoorNext: s,
  bannerRoom: s, bannerWave: s, bannerBoss: s, bannerRage: s, interrupt: s, dodge: s, /** 格挡 (BACKLOG 112): over the hero on a 完美格挡. */ guardPerfect: s, bannerBossDown: s, bannerClear: s,
  /** The banner on entering 训练场 (docs/STORY.md M3 用的文案·落星镇指路). */
  bannerTrain: s,
  /** 镜湖 (BACKLOG 113, docs/STORY.md M4 用的文案): its banner, and the big words of the first awakening ({觉醒技名}). */
  bannerLake: s, awakeTitle: s,
  /** 拜师 panel, its confirm, and the note on 发条矿场 before picking (docs/STORY.md M3 用的文案·拜师面板, 落星镇指路). */
  pickTitle: s, pickMaster: s, pickLearn: s, pickPassives: s,
  /** What each choice does (BACKLOG 235, docs/STORY.md 选项的效果): under a branch's passives, with its number; the small line over the cards. */
  pickFx: z.record(s, s), pickHover: s,
  /** 换剑's and 换弹's options (logic/optionInfo.ts): the few words in the panel, the info box's lines, what gear, 残光 and the 觉醒 add to one. */
  pick: z.object({ short: z.record(s, s), /** 换形 (BACKLOG 324, logic/shapeInfo.ts) */ shapes: z.object({ /** BACKLOG 337 */ leave: z.object({ free: s, ward: s, drill: s, wing: s, mount: s }).strict(), off: z.record(s, s), boss: z.record(s, s), now: s, learn: s, /** 剑形 (BACKLOG 325) */ reach: s, stillGuard: s, longLast: s, dig: z.array(s).min(1), through: s, stopHit: s, atkDrill: s, names: z.record(s, z.record(s, s)), form: s, one: s, many: s, breath: s, rush: s, burns: s, and: s, /** 龙威 (BACKLOG 334) */ might: z.object({ line: s, round: s, ash: s, goesOn: s, planted: s, takes: s, shove: s, perfect: s, draws: s, last: s, drawsLast: s, blows: s, three: s, ups: s }).strict(), biteFree: s, biteWard: s, follows: s, pin: s, heavy: s, burnWard: s, burnsOn: s, take: s, walks: s, spout: s, holdOn: s, asShield: s, intoWall: s, /** 翼形 (BACKLOG 332) */ wing: z.object({ up: s, cuts: s, stay: s, again: s, hold: s, lands: s, anew: s, heavies: s, third: s, atk: s, jump: s, guard: s, form: z.array(s).length(3), try: s, noBar: s, listed: s }).strict(), /** 骑乘 (BACKLOG 333) */ mount: z.object({ bite: s, firm: s, fast: s, stamp: s, cannot: s, off: s, heavies: s, rolls: s, atk: s, third: s, roll: s, back: s, guard: s, form: z.array(s).length(3), try: s }).strict(), how: z.array(s).min(1), count: s }).strict(), inHand: s, loaded: s, head: s, hold: s, atk: s, draw: s, drawCuts: s, drawBeams: s, slash: s, slashMany: s, fx: z.record(s, z.array(s).min(1)), aim: z.record(s, s),
    gear: z.object({ crownFast: s, crownKeep: s, crownKept: z.record(s, s), swordCase: s, swordCall: s, field: s, wild: s, wildFull: z.record(s, s), ace: s, topUp: s, home: z.record(s, s), chamber: s, chamberFire: s, chamberBack: s, chamberHops: s, chamberBurst: s, chamberBounce: s }) }),
  /** The board by the 训练场 door while 拜师 cannot happen yet (docs/STORY.md M3.6 转职「三位师父」). */
  trainSign: s, pickBtn: s, pickBack: s, pickConfirm: s, pickYes: s, pickNo: s,
  /** The 拜师 confirm in the test stage, and 落星镇's 转职 panel (BACKLOG 79, docs/STORY.md M3.5 用的文案·转职界面). */
  pickConfirmTest: s,
  change: z.object({ title: s, line: s, btn: s, now: s, none: s, noneLine: s, noneBtn: s, noneNow: s }),
  /** Skill card after absorbing a star core (docs/STORY.md M2 用的文案·吸收星核). */
  skillLearned: s, skillTry: s, skillTryTouch: s, barFull: s, barTidy: s,
  noteCooldown: s, noteNoMp: s,
  /** Ending card 《招牌》 after sitting in 鲍尔's seat: title, text, the button back to before sitting (docs/STORY.md D5 黄铜大厅「上座」). */
  signTitle: s, signText: s, signBack: s,
  /** Opening lines after 新游戏, one per click (docs/STORY.md M1 用的文案); the chapter end lives in data/story.json (BACKLOG 37). */
  intro: z.array(s).min(1), storyHint: s, loading: s,
  /**
   * 选择角色 (BACKLOG 60, docs/STORY.md M3 用的文案·选择角色): panel title, the card lines (Chinese {placeholders}, filled
   * with `fill`), chapter numerals, the delete button, the empty card, the note when every slot is taken, the delete confirm.
   */
  /** Skill info (BACKLOG 77, docs/STORY.md M3.5 用的文案·技能信息): line templates with Chinese {placeholders}, the part names, the touch hint. */
  tip: z.object({
    /** The head line (docs/STORY.md M3.6 技能信息): school · category · type; a skill that hurts nobody has no type. */
    head: s, headNoType: s, /** the school of a hero of no branch yet (BACKLOG 306b) */ basic: s, cats: z.object({ sword: s, circle: s, gun: s, heavy: s, machine: s, arcane: s, body: s, dagger: s, thrown: s, shade: s, bow: s, trap: s, shield: s, holy: s, punish: s, drake: s, element: s, spirit: s, time: s, other: s }), /** a branch not made yet (BACKLOG 249) */ schools: z.object({ element: s, summon: s, chrono: s, dragon: s }), common: s, phys: s, mag: s, fromStart: s, fromLevel: s, fromCore: s, fromMaster: s, fromLake: s, one: s, many: s, note: s,
    dot: s, dots: z.object({ bleed: s, burn: s, poison: s }), mp: s, hp: s, hpFloor: s, cd: s, armor: s, armorAll: s, inv: s, invAll: s,
    /** 重炮手 (BACKLOG 207, docs/STORY.md 技能信息（枪手）) */ heatShot: s, heatDone: s, /** 加特林, 迫击炮, 星光炮 (BACKLOG 214) */ heatSec: s, heatEach: s, holdOn: s, holdStop: s, holdMp: s, mortarNear: s, chargeFire: s, chargeHot: s, chargeHalf: s, chargeBreak: s, aimBreak: s, /** 枪舞, 双枪连射, 致命一枪 (BACKLOG 216) */ danceWalk: s, danceEnd: s, runTurn: s, aimCrit: s, aimMore: s, ventHot: s, ventZero: s, ventLocked: s,
    parts: z.object({ /** BACKLOG 331 */ sinFire: s, /** 宣判 (BACKLOG 336) */ doomBlade: s, swordWave: s, aftershock: s, /** 人龙一体 (BACKLOG 337) */ leaveFree: s, leaveWard: s, leaveDrill: s, leaveWing: s, leaveMount: s, bigDragon: s, rushFire: s, /** BACKLOG 327 */ seam1: s, seam2: s, /** BACKLOG 324 */ ram: s, ramWall: s, pounceOn: s, ride: s, /** BACKLOG 334 */ wring: s, wind: s, /** BACKLOG 323 */ openBox: s, /** BACKLOG 319 */ drill: s, breath: s, /** BACKLOG 318 */ shield: s, split: s, swing: s, hammer: s, sideHammer: s, /** BACKLOG 330 */ floorLight: s, smoke: s, /** BACKLOG 287 */ land: s, /** BACKLOG 284 */ fan: s, jab: s, lastJab: s, /** BACKLOG 291 */ knife: s, hook: s, /** BACKLOG 288 */ coat: s, kinds: s, /** BACKLOG 301 */ bog: s, pearl: s, /** BACKLOG 302 */ net: s, snare: s, eachArrow: s, /** BACKLOG 285 */ sand: s, trap: s, arrow: s, vent: s, hit: s, hits: s, slam: s, slamWave: s, erupt: s, detonate: s, drain: s, roar: s, knight: s, finish: s, great: s, tachi: s, dual: s, light: s,
      /** 血星 and 血星坠 (BACKLOG 114, docs/STORY.md 觉醒技) */ bloodLight: s, pull: s, blast: s, ring: s,
      /** 统领降临 and 全军冲锋 (BACKLOG 115) */ lord: s, burst: s, charge: s,
      /** 剑域 and 万剑齐发 (BACKLOG 116) */ sword: s, volley: s,
      /** 巡夜者 5 件's rings (BACKLOG 131, docs/STORY.md M5 技能信息) */ ring1: s, ring2: s, /** 晨曦 5 件 (BACKLOG 132) */ pillar: s, /** 剑术院 5 件 (BACKLOG 137) */ back: s, /** 巡夜者 5 件 on a 枪手 (BACKLOG 211) */ bomblet: s, /** 炮匠 3 件 (BACKLOG 221) */ again: s, /** 散弹 (BACKLOG 202): from afar, in the enemy's face */ bullet: s, close: s, /** 回旋踢射 (BACKLOG 204) */ kick: s, /** BACKLOG 205 */ shell: s, flame: s, selfBlow: s, turret: s, /** BACKLOG 215 */ bee: s, ironGuard: s, /** 天降重装 (BACKLOG 217) */ landing: s, suitGun: s, fist: s, /** and BACKLOG 218 */ shoulder: s, bomb: s, lastBomb: s, /** 总动员 (BACKLOG 219) */ small: s, arc: s, colossus: s, /** 双弹舱 (BACKLOG 220) */ extra: s, rain: s, /** 引星, 扫光, 引力井, 空间切割 (BACKLOG 249) */ star: s, ray: s, pit: s, pitShut: s, slit: s, /** 火球, 冰锥, a 火蜥蜴's fire, a 冰狼's bite (BACKLOG 250) */ fireball: s, icicle: s, /** 雷击 (BACKLOG 252) */ strike: s, /** 冰墙, 雷云, 火雨 (BACKLOG 259) */ wall: s, shards: s, cloud: s, fireRain: s, spit: s, pounce: s, /** BACKLOG 260 */ swoop: s, smash: s, drop: s, snap: s, /** 共鸣, 替身 (BACKLOG 253) */ line: s, taut: s, /** 时停 (BACKLOG 254) */ settle: s, /** 传送门 (BACKLOG 261) */ door: s, /** 元素轮转 (BACKLOG 262) */ orb: s, storm: s, /** 共鸣核心 (BACKLOG 263) */ netFlare: s, netPull: s, stag: s, antler: s, /** 影缚 (BACKLOG 297) */ stabBack: s, burial: s, /** BACKLOG 298 */ tide: s, /** 299 */ last: s, /** 335 */ dawn: s, bigBolt: s }),
    /** 换弹, and the kind of bullet a 枪术 fires now (BACKLOG 209) */ ammoFull: s, ammoFirst: s, ammoNow: s, /** before the kind loaded, in 五种子弹's lines */ ammoHere: s, /** 齐射 (BACKLOG 208) */ rallyFirst: s, rallyNone: s, /** 旋翼蜂, 铁卫, 超载 (BACKLOG 215) */ beeFollow: s, guardGrab: s, guardStops: s, overloadBack: s,
    lowHpMax: s, lowHpNow: s, heal: s, slowTick: s, slowLayer: s, freezeAt: s, breakAt: s, circle: s, inBuff: s, detonate: s, weaponNow: s, touch: s, aspd: s,
    /** 拔刀术 and 剑气斩 (BACKLOG 87, docs/STORY.md M3.6 技能信息): the hold, damage by charge, 无敌 after the release, their rules. */
    charge: s, ranged: s, invAfter: s, drawMore: s, drawStore: s, slashFirst: s, slashStore: s,
    /** 夺血 (BACKLOG 88): heal per mouthful, the strength buff, bosses, the whiff's cooldown, 无敌 from catch to throw. */
    drainHeal: s, drainStr: s, drainBoss: s, drainWhiff: s, invGrab: s, otherBranch: s,
    /** 暴走 (BACKLOG 90): the time and "deal more", the three speeds, the drain per second and the defense cut, the floor. */
    frenzyDmg: s, frenzySpd: s, frenzyDrain: s, frenzyFloor: s,
    /** 降灵 (BACKLOG 91): how long the buff stays, one line per circle kind, none without a circle. */
    possessTime: s, possessIce: s, possessFire: s, possessPlague: s, possessNeed: s,
    /** 换剑 (BACKLOG 92): time slows while the panel is open; it counts for 连斩心得. */
    swapSlow: s, swapChain: s,
    /** 血星 (BACKLOG 114, docs/STORY.md 觉醒技): mana paid in HP, the rate, the 血光, 饮血 and 鲜血链接 in it, the share a ring takes. */
    starHp: s, starRate: s, starLight: s, starMore: s, starLeech: s, starNoLeech: s, starGuard: s, starShares: s, starRing: s,
    /** 统领降临 (BACKLOG 115, docs/STORY.md 觉醒技): he takes no hits; what he does for circles, swords, 镇魂斩, 降灵, 亡骑召唤. */
    lordSafe: s, lordCircle: s, lordSword: s, lordRequiem: s, lordPossess: s, lordKnight: s, lordRiposte: s,
    /** 剑域 (BACKLOG 116, docs/STORY.md 觉醒技): a sword after every hit, by the weapon in hand; 换剑's volley; 万剑齐发. */
    fieldEach: s, fieldWeapon: s, fieldSwap: s, fieldVolley: s, fieldGuard: s, fieldGreat: s, fieldTachi: s, fieldLight: s, /** 白冠 2 件 (BACKLOG 137) */ fieldSwapGap: s,
    /** 兵器精通 (BACKLOG 93): 光剑's 百分比掉血 on a 剑光 and its cap on an elite or boss; 拔刀术 and 剑气斩 go by the weapon in hand. */
    pct: s, pctCap: s,
    /** 鲜血链接 (BACKLOG 94): the share moved onto the tied enemy, how long it holds; 断头台: × on a low target, the heal and 夺血 ready on a kill. */
    linkShare: s, linkTime: s, execMult: s, killHeal: s, killReset: s,
    /** 亡骑召唤 (BACKLOG 95): whom the knight strikes, how long it stays; 瘟魂阵: poison after leaving, the poisoned take more. */
    knightFocus: s, knightTime: s, poisonAfter: s, poisonVuln: s,
    /** 流光连斩 (BACKLOG 96): it walks; 轮斩: each turn a different skill, the weapon in hand kept. */
    flurryWalk: s, wheelEach: s, wheelKeep: s,
    /** 散弹 (BACKLOG 202, docs/STORY.md 技能信息（枪手）): it slides back; × and a 重击 in the enemy's face. */
    /** 宣判 (BACKLOG 336), in the order they are said */ sentence: z.array(s).min(1), /** 人龙一体 (BACKLOG 337) */ oneBody: z.array(s).length(11), slideBack: s, closeHeavy: s, /** 手雷, 快枪, 滞空射击 (BACKLOG 204) */ lobWay: s, lobFuse: s, lobShot: s, shellPush: s, windupRun: s, springTime: s, turretWait: s, turretMany: s, fanLeft: s, fanFull: s, hoverDrift: s, hoverAir: s, /** 闪现 (BACKLOG 247) */ blinkThrough: s, blinkBurst: s, /** 烟雾弹 (BACKLOG 282) */ smokeLost: s, smokeBoss: s, smokeCrit: s, /** 甩刀, 乱刺, 影步, 锁链钩 (BACKLOG 284) */ fanStick: s, fanDrop: s, jabsOn: s, pullEach: s, /** 毒牙 (BACKLOG 313) */ pullCoat: s, /** 猎人 (BACKLOG 289) */ pullArrow: s, brandUp: s, brandWalk: s, brandBack: s, trapPrey: s, slipSafe: s, /** 毒牙 (BACKLOG 288) */ fangCoat: s, /** BACKLOG 308 */ lastCoat: s, snapTaint: s, chainAlone: s, killLured: s, rendOut: s, /** BACKLOG 305b */ snapFive: s, smokeFog: s, snapRest: s, snapKinds: s, snapHeavy: s, snapUsed: s, /** BACKLOG 295 */ acidBreak: s, acidPool: s, numb: s, numbElite: s, numbBoss: s, rendMore: s, rendFill: s, snapFew: s, ailTime: s, ails: z.object({ poison: s, blind: s, burn: s, numb: s, bleed: s }), fiveUp: s, /** 影印, 背刺 (BACKLOG 287) */ imprintTime: s, imprintJump: s, imprintNew: s, /** 缚链, 影分身, 影杀 (BACKLOG 294) */ chainShare: s, chainPull: s, chainStare: s, decoyLure: s, decoyHits: s, killHeavy: s, killNone: s, /** 影缚 (BACKLOG 297) */ twinAlso: s, twinBack: s, twinSwap: s, twinCd: s, twinKill: s, twinLink: s, twinMore: s, twinGuard: s, twinBurial: s, twinSoft: s, /** 围猎 (BACKLOG 299) */ huntSkill: s, huntArrows: s, huntFirst: s, huntTwo: s, huntRain: s, huntSwap: s, huntFire: s, huntDraw: s, huntRoll: s, huntGuard: s, huntLast: s, huntPins: s, /** 行走圣坛 (BACKLOG 335) */ altarBeat: s, altarLit: s, altarStruck: s, altarPray: s, altarFree: s, altarCd: s, altarGuard: s, altarDawn: s, altarHeal: s, /** 毒巢 (BACKLOG 298) */ nestAdds: s, nestSpread: s, nestOnce: s, nestSnap: s, nestWide: s, nestRend: s, nestFog: s, nestPuff: s, nestGuard: s, nestTide: s, nestNext: s, nestKeeps: s, backUp: s, slipPlain: s, hookSelf: s, /** 撒沙, 捕兽夹, 箭雨 (BACKLOG 285) */ blind: s, blindBoss: s, trapHold: s, trapBoss: s, arrowStick: s, arrowNear: s, /** 猎人's of the second chapter (BACKLOG 296) */ blastHeavy: s, blastTime: s, blastChain: s, fireHeal: s, fireBurn: s, fireTraps: s, drawFull: s, drawArmed: s, drawDeep: s, arrowFire: s, /** BACKLOG 249 */ starMost: s, rayMove: s, pitPull: s, pitShut: s, slitAll: s, /** BACKLOG 250 */ icicleSlow: s, spiritWait: s, wolfSlow: s, spiritStay: s, /** 召唤师 (BACKLOG 253) */ spiritBound: s, held: s, tradeSafe: s, tradeTaut: s, tradeGolem: s, tradeNone: s, /** BACKLOG 260 */ birdBlows: s, birdPct: s, golemNear: s, golemTrade: s, golemWhere: s, golemStays: s, chordHeavy: s, chordMore: s, chordSlack: s, chordAgain: s, chordBack: s, /** 时停, 旧我 (BACKLOG 254) */ haltBook: s, haltAgain: s, haltHeavy: s, haltBoss: s, haltWorn: s, past: s, /** BACKLOG 261 */ portalWalk: s, portalShots: s, portalFoes: s, turnHp: s, turnSafe: s, turnPast: s, driftFoes: s, driftCd: s, driftPast: s, driftWorn: s, driftFresh: s, /** 雷击, 元素反应 (BACKLOG 252) */ strikeHeavy: s, /** BACKLOG 259 */ wallHolds: s, wallBroken: s, wallChill: s, cloudCast: s, cloudBolt: s, rainFree: s, shock: s, react: s, marks: z.object({ fire: s, ice: s, thunder: s }),
    /** 格挡 (BACKLOG 112, docs/STORY.md 格挡): the 完美格挡 window, the slow-down, the share taken in front, behind, the cooldown from letting go. */
    guardPerfect: s, guardSlow: s, guardTake: s, guardBack: s, guardBreak: s, guardCd: s, /** 举盾, 盾击, 还礼 (BACKLOG 316) */ shield: z.object({ perfect: s, back: s, give: s, keep: s, cold: s, turn: s, slow: s, cd: s, daze: s, gift: s, none: s, /** BACKLOG 318 */ split: s, hold: s, struck: s, full: s, beat: s, beatEnd: s, /** BACKLOG 319 */ rend: s, haul: s, lock: s, fast: s, last: s, /** BACKLOG 322 */ punish: s, sin: s, sins: z.object({ feeble: s, break: s, bind: s, burn: s, fear: s }).strict(), /** BACKLOG 330 */ ward: z.array(s).length(3), ground: z.array(s).length(3), trail: z.array(s).length(2), /** BACKLOG 331 */ sinFire: z.array(s).length(2), /** BACKLOG 336 */ sinFireAll: s, fear: z.array(s).length(3), verdict: z.array(s).length(2), /** BACKLOG 321 */ side: s, beatMore: s, pray: z.array(s).min(1), ray: s, /** BACKLOG 323 */ night: z.array(s).length(6), bursts: s }),
    /** 觉醒技 (BACKLOG 113, docs/STORY.md M4 觉醒技): the common lines. */
    /** 天降重装 (BACKLOG 217, docs/STORY.md M8 觉醒技) */ suitMs: s, suitArms: s, suitQuick: s, suitHeat: s, suitGuns: s, /** and BACKLOG 218 */ suitShoulder: s, suitGuard: s, suitCarpet: s, suitReady: s, /** 总动员 (BACKLOG 219) */ musterSpring: s, musterLoose: s, musterFast: s, musterArc: s, musterLit: s, musterSmall: s, musterGuard: s, musterColossus: s, /** 双弹舱 (BACKLOG 220) */ chamberTwo: s, chamberGlue: s, chamberQuick: s, chamberRing: s, chamberGuard: s, chamberRain: s, /** 元素轮转 (BACKLOG 262) */ cycleOrb: s, cycleThrow: s, cycleCd: s, cycleLent: s, cycleGuard: s, cycleStorm: s, /** 时空回廊 (BACKLOG 265) */ corThree: s, corAgain: s, corAlso: s, corLeft: s, corDoors: s, corCd: s, corBurst: s, corGuard: s, corStill: s, corBook: s, corEnd: s, corHeavy: s, corSkill: s, /** 共鸣核心 (BACKLOG 263) */ netPays: s, netPair: s, netOne: s, netAgain: s, netLit: s, netCd: s, netTight: s, netGuard: s, netOver: s, netStag: s, netStagNet: s, netStagKeys: s,
    awakeTime: s, awakeUnleash: s, awakeKeep: s, awakeOnce: s, unleashArmor: s, /** BACKLOG 305c */ invOpen: s, netHold: s, smallHold: s,
  }),
  /** 状态的提示 (BACKLOG 236, docs/STORY.md): each status on the HUD, what it is now, how it comes and goes (logic/statusInfo.ts). */
  status: z.object({
    /** BACKLOG 312 */ eyed: z.object({ name: s, now: s, how: z.array(s).min(1), guard: s, /** a 骑士's (BACKLOG 316) */ shield: s }), /** BACKLOG 324 */ pet: z.object({ now: s, ready: s, how: s }), /** BACKLOG 322 */ reliquary: z.object({ name: s, now: s, /** 宣判 (BACKLOG 336) */ early: s, full: s, form: s, foe: s }), /** BACKLOG 330 */ ward: z.object({ now: s }), halo: z.object({ now: s }), /** BACKLOG 321 */ holy: z.object({ name: s, now: s, none: s, how: s }), /** BACKLOG 316 */ gift: z.object({ name: s, now: s, none: s, how: s }),
    rage: z.object({ name: s, now: s, off: s, tier: s, how: z.array(s).min(1) }),
    circles: z.object({ name: s, now: s, in: s, out: s, how: z.array(s).min(1) }),
    chain: z.object({ name: s, now: s, each: z.array(s).min(1), life: s, gap: s }),
    kept: s,
    mag: z.object({ name: s, now: s, load: s, ace: s, how: z.array(s).min(1) }), /** BACKLOG 282 */ knives: z.object({ name: s, now: s, out: s, how: z.array(s).min(1) }), smoke: z.object({ name: s, now: s, crit: s }), /** BACKLOG 287 */ imprint: z.object({ name: s, now: s, none: s, how: s }), /** BACKLOG 294 */ decoy: z.object({ name: s, now: s }), /** BACKLOG 288 */ venom: z.object({ name: s, now: s, /** BACKLOG 308 */ taint: s, none: s, how: s }), /** BACKLOG 289 */ quiver: z.object({ name: s, now: s, out: s, how: z.array(s).min(1) }), prey: z.object({ name: s, now: s, bare: s, none: s, traps: s }), /** BACKLOG 296 */ campfire: z.object({ name: s, now: s }), /** BACKLOG 247 */ crystal: z.object({ name: s, now: s, full: s, block: s, how: z.array(s).min(1) }), /** what an 元素师's 飞弹 carry (BACKLOG 252) */ dye: z.object({ name: s, now: s, /** BACKLOG 262 */ orbs: s, none: s, how: s }), /** 召唤师 (BACKLOG 253) */ spirits: z.object({ name: s, now: s, /** in 共鸣核心 (BACKLOG 263) */ free: s, row: s, next: s, /** over the share of the MP bar they hold (BACKLOG 272) */ held: s }), /** 旧我, 记账 (BACKLOG 254) */ past: z.object({ name: s, now: s, how: s, /** BACKLOG 265 */ more: s }), ledger: z.object({ name: s, now: s, how: s, /** in 终焉时刻 (BACKLOG 265) */ still: s }), /** in his own 时差 (BACKLOG 261) */ drift: z.object({ name: s, now: s }),
    heat: z.object({ name: s, now: s, none: s, lock: z.array(s).min(1), red: z.array(s).min(1), hot: s, cool: s, vent: s, load: z.array(s).min(1) }),
    machines: z.object({ name: s, now: s, low: s, still: s, how: z.array(s).min(1) }),
    awake: z.object({ now: s, ready: s, done: s, /** 影葬 (BACKLOG 297) */ burial: s, /** 瘟疫之潮 (298) */ tide: s, /** 终猎 (299) */ last: s, lastNone: s, /** 黎明降临 (335) */ dawn: s, /** 末日审判 (336) */ /** BACKLOG 337 */ arts: s, artsNone: s, wall: s, doom: s }),
    frenzy: z.object({ name: s, now: s, spd: s, stack: s, bad: s, how: z.array(s).min(1) }),
    drain: z.object({ name: s, now: s, how: z.array(s).min(1) }),
    possess: z.object({ name: z.object({ ice: s, fire: s, plague: s }), ice: z.array(s).min(1), fire: z.array(s).min(1), plague: z.array(s).min(1), how: s, one: s, all: s }),
    tomb: z.object({ name: s, now: s, max: s, how: z.array(s).min(1) }),
    set: z.object({ now: s, off: z.object({ branch: s, lv: s }) }),
    boon: z.object({ how: s, shatter: s }) }),
  /** 被动的信息 (BACKLOG 89, docs/STORY.md M3.6 被动的信息): the second line, the last line, each passive's lines by its name ({百分比}, {秒}, {数字}, {个数}, {层数} filled in order). */
  /** What the reactions are called, over their damage and in the stats (BACKLOG 252). */ react: z.object({ steam: s, shatter: s, overload: s }),
  passive: z.object({ head: s, other: s, lines: z.record(s, z.array(s).min(1)) }),
  roster: z.object({ title: s, clsBranch: s, progress: s, progressDone: s, chapters: z.array(s).min(1), played: s, del: s, empty: s, full: s, delAsk: s, delYes: s, delNo: s, /** 导出、导入存档 (BACKLOG 195) */ out: s, in: s, gave: s, took: s, notSave: s, noRoom: s }),
  /** Naming panel after 新游戏 (docs/STORY.md M2 用的文案·新游戏起名): title, the small print under the box, the button. */
  nameTitle: s, petTitle: s, petRename: s, nameHint: s, nameOk: s,
  /** Class panel after naming (docs/STORY.md M3 用的文案·新游戏选职业): title, what a closed card says, the button ({职业}). */
  classTitle: s, /** its first skills, its branches (BACKLOG 235) */ classStart: s, classMasters: s, classLocked: s, classOk: s,
  townName: s, selectTitle: s,
  /** SPEC M4 2. (docs/STORY.md 选地下城（第二章）): the group headings, chapter 1 first; the notes on 王道关 and 星阶. */
  select: z.object({ groups: z.array(s).min(2), needBranch: s, needPrev: s, needMag: s, needLakeLv: s, needAwake: s, diff: s, needDiff: z.object({ adventure: s, king: s }), /** the picked 难度's effect (BACKLOG 235) */ diffFx: z.object({ same: s, foe: s, fast: s, gold: s, drop: s }), pity: s, pityNext: s }),
  /** 皮普的本子 (docs/STORY.md M2 用的文案·界面): title, first line, the two column headings, what an empty column says. */
  bookTitle: s, bookLine: s, bookLit: s, bookForgot: s, bookEmpty: s, /** BACKLOG 167: the endings seen, one not seen yet, the 影子碎片 once 终幕 is over. */ bookEnds: s, bookNoEnd: s, bookShards: s,
  /** 装备 and 强化 panels in 落星镇 (BACKLOG 09). */
  equipTitle: s, forgeTitle: s, slots: z.record(z.enum(SLOTS), s), slotEmpty: s, itemLv: s, bagTitle: s, wornTag: s,
  /** 蒂莉的糖摊 and the forge's 分解 tab (BACKLOG 70, docs/STORY.md M3.5 用的文案·蒂莉的糖摊, 铁匠铺（分解）); material names by grade. */
  shop: z.object({ closed: s, title: s, line: s, sellTab: s, backTab: s, sell: s, sellAll: s, sellAllAsk: s, noEpic: s, buyGold: s, buyMat: s, recent: s, empty: s }),
  smash: z.object({ forgeTab: s, tab: s, line: s, one: s, all: s, ask: s, askSet: s, noEpic: s, yes: s, no: s }),
  /**
   * 神器 and 史诗 (BACKLOG 128, docs/STORY.md M5 用的文案·装备信息, 套装的效果, 史诗的效果, 技能信息): the equipment info's
   * lines, the 穿不上 note, the skill info's line, and each set's effect by piece count (sets.json ids) and each 史诗's
   * (epics.json ids), as the sentences of a cell.
   */
  gear: z.object({ setHead: s, setRow: s, fx: s, only: s, cannot: s, off: s, skillSet: s, skillEpic: s,
    /** BACKLOG 169 (docs/STORY.md M6 用的文案): after the level of a piece counted higher; the skill it works through is not on the bar. */
    grown: s, offBar: s, /** BACKLOG 183b: a level up made a worn piece count higher ({等级}: what it counts as now). */ grew: s,
    /** BACKLOG 141 (docs/STORY.md 战斗里的套装和史诗): the HUD's set and 史诗 cells, the name tag over the hero. */
    hudSet: s, hudEpic: s, tagSet: s, tagEpic: s,
    sets: SetWords, /** BACKLOG 211: class → the 通用 sets' words when that class wears them (sets.json `byCls`) */ setsByCls: z.record(s, SetWords), epics: z.record(s, z.array(s).min(1)), /** BACKLOG 212: class → its words for the 通用 史诗 */ epicsByCls: z.record(s, z.record(s, z.array(s).min(1))) }),
  mats: z.array(s).length(5), mat: s,
  /** The forge's two pay buttons and the 品级不够 note (BACKLOG 71, docs/STORY.md M3.5 用的文案·强化用材料付). */
  pay: z.object({ gold: s, mat: s, low: s }),
  /** 公会仓库 (BACKLOG 226) */
  stash: z.object({ title: s, line: s, put: s, take: s, note: s, other: s }),
  bag: z.object({ sort: s, filter: s, sorts: z.object({ slot: s, tier: s, lv: s }), all: s, fits: s, new: s, wear: s, lock: s, unlock: s, empty: s }),
  /**
   * What another class says in place of the 剑士's words (BACKLOG 202, docs/STORY.md 主线里默认主角是剑士的句子): the four
   * fixed-key moves (普攻, 跳跃, 前滚翻, 后跳: `skillsPanel.moves` and the help page) and the help page's line on interrupting.
   */
  byCls: z.record(s, z.object({ moves: z.array(s).length(4), break: s, noneLine: s, /** the help page's line about 格挡 as the class has it (BACKLOG 316) */ guard: s.optional(), /** a branch's own first of `moves` (BACKLOG 289) */ first: z.record(s, s).optional() })),
  /** K's skill panel (BACKLOG 82, docs/STORY.md M3.5 用的文案·面板键): title, the first line (desktop / touch), group headings, the fixed-key moves. */
  skillsPanel: z.object({ title: s, line: s, lineTouch: s, line2: s, bar: s, learned: s, empty: s, notOnBar: s, passives: s, flip: s, fixed: s, closeEquip: s, closeSkills: s, moves: z.array(z.object({ key: s, name: s, desc: s })).min(1) }),
  /**
   * The settings page (BACKLOG 174, docs/STORY.md 设置): the action names (also the {placeholders} of the key hints, logic/keys.ts
   * `fillKeys`), and what is written for the keys that are not a letter or digit; a key without a name cannot be used.
   */
  settings: z.object({ title: s, tabs: z.object({ sound: s, keys: s, pad: s }), vol: z.object({ master: s, music: s, sfx: s, ambient: s }), mute: s, press: s,
    acts: z.record(z.enum(FIXED_ACTS), s), slot: s, swapped: s, bad: s, reset: s, arrows: s, numpad: s, keyNames: z.record(z.string(), s) }),
  /** The gamepad (BACKLOG 175, docs/STORY.md 设置): its buttons' names by number of the standard layout, the 手柄 page, and the lines written while it was used last. */
  pad: z.object({ names: z.array(s).length(10), stick: s, cross: s, and: s, comma: s, off: s, on: s, stickDo: s, crossDo: s, menu: s, /** under the opening lines (BACKLOG 183b) */ story: s, hud: s, closeEquip: s, closeSkills: s, line: s, line2: s }),
  /** Stat names (BACKLOG 63, docs/STORY.md M3.5 用的文案·装备和属性) and how a stat is written: "力量 23", "暴击率 3.6%", "力量 +3". */
  statNames: z.record(z.enum(STAT_KEYS), s), statVal: s, statValPct: s, statPlus: s, statPlusPct: s,
  /** Fixed labels of index.html buttons and headings, filled into `data-t="key"` elements at startup. */
  ui: z.record(z.string(), s),
  resultTitle: s, resultSign: s, btnTown: s,
  /**
   * Recap sentences (docs/STORY.md 结算模板, word for word, with its Chinese {placeholders}); `resultJoin` joins several
   * names or forgotten things in one sentence.
   */
  resultLines: z.object({ enter: s, enterDiff: s, lit: s, broke: s, noBreak: s, fell: s, noFall: s, gear: s, combo: s, ale: s, lv: s, copies: s, lamps: s }), resultJoin: s,
  /** {人数}盏灯: 0 to 12 written out (docs/STORY.md M6 用的文案), `lampCount`. */
  lampCounts: z.array(s).length(13),
  /**
   * Levels (BACKLOG 61, docs/STORY.md M3.5 用的文案·等级和经验; Chinese {placeholders}, filled with `fill`): next to the name,
   * on monster and boss bars, after the class on a 选择角色 card, a locked dungeon or skill key, over the hero on a level up.
   */
  level: z.object({ lv: s, bar: s, card: s, need: s, up: s, gear: s }),
  /** 修炼场 panel words (BACKLOG 41, docs/STORY.md M3 用的文案·修炼场; dev mode only). */
  dojo: z.object({ title: s, leave: s, post: s, add: s, del: s, clear: s, size: s, sizes: z.object({ mob: s, elite: s, boss: s }), hp: s, inf: s, armor: s, juggle: s, hitBack: s, foe: s, act: s, repeat: s, lamps: s,
    hero: s, infMp: s, noCd: s, inv: s, learnAll: s, cls: s, branch: s, noBranch: s, gear: s, lv: s, reset: s,
    // BACKLOG 42: 伤害统计; `timers` labels each data/dojo.json timer length (seconds as the key)
    stats: s, total: s, dps: s, timer: s, timers: z.record(z.string(), s), move: s, hits: s, dmg: s, share: s, maxCombo: s, maxHit: s, interrupts: s, zero: s, export: s,
    // BACKLOG 72 (STORY M3.5 修炼场): the hero's level and 改属性, the post's level, the four ways and the direct-hit terms
    heroLv: s, attrs: s, clearAttrs: s, boons: s, setTo: s, addTo: s, postLv: s, ways: z.object({ direct: s, dot: s, pct: s, other: s }),
    terms: z.object({ mult: s, atk: s, main: s, crit: s, up: s, def: s }), avg: s, crits: s }),
  /**
   * 百星井 (BACKLOG 148, docs/STORY.md M5.5 用的文案·百星井（落星镇）, 井里的 HUD 和提示; Chinese {placeholders}, `fill`): the
   * 落星镇 button and panel (title, 下井, the 捞星 / 探底 lock, 探底's 最深 line, each mode's name and line), the floor's
   * banner, the HUD's first line, the line once the cage is down, and the 井灯's line.
   */
  well: z.object({ btn: s, title: s, go: s, lockDeep: s, best: s, modes: z.object({ rogue: s, dig: s, abyss: s }), subs: z.object({ rogue: s, dig: s, abyss: s }),
    banner: s, hud: s, down: s, lampDig: s, lampHome: s, lampDigFar: s, lampHomeFar: s,
    /** BACKLOG 149 (docs/STORY.md 结算（百星井）): the first sentence, 巡井 all five floors / the floor it ended on, 探底 the floor reached / the new record. */
    enter: s, rogueAll: s, rogueTo: s, abyssTo: s, abyssBest: s,
    /** BACKLOG 152 (docs/STORY.md 残光): 吸了{个数}团残光。, the card's last line, the pause menu's column title, each boon's effect lines (`{秒}` and the like filled from well.json). */
    /** BACKLOG 156 (docs/STORY.md 井里的 HUD 和提示, 百星井（落星镇）): 探底's HUD 最深 {层数}, the panel's 从第 {层数} 层下 buttons, the 旧矿灯's chest line. */
    hudBest: s, start: s, chest: s,
    boons: s, boonTake: s, boonTitle: s, boonFx: z.record(z.string(), z.array(s).min(1).max(2)), /** BACKLOG 212: class → its words where the move has another name */ boonFxByCls: z.record(z.string(), z.record(z.string(), z.array(s).min(1).max(2))),
    /**
     * BACKLOG 155 (docs/STORY.md 井里的 HUD 和提示, 结算（百星井）, 陨落和被夜雾吞没): 捞星's HUD words (161b: the 夜雾 and the bag apart), the result's two lines,
     * the 陨落 / 夜雾 panels' line and the 夜雾 one's title, the pause menu's 回落星镇 question and its two buttons.
     */
    digFog: s, digBag: s, digOut: s, digLost: s, bagLeft: s, fogTitle: s, quitAsk: s, quitGo: s, quitStay: s,
    /** BACKLOG 161b (docs/STORY.md M6 用的文案·百星井补的几句): 捞星's pickup lines (a piece, a material), 探底's line for a run that ended in a fall. */
    bagGet: s, bagMat: s, abyssFell: s }),
  /** Credits as [role, name] rows. */
  creditsTitle: s, credits: z.array(z.tuple([s, s])).min(1), creditsLamps: s, creditsLast: s,
});
export type Text = z.infer<typeof TextSchema>;

/** The bundled text, unchecked: main.ts validates it with `textIssues` before starting. */
export const TXT = text as unknown as Text;

/** Problems with the text file as `text.key` paths; empty when it is usable. */
export function textIssues(t: unknown): string[] {
  const r = TextSchema.safeParse(t);
  return r.success ? [] : r.error.issues.map((i) => 'text.' + i.path.join('.') + ' 应该是文字');
}

/** Fills `{name}` placeholders: fmt('第 {wave} 波', { wave: 2 }) → '第 2 波'. Unknown placeholders stay as they are. */
export function fmt(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
/** How many lamps, as `{人数}盏灯` writes it (两, 十二). */
export const lampCount = (n: number): string => TXT.lampCounts[n] ?? String(n);
/** Like fmt, for templates with Chinese {placeholders} (fmt's \w only matches ASCII names). */
export function fill(tpl: string, vars: Record<string, string | number | (string | number)[]>): string {
  // a list fills the same placeholder in order ({倍率}%–{倍率}%: from, to)
  const at: Record<string, number> = {};
  return tpl.replace(/\{([^{}]+)\}/g, (m, k: string) => {
    if (!(k in vars)) return m; const v = vars[k];
    if (!Array.isArray(v)) return String(v); const i = at[k] = (at[k] ?? -1) + 1; return i < v.length ? String(v[i]) : m;
  });
}

/** Tier name for an equipment tier index ('' when out of range). */
export const tierName = (tier: number): string => TXT.tiers[tier] ?? '';
