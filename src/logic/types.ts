// Runtime entities. Coordinates in px: x along the room, y is depth (screen row of the feet), z is height.
import type { Coat } from './venom';
import type { KidRun } from './shadeKid';
import type { MonKind } from './consts';
import type { AmmoId, AttackData, BlastSpec, BoltSpec, KnifeSpec, BossAttack, Box, Burst, DojoSize, HitSpec, LobSpec, MoveSpec, PitSpec, PortalSpec, BallSpec, RainOfSpec, RainSpec, WallSpec, DartsSpec, PropKind, SlitSpec, StarSpec, SkillKey } from './data';
import type { Lane } from './zones';
import type { Out } from './portal';
import type { FxTable } from './afflict';

export interface Pos { x: number; y: number; z: number }
export interface Facing extends Pos { face: number }

/** Fields shared by the hero and monsters. */
export interface ActorBase extends Facing {
  team: 0 | 1;
  vx: number; vy: number; vz: number;
  hp: number; maxHp: number;
  /** Physical and magic defense (BACKLOG 62; the hero's from heroStats(), a monster's from its level, BACKLOG 64; 0 when unset). */
  pdef?: number; mdef?: number;
  /** State name; `st` is the time spent in it. */
  state: string; st: number;
  /** `inv`: invincibility time left; super armor comes from the move or AI state (logic/status.ts). */
  stun: number; flash: number; inv: number;
  w: number; h: number;
  /** Knockback and launch multipliers. */
  km: number; lm: number;
  juggle: number; anim: number;
  move?: MoveSpec | null; mkey?: string | null;
  dead?: boolean; remove?: boolean; bounced?: boolean;
}

export interface Hero extends ActorBase {
  kind: 'hero';
  mp: number; maxMp: number;
  move: MoveSpec | null; mkey: string | null;
  /** Time into the current move. */
  mt: number;
  /** Indexes of the current move's hits that already fired. */
  hitDone: Set<number>;
  airAtk: boolean;
  /** Cooldown left per skill id (every skill in data/skills.json; read missing ones as 0). */
  cds: Record<SkillKey, number>;
  backCd: number;
  /** Air drift speed while jumping. */
  jvx: number; jvy: number;
  multiT: number; slammed: boolean; waved: boolean;
  /** Counts the hero's moves: a story prop counts one hit per move (BACKLOG 26). */
  cast: number;
  /** Enemies the current move's `once` multi-hit already struck (饮血突进, BACKLOG 46). */
  once: Set<Actor>;
  /** A sped-up lunge already moved the hero along the floor this frame (BACKLOG 67): physics skips x once. */
  xDone?: boolean;
}

export interface Mon extends ActorBase {
  kind: MonKind;
  atk: number;
  /** Its level (BACKLOG 61): small monsters by room, a boss its bosses.json `lv`; 0 for posts and props (a 修炼场 post: the hero's). */
  lv: number;
  /** Hit (BACKLOG 64, growth.json `mon.hit`; used by dodging in BACKLOG 69). */
  hit: number;
  /** Attack cooldown. */
  cd: number;
  /** Boss phase (2 = rage); knockback speed from hits; time left before it (a boss or an elite) can be interrupted again. */
  phase: number; kb: number; brkCd: number;
  hitDone: boolean; jumped: boolean;
  /** Boss charge direction and the x where the charge stops (BACKLOG 19). */
  cdir: number; cx: number;
  /** Boss recovery time (失控发条兵: drill hits done so far) and the cooldown drawn for after it (from the attack that just ended). */
  rec: number; atkCd: number;
  /** Boss only: its id in data/bosses.json; the move it is doing (BACKLOG 22; 星骸魔像: 'slam' or 'rock'); '' otherwise. */
  bid: string; mv: string;
  /** Boss only: the ground spots of its `marks` move (BACKLOG 28); empty otherwise. */
  mk: Mark[];
  /** Boss only: a star shade (a dungeon already cleared, BACKLOG 28); after it falls, its end: 'kneel' → 'lit' → 'leave' (lit up), 'yield' → 'flee' (gives up and runs off, BACKLOG 29; 鲍尔 drives off on his throne, BACKLOG 34), 'bow' → 'stay' (雷纳德, BACKLOG 107), 'sit' (赛勒斯, BACKLOG 109) or 'shatter'; '' the old dissolve. */
  shade: boolean; end: string;
  /** Story prop only (kind 'prop', BACKLOG 26). */
  prop?: PropState;
  /** 修炼场 post only (kind 'post', BACKLOG 41). */
  post?: PostState;
  /** 修炼场 spawned monster or boss only (BACKLOG 55, logic/dojoFoes.ts). */
  foe?: FoeState;
  /** Lifted this many px by 夺血 while held (BACKLOG 88, logic/drain.ts; drawn only); 0 or unset otherwise. */
  held?: number;
  /** 时之残影 (BACKLOG 108): seconds (its own clock) left in the pose of its second strike (logic/mobs5.ts rewindPose). */
  againPose?: number;
  /** Ailments on it (BACKLOG 45, logic/afflict.ts). */
  fx?: FxTable;
  /** What could not hold it, written down for a while (s since, s in all): only 罪状 count it (BACKLOG 322); how many of those it had the step before. */
  noted?: Partial<Record<'bind' | 'fear', { age: number; time: number; /** at second hand (宣判, BACKLOG 336) */ handed?: boolean }>>; sinned?: number;
  /** 毒牙's layers on it; it has had all five 异常 since the step before (BACKLOG 288, logic/venom.ts). */
  coat?: Coat; five?: boolean; /** when 毒巢 last put one on it (BACKLOG 298) */ nested?: number; /** what 五毒 goes on reckoning after a 引爆 (BACKLOG 308) */ taint?: { n: number; left: number };
  /** Burn ticks counted toward the next break (BACKLOG 86). */
  burns?: number;
  /**
   * Boss pauses (BACKLOG 107, logic/bossPause.ts): how many are over, one is going on, the hero struck it during it; a
   * staying boss: the side the hero was on (0 once its pass line is said).
   */
  pn?: number; pz?: boolean; struck?: boolean; side?: number;
  /** The hero's move number (Hero.cast) when the pause began: only a later one strikes (logic/bossPause.ts). */
  pc?: number;
  /** 愣一下 (BACKLOG 281b, logic/back.ts): s left of it, s until the next can be, the hero's move that went past while it is still under way (null: over). */
  stare?: { left: number; gap: number; cast: number | null };
  /** The 刺客's smoke it has lost him in, and for how much longer (BACKLOG 282, logic/smoke.ts). */ lost?: { id: number; left: number };
  /** 晶甲虫 (BACKLOG 118): its crystal is broken (once a beetle); seconds (real time) it is still dazed. */
  cracked?: boolean; daze?: number; /** s it will stand dizzy once it is back on its feet (盾击, BACKLOG 316) */ dazeUp?: number;
  /** Boss only (BACKLOG 118, `next`): the move it goes straight into once this recovery is over; '' or unset when none. */
  nextMv?: string;
  /** Boss only (BACKLOG 118, `land`): where it took off from for the dive under way, and when (`st`). */
  dive?: [number, number, number];
  /** Boss only (BACKLOG 119, `do: pull`): px the hero has been dragged so far in the 摘星 under way. */
  drug?: number;
  /**
   * 赛勒斯's 倒转 (BACKLOG 109, logic/rewind.ts): its own clock and HP samples [t, hp] over the last seconds, rewinds that
   * came off, the line said.
   */
  rwT?: number; hpLog?: [number, number][]; rewinds?: number; rwSaid?: boolean;
  /** Boss only (SPEC M5 1d, logic/bossHint.ts): moves started this fight, and whether it has been interrupted yet. */
  winds?: number; broke?: boolean;
  /** 维克多 (BACKLOG 111, logic/victor.ts): changed into 夜罚者; the open strip [x0, x1] of the 处刑斩 under way. */
  form?: boolean; safe?: [number, number];
  /** 你的影子 (BACKLOG 165): the three skills it took (logic/shadowCopy.ts), its 慢半拍 under way; `ghost` on the pale shadow itself (logic/echo.ts). */
  copies?: string[]; echo?: Echo; ghost?: boolean;
  /** 你的影子 (BACKLOG 166): its 夜潮 and the lamps held up against it (logic/tide.ts); an interrupt out of being bent over lasts at least what was left of it. */
  tide?: Tide; bentLeft?: number;
}
/**
 * 夜潮 (logic/tide.ts): `t` s until the next; `lamps` the people who hold one up this fight, in order, `used` how many have; `ring` the one going out;
 * `lit` the last lamp: whose, where the hero stood, the game time (`atime`) it came up, `n` lamps still up with it.
 */
export interface Tide { t: number; lamps: string[]; used: number; ring: RingProj | null; lit: { who: string; x: number; y: number; at: number; n: number } | null }
/**
 * 慢半拍 of copied skill `k` (logic/echo.ts): the pale shadow `g`; `A` the move with its weaker hit; `t` seconds since the first one was over (−1 before); `on`
 * the second is out; `shot` what the first or the second threw, waited for; `lane` a charge's or a swing's strip from where it began.
 */
export interface Echo { k: string; g: Mon; A: BossAttack; t: number; on: boolean; shot: Proj | null; lane: Lane | null }

/** A 修炼场 post's settings (BACKLOG 41, logic/dojo.ts): what the panel changes. `hp` null: unlimited HP. */
/** `lv`: the post's level (BACKLOG 72; null: the hero's). */
export interface PostCfg { size: DojoSize; hp: number | null; armor: boolean; juggle: boolean; hitBack: boolean; lv: number | null }
/**
 * A monster or boss put down in the 修炼场 (BACKLOG 55): `kind` a monsters.json kind or a bosses.json id; `act` false:
 * it stands and takes hits, never moves or attacks; `repeat` a boss move it starts every time its cooldown is up (null: its own choice).
 */
export interface FoeCfg { kind: string; act: boolean; repeat: string | null }
/** A spawned foe: its settings, its number and the spot it was put down on (一键复位 puts it back there). */
export interface FoeState extends FoeCfg { id: number; hx: number; hy: number }
/** A post: its settings, its number (the panel lists posts by it) and the spot (`hx`, `hy`) it stands on and walks back to. */
export interface PostState extends PostCfg { id: number; hx: number; hy: number; /** a 草人 (BACKLOG 283, logic/knifeYard.ts) */ straw?: true; /** the 转靶 (BACKLOG 317, logic/shieldYard.ts) */ sack?: true; /** a face painted on its front (渡鸦夫人's, BACKLOG 290) */ face?: true; /** its arm takes no HP (雷纳德's, BACKLOG 326) */ soft?: true }

/** One spot of a boss `marks` move: where (x, y), when it takes effect (`at` s into the attack), whether it has. */
export interface Mark { x: number; y: number; at: number; done: boolean }

/**
 * A story prop: data `kind`, `who`, `flag`, `line`; hits counted so far and the hero moves (`Hero.cast`) that already counted;
 * `side` the side the last hit came from (the colour flows back from there); its `state` is 'idle', then 'lit' →
 * 'leave' (statue, freed captive, a pilot climbing down) or 'broken' (lock, the gate's banner pole) or 'used' (seat);
 * in the 训练场 (BACKLOG 49, logic/train.ts) a 'master' stands (玛格 too, by the 'plank' with its 'bottle's: logic/gunYard.ts; 温蒂 and her 'bubble's, `who` their number: logic/wandYard.ts); at the gate (BACKLOG 37, logic/gate.ts) 'folk' stand (the paladins: 'leave'), the letter is 'idle', 'fall' or 'kept'; `t` the time in the seat
 * (a pilot: the height it climbs down from).
 */
export interface PropState { kind: PropKind | 'plan' | 'pilot' | 'folk' | 'pole' | 'letter' | 'master' | 'ona' | 'staff' | 'boon' | 'chest' | 'shade' | 'bottle' | 'plank' | 'bubble' | /** the end of a wall (BACKLOG 317) */ 'wall'; who: string; flag: string; line: string; hits: number; casts: number[]; side: number; t: number;
  /** Lines still to say once the hero is within props.json `sayNear` px (托比, BACKLOG 34). */
  queue?: string[];
  /** 审判庭地牢 (BACKLOG 111): lines said in order when lit (the king), sits on a throne, bound on the scaffold (玛格). */
  lines?: string[]; throne?: boolean; scaffold?: boolean;
  /** 影子孩子 (BACKLOG 163, logic/shadeKid.ts). */
  kid?: KidRun }

export type Actor = Hero | Mon;

/** Anything that deals a hit: the hero, a monster, or a bare `{ team, atk }` (bombs, the boss ring). */
/** `tag`: the boss move (`bossId.moveKey`) a projectile came from, for stats().bossMoves. */
/** `lv` the attacker's level (defense, BACKLOG 62); `mag` a magic attack (a projectile from a `mag` boss move). */
/** `hit`: its 命中 against the hero's evade (BACKLOG 69; a monster's own, else from its level). */
/** `flies`: it can be sent back (BACKLOG 316). */
export interface Attacker { team: number; flies?: true; atk?: number; tag?: string; lv?: number; mag?: boolean; hit?: number }

export interface WaveProj { isProj: true; k: 'wave' | 'gwave'; /** 加特林's from 天降重装's arm (BACKLOG 218): a bolder line */ fat?: true; /** 散弹's balls (BACKLOG 211): harder on whoever is this near where the hero fired (`at`: the kick slides them back meanwhile) */ close?: { within: number; mult: number; heavy: boolean; at: number }; /** 双枪客's kind of bullet (BACKLOG 209), both of them in 双弹舱; `back`: 穿甲弹 with 跳弹, on its way back (BACKLOG 220) */ ammo?: readonly AmmoId[]; back?: true; /** 致命一枪 aimed full (BACKLOG 216): what its kind does is a size bigger */ full?: true; x: number; y: number; z: number; vx: number; face: number; life: number; h: HitSpec & { depth?: number; top?: number; pierce?: boolean; boom?: BlastSpec }; hit: Set<Actor>; t: number; dead?: boolean; src: string; cast: number; /** 剑圣's looks: 裂空波 tall; 剑气斩 by weapon (BACKLOG 93) */ look?: WaveLook; /** skill range factor (BACKLOG 67): depth, height and look */ big?: number; /** 双刀's crossing waves (BACKLOG 93): px/s off the row */ vy?: number; /** 巨剑's 剑气斩 (BACKLOG 93): the share of its travel an elite / a boss is carried (a small monster all of it), and who it carries */ push?: { elite: number; boss: number }; carried?: Set<Mon>; /** 合并的数字 (BACKLOG 126): the source its hits merge under (the 统领's waves) */ merge?: string; /** 黄铜 5 件 (BACKLOG 132): bursts at the first enemy and ends */ burst?: Burst; /** 枪手 (BACKLOG 202): where the shooter stood; the bullet's first step also strikes from there to the muzzle */ from?: number; /** 剑鸣 (BACKLOG 154): the 残光 its damage counts under */ boon?: string; /** one a set or a 史诗 added beside the skill's own (黄铜 5 件's fan, 千刃): never 天洞's last blow (BACKLOG 166b) */ extra?: true }
/** `line` (BACKLOG 87): 剑气斩's thin straight line along the ground. */
/** `ball` (BACKLOG 211): one of 散弹's three with 黄铜 5 件. */
/** `bullet`, `slug` (BACKLOG 202): the 枪手's, the 重弹 a size bigger; `shell` (BACKLOG 205): 加农炮's; `tracer` (BACKLOG 214): 加特林's; `snipe` (BACKLOG 216): 致命一枪's; `six`, `home` (BACKLOG 223): 六响's big one, 回头客's on its way back. */
export type WaveLook = 'tall' | 'line' | 'wide' | 'needle' | 'beam' | 'bullet' | 'slug' | 'shell' | 'ball' | 'tracer' | 'snipe' | 'six' | 'home' | /** 破甲斩's in 宣判 (BACKLOG 336) */ 'sinCut';
/** What can be told of a thrown one as it goes back (`BackProj.bomb`, BACKLOG 316). */
export type BombLook = Pick<BombProj, 'keg' | 'rock' | 'ball'>;
/** A thrown bomb flies for `T` s; a `fuse` bomb (slammed down by an imp) sits on the ground and goes off after `T` s. */
export interface BombProj { isProj: true; k: 'bomb'; x: number; y: number; z: number; vx: number; vy: number; vz: number; tx: number; ty: number; t: number; T: number; atk: number; lv: number; dead?: boolean; fuse?: boolean; A: AttackData; /** who threw it (BACKLOG 316) */ by?: Mon; /** a boss's powder keg (drawn as one), and the move it came from for stats */ keg?: boolean; tag?: string; /** 星骸魔像's thrown rock (BACKLOG 32): drawn as a stone, bursts into grit, not fire */ rock?: boolean; /** 鲍尔's cannonball (BACKLOG 34): drawn as an iron ball */ ball?: boolean; /** 夜魇's ink pool (BACKLOG 110): drawn as ink welling up, splashes ink, not fire */ pool?: boolean }
/** Boss shock ring; `A` is the stomp's data (radius, speed, band, yScale, top, hit). */
export interface RingProj { isProj: true; k: 'ring'; x: number; y: number; r: number; hitHero: boolean; atk: number; lv: number; t: number; dead?: boolean; A: BossAttack; tag: string; /** who sent it (夜潮's lamps, BACKLOG 166) */ owner?: Mon }
/** A 火枪劫匪 bullet (BACKLOG 31): it flies along `lane` (fixed when the gun was aimed) from `x` at `vx` and hits the hero once, only inside the lane. */
export interface ShotProj { isProj: true; k: 'shot'; /** its first step: where its shooter stood (a 传送门 between them and the muzzle takes it, as the line on the floor says; BACKLOG 261) */ from?: number; x: number; y: number; vx: number; lane: Lane; atk: number; lv: number; t: number; A: AttackData; hitHero: boolean; dead?: boolean }
/** A boss `roller` cart (BACKLOG 33): it rolls from `x` at `vx` to `to` along `lane` (fixed when the wind-up started) and hits the hero once, only inside the lane. */
export interface CartProj { isProj: true; k: 'cart'; x: number; y: number; vx: number; to: number; lane: Lane; atk: number; lv: number; t: number; A: BossAttack; tag: string; hitHero: boolean; dead?: boolean }
/** A 星塔傀儡 light orb (BACKLOG 108): a slow magic ball flying along its row from `x` at `vx` to `to`; it hits a hero it touches once and is gone. */
export interface OrbProj { isProj: true; k: 'orb'; /** as ShotProj's */ from?: number; x: number; y: number; z: number; vx: number; to: number; atk: number; lv: number; t: number; A: AttackData; dead?: boolean; /** a boss's (赛勒斯, 你的影子): its move, for stats().bossMoves */ tag?: string }
/** 时之残影's 倒放 (BACKLOG 108): the first strike's box left on the floor (`lane`); `T` s after it the same box strikes again, for `owner`. */
export interface RewindProj { isProj: true; k: 'rewind'; x: number; y: number; face: number; lane: Lane; t: number; T: number; owner: Mon; A: AttackData; dead?: boolean }
/** 审判官's chain (BACKLOG 110): the tip runs from `from` at `vx` along `lane` (the aim band); after a hit it drags the hero `drag` px more toward `owner`. */
export interface ChainProj { isProj: true; k: 'chain'; x: number; from: number; y: number; z: number; vx: number; lane: Lane; owner: Mon; atk: number; lv: number; t: number; A: AttackData & { pullTo?: number }; hitHero: boolean; drag: number; dead?: boolean; /** a boss's chain (维克多, BACKLOG 111): its move, for stats().bossMoves */ tag?: string }
/** The hero's 手雷 (BACKLOG 204, logic/grenade.ts): thrown from (x0, z0) to `land`; `big` its range factor; `down`: it has landed. */
export interface GrenadeProj { isProj: true; k: 'grenade'; x: number; y: number; z: number; x0: number; z0: number; land: number; face: number; t: number; L: LobSpec; cast: number; src: string; big: number; down: boolean; dead?: boolean; /** 巡夜者 5 件's (BACKLOG 211): no more out of it, no bullet sets it off */ small?: true }
/** One of 迫击炮's shells (BACKLOG 214, logic/barrage.ts), the `i`th: out of the tube at (x0, y0), down on (x, y) after `T` s. 天降重装's too (BACKLOG 218): `drop`, a bomb of 地毯轰炸, straight down out of the sky (`big` the last); `at`: the shoulder gun's, over in an arc from `z0` px up at whoever it was sent after. */
export interface MortarProj { isProj: true; k: 'mortar'; x: number; y: number; x0: number; y0: number; face: number; i: number; t: number; T: number; B: BlastSpec; cast: number; src: string; big: number; dead?: boolean; drop?: 'small' | 'big'; at?: Mon; z0?: number; /** 炮匠 3 件's (BACKLOG 221): hopping on in a low arc */ skip?: true }
/** A 刺客's 飞刀 on its way (BACKLOG 282, logic/knives.ts): `from` where it set out, until its first step; as far as `to`; `thrown`: where he stood; `out`: which of the belt's it is. */
export interface KnifeProj { isProj: true; k: 'knife'; x: number; y: number; z: number; face: number; from?: number; thrown: number; to: number; t: number; h: KnifeSpec; src: string; cast: number; out: { left: number; on: Mon | null; own: boolean }; /** his shadow's (影缚, BACKLOG 297): it sticks in nobody */ shade?: true; dead?: boolean }
/** One of the 魔法师's 飞弹 (BACKLOG 247, logic/mage.ts): on its way `dir` (radians on the floor) after `aim`; `from`: where it set out, until its first step; `was`: where it has been, for its tail; `big`: 大飞弹. */
export interface BoltProj { isProj: true; k: 'bolt'; x: number; y: number; z: number; dir: number; from?: number; /** where he stood as it left the 法杖 (天洞's last blow, BACKLOG 270) */ thrown?: number; aim: Mon | null; t: number; h: BoltSpec; src: string; cast: number; big: boolean; /** been through a 传送门 (BACKLOG 261) */ ported?: true; /** one of the two 钟楼 5 件 has made of it: the one up the room or down it (BACKLOG 268) */ half?: -1 | 1; /** 元素师's colour (BACKLOG 252) */ mark?: 'fire' | 'ice' | 'thunder' | null; /** a 旧我's (时空回廊, BACKLOG 265) */ past?: true; was: [number, number, number][]; dead?: boolean }
/** What the three of logic/arcane.ts have in common (BACKLOG 249). */
interface Arcane { isProj: true; x: number; y: number; face: number; t: number; src: string; cast: number; big: number; dead?: boolean; /** 旧我's (BACKLOG 254, logic/past.ts) */ past?: true }
/** 引星's, down `T` s after it was called. */
export interface StarProj extends Arcane { k: 'star'; T: number; S: StarSpec; /** It has landed: only its light is left (the drawing). */ down?: boolean; /** Gathered overhead first (巡夜者 5 件, BACKLOG 256): it falls from there, from `x`, `y`, `p` full (the drawing). */ hung?: { x: number; y: number; p: number } }
/** 引力井: thrown from (`x0`, `y0`); `n` small blows so far. */
export interface PitProj extends Arcane { k: 'pit'; x0: number; y0: number; n: number; P: PitSpec }
/** 空间切割: along `box` in front of where the hero stood; `split`: it has gone off. */
export interface SlitProj extends Arcane { k: 'slit'; z: number; box: Box; L: SlitSpec; split: boolean; /** Through a 传送门 (钟楼 5 件, BACKLOG 268): the two out of the other door. */ via?: Out[] }
/** 火球 (BACKLOG 250, logic/element.ts): from `x0` on along its row; `out`: s since it went off (the floor is scorched a while), null before. */
export interface BallProj extends Arcane { k: 'ball'; ported?: true; half?: -1 | 1; vy?: number; z: number; x0: number; from?: number; B: BallSpec; out: number | null }
/** One of 冰锥's: `vy` px/s across the room; `hit`: whom it has gone through. */
export interface DartProj extends Arcane { k: 'dart'; ported?: true; half?: -1 | 1; /** a piece of 天气房's wall (BACKLOG 266): 跟出来的伤害 under this name */ extra?: string; z: number; x0: number; from?: number; vy: number; D: DartsSpec; hit: Set<object> }
/** 冰墙 (BACKLOG 259, logic/weather.ts), its middle at `x`; `n`: how often it has chilled; `seen`: where each small monster stood last, and on which side of it; `rang`: when and on which row it last stopped something (the drawing). */
export interface WallProj extends Arcane { k: 'wall'; A: WallSpec; n: number; seen: Map<Mon, { x: number; side: number }>; rang?: { at: number; y: number } }
/** 火雨: its middle; `n` of them are down. */
export interface RainProj extends Arcane { k: 'rain'; R: RainSpec; n: number }
/** What an enemy shot into a 传送门, out of the other door (BACKLOG 261, logic/portal.ts): the hero's now. */
export interface BackProj { isProj: true; k: 'back'; x: number; y: number; z: number; x0: number; face: number; vx: number; look: 'orb' | 'shot'; B: PortalSpec['back']; cast: number; t: number; dead?: boolean; /** off a 骑士's shield (BACKLOG 316, logic/gift.ts), not out of a door; a thrown one goes in an arc */ shield?: true; bomb?: BombLook & { T: number; /** the row it comes down on */ ty: number; vz: number; zone: AttackData } }
/** 箭雨 (BACKLOG 285, logic/traps.ts): its middle; `from`: where he stood; `n` of them are down. */
export interface ArrowsProj extends Arcane { k: 'arrows'; /** his shadow's (影缚, BACKLOG 297): they stick in nobody */ shade?: true; from: number; R: RainOfSpec; n: number; /** which of them struck somebody (the drawing) */ on: Set<number> }
export type Proj = ArrowsProj | KnifeProj | BackProj | WallProj | RainProj | BallProj | DartProj | StarProj | PitProj | SlitProj | BoltProj | MortarProj | GrenadeProj | WaveProj | BombProj | RingProj | ShotProj | CartProj | OrbProj | RewindProj | ChainProj;

export interface Item { isItem: true; k: 'gold' | 'hp' | 'mp' | 'eq'; v: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; w: number; got?: boolean; batch?: number; shown?: boolean } // batch / shown: 掉落演出 (logic/dropShow.ts)

interface PartBase extends Pos { life: number; max: number; col: string }
/** `fl` the height it lands and bounces at (玛格's chain on the 刑台's deck, SPEC M5 1d); the floor otherwise. */
export interface Mote extends PartBase { t: 'spark' | 'dust' | 'ember' | 'smoke' | /** a little key of light (钥匙串, render/machines.ts) */ 'key'; vx: number; vy?: number; vz: number; size: number; g?: number; fl?: number }
/** The 枪手's (BACKLOG 206): the fire at a muzzle, `size` px across, gone in two frames; a brass shell turning as it falls. */
export interface GunFx extends PartBase { t: 'muzzle' | 'shell' | 'chip'; face: number; size: number; vx: number; vy?: number; vz: number; g?: number; fl?: number }
export interface ArcFx extends PartBase { t: 'arc'; face: number; r: number; a0: number; a1: number; w: number }
export interface RingFx extends PartBase { t: 'ringfx'; r: number; vr: number }
/** A blood-red bone crack on the ground where 裂骨斩 lands (BACKLOG 46); drawn on the floor layer. */
/** `seam` (断头台, BACKLOG 94): a straight seam across the floor's depth instead of the jagged crack. */
export interface CrackFx extends PartBase { t: 'crack'; face: number; seam?: boolean; /** 重锤's (BACKLOG 318), so long, from `x` on */ len?: number }
/** A pillar of light shooting up from a circle 镇魂斩 blows up (BACKLOG 47); `w` its width at the start. */
export interface PillarFx extends PartBase { t: 'pillar'; w: number; /** height × this (守墓人 2 件's is half, BACKLOG 136) */ tall?: number }
/** 剑圣 (BACKLOG 48): 拔刀术's white-gold line from where the dash started (`x`) to the hero (`x1`), and the gash it leaves on an enemy. */
export interface StreakFx extends PartBase { t: 'streak'; x1: number; /** the glow about it, not star white-gold (致命一枪's kinds of bullet, BACKLOG 216) */ halo?: string }
export interface GashFx extends PartBase { t: 'gash'; face: number; /** 巨剑 a wider gash, 双刀 crossing ones (BACKLOG 93) */ wide?: number; tilt?: number; /** 冷枪's (BACKLOG 212): a shot gone right through */ hole?: true; /** 哑钟's (BACKLOG 257): ripples the shape of a bell */ bell?: true; /** 袖里刀's (BACKLOG 292): a thin cross */ cross?: true; /** 缺口's (BACKLOG 328): the print of a shield's rim */ rim?: true }
/** 星光炮's column of light (BACKLOG 214): from `x` on past the edge of the picture, `h` px high round its middle, `w` px deep on the floor (at `y`). */
export interface BeamFx extends PartBase { t: 'beam'; face: number; h: number; w: number }
export type Part = BeamFx | Mote | GunFx | ArcFx | RingFx | CrackFx | PillarFx | StreakFx | GashFx;

/** `bleed`, `burn`, `poison`: a damage-over-time tick (BACKLOG 45), smaller and in the ailment's colour. */
/** `lvup`: 升级 over the hero (BACKLOG 61). */
export type NumKind = 'lvup' | 'dmg' | 'crit' | 'hurt' | 'heal' | 'mp' | 'gold' | 'note' | 'brk' | 'bleed' | 'burn' | 'poison' | 'pct' | 'cost' | 'transfer' | 'dodge' | 'guard' | 'copy' | 'chain' | 'link' | /** 时停 settled (BACKLOG 254) */ 'settle';
/** Floating number or note; `ref` is the entity it pops from. */
/** `col`: a colour in place of the kind's own ("格挡！" in the branch's colour while awake, SPEC M5 1a). */
/** 合并的数字 (BACKLOG 126): `src` the source it merges under, `n` how many hits, `at` the game time of the last one, `pop` its `t` then. */
/** `gash`: 破绽's 重创 (BACKLOG 145, docs/ART.md 伤害数字 重创): larger, held before it floats, a gash on its left. */
export interface Num extends Pos { v: string; kind: NumKind; t: number; ref: object; col?: string; src?: string; n?: number; at?: number; pop?: number; gash?: true; /** a 背刺 (BACKLOG 287) */ back?: true; /** 还礼 is in it (BACKLOG 316): a size larger */ big?: true }

/** A recorded attack box for the hitbox overlay. */
export interface DbgBox { lo: number; hi: number; y: number; depth: number; z0: number; z1: number; team: number; life: number; max: number }
