// data/sfx.json as a zod schema (BACKLOG 172, SPEC M6 12.; put into the game data by logic/schema.ts): the four volumes and
// every sound effect, each made of a few sweeps of filtered noise and tones. The synthesis is in src/audio.ts.
import { z } from 'zod';
import { num } from './schemaBase';

/** The four volumes (docs/STORY.md 设置): 总音量 over 音乐, 音效 and 环境声, each 0 to `VOL_MAX`. */
export const CHANNELS = ['master', 'music', 'sfx', 'ambient'] as const;
export const VOL_MAX = 10;
export const SFX_NAMES = ['lvup', 'swing', 'heavy', 'brk', 'hit', 'crit', 'hurt', 'jump', 'land', 'skill', 'boom', 'slam', 'coin', 'pick', 'equip', 'clear', 'fail', 'roar', 'ding', 'star', 'bell',
  // BACKLOG 172, docs/ART.md 声音: 夜雾's 30 s and last 10 s, 被吞没, 夜潮 drawn in and let out, 举灯, the 影子孩子, 吊笼, 旧矿灯的铁箱, a panel button
  'fogLow', 'fogTick', 'engulf', 'tideIn', 'tideOut', 'lamp', 'kid', 'cage', 'chest', 'click',
  // BACKLOG 202, docs/ART.md M8 加的音效: a pistol, the 重弹, the 枪托, the cylinder swung out and shut, the trigger on an empty one
  'gun', 'gunHeavy', 'butt', 'cylinder', 'dry',
  // BACKLOG 205: 加农炮, a breath of 火焰喷射器, a machine set down, a 炮台's shot, one falling apart
  'cannon', 'flame', 'windkey', 'turret', 'scrap',
  // BACKLOG 207: the heat at eight tenths, the long hiss of 过热 and 排热冲击
  'whistle', 'steam',
  // BACKLOG 208: 齐射's whistle, a machine wound up
  'rally', 'ratchet',
  // BACKLOG 209: 换弹, a note for each kind of bullet; a 跳弹 off somebody, a 爆裂弹 going off
  'ammoFire', 'ammoGlue', 'ammoBurst', 'ammoPierce', 'ammoBounce', 'ting', 'pop',
  // BACKLOG 214: 加特林 going on and on, 星光炮's light
  'gatling', 'starBeam',
  // BACKLOG 215: a 旋翼蜂's shot, a 铁卫's arms closing (and its fists)
  'bee', 'clamp',
  // BACKLOG 216: 致命一枪
  'snipe',
  // BACKLOG 217: 天降重装's box whistling down, and landing
  'suitFall', 'suitLand',
  // BACKLOG 219: 总动员's pack bursting open, its arcs, 总装巨像's fist
  'muster', 'arc', 'fist',
  // BACKLOG 220: 双弹舱's two guns flung open, its glue going off, the shells of 弹雨 coming down
  'chamber', 'gluePop', 'shells',
  // BACKLOG 247, docs/ART.md M9 加的音效: 飞弹 one and two, 大飞弹; 水晶 a light, full, full by a graze, and taking half a blow; 气浪, 闪现
  'bolt', 'bolt2', 'boltBig', 'crystal', 'crystalFull', 'graze', 'glass', 'gust', 'blink',
  // BACKLOG 249: 引星 coming down and landing, 扫光 (higher up the room, a higher note), 引力井 and its shutting, 空间切割 drawn and split
  'starfall', 'starhit', 'ray', 'pit', 'pitShut', 'slit', 'slitOpen',
  // BACKLOG 250: 火球's bellows, 冰锥's three, a 火蜥蜴 and a 冰狼 called up, its small fire, its bite
  'fireball', 'icicle', 'lizard', 'wolf', 'spit', 'bite',
  // BACKLOG 252: 雷击, 感电 taking its share, 蒸汽, 冻裂, 过载 (each next of a cast a note higher)
  'strike', 'zap', 'reactSteam', 'reactShatter', 'reactOverload',
  // BACKLOG 259: 冰墙 up, and broken; 雷云 gathering, a bolt out of it; 火雨 called, each of it down
  'wall', 'wallBreak', 'cloud', 'cloudZap', 'rain', 'fireDrop',
  // BACKLOG 260: a 雷鸟 called, its dive; a 石魔像 out of the floor, its fists; the lines let go, and whole again
  'bird', 'dive', 'golemUp', 'golemSlam', 'chord', 'chordBack',
  // BACKLOG 253: 替身's line drawn tight, a line sweeping somebody, a 精灵 giving its place up
  'trade', 'pluck', 'partWays',
  // BACKLOG 254: 时停's snap, a second hand while a book is open, the book settled, a 旧我 at his skill
  'halt', 'tick', 'settle', 'past',
  // BACKLOG 261: 传送门 opening, something through it, shut; 逆转 setting off, and there; 时差 laid, and run out
  'portal', 'portalPass', 'portalShut', 'turnBack', 'turned', 'drift', 'driftEnd',
  // BACKLOG 262: 元素轮转 opened, its orbs sent out; 元素天灾 let loose, its hail
  'cycle', 'orbs', 'storm', 'hail',
  // BACKLOG 263: 共鸣核心 opened, its net flares, draws in on somebody
  'resonate', 'netFlare', 'netPull',
  // BACKLOG 264: 星灵 standing up, its hooves, its antlers
  'stag', 'hoof', 'antler',
  // BACKLOG 265: 时空回廊 opened; 终焉时刻: the world stops, and goes on
  'corridor', 'still', 'stillEnd',
  // BACKLOG 257: 哑钟's cracked bell, the one time it sounds
  'knell',
  // BACKLOG 282, docs/ART.md M10 加的音效: a 飞刀 off, stuck, drawn out (one after another, each higher); 快刺 and 反撩, 拧刀; an enemy left staring; 扫腿, 烟雾弹
  'knife', 'stick', 'pull', 'stab', 'twist', 'huh', 'sweep', 'smoke',
  // BACKLOG 284: 影步, a breath drawn in and let out; the 锁链钩's links running out
  'slip', 'chain',
  // BACKLOG 285: 撒沙; a 捕兽夹 pulled open, shut; the bowstring let go
  'sand', 'trapSet', 'trapSnap', 'bow',
  // BACKLOG 287: 影印 left at his feet; back on it
  'imprint', 'leap', /* 缚链 closing, a blow going down it; 影分身 up and gone; 影杀 (BACKLOG 294) */ 'chainTie', 'chainPass', 'decoy', 'decoyOff', 'shadeKill', /* 影缚 torn off the floor; 影葬's lamp blown out, a wave of it (BACKLOG 297) */ 'twin', 'burial', 'burialWave', /* 毒巢's vials broken, a drop of it on somebody; 瘟疫之潮 far off, a wave of it, his fingers ready (BACKLOG 298) */ 'vials', 'drip', 'tide', 'tideWave', 'snapReady', /* 围猎's whistle, a trap up off the floor; 终猎's string drawn to the floor, let go (BACKLOG 299) */ 'huntCall', 'trapLeap', 'lastDraw', 'lastShot', /* 行走圣坛's light up about him; 黎明降临 drawn in, come down (BACKLOG 335) */ 'altar', 'dawnUp', 'dawn', /* 宣判's chains up off the floor, one against another too; 末日审判's hand going up, the blade down (BACKLOG 336) */ 'sentence', 'sinPass', 'doomUp', 'doom', /* 人龙一体: 火花 into his chest; what she was going off; 真龙降临: she grows, her fire (BACKLOG 337) */ 'bodyIn', 'bodyOut', 'dragonUp', 'dragonFire', /* 酸液瓶 broken, 麻痹针 blown, a twitch, a cut of 撕裂 (BACKLOG 295) */ 'acid', 'puff', 'twitch', 'rip',
  // BACKLOG 288: a tick of the poison layers; the snap of his fingers, half a beat later all it settles (`step`: one more for each 异常)
  'ooze', 'fingers', 'settleAll', 'settleOne',
  // BACKLOG 289: the bow drawn full and let go, the whistle after a 标记箭, what sticks in somebody driven in
  'bowBig', 'callOver', 'pin',
  // BACKLOG 296: a 爆炸陷阱 trodden on, gone up; a 营火 lit
  'fuse', 'trapBlast', 'fireLit', 'eyed',
  // BACKLOG 315, docs/ART.md M11 加的音效: 直劈 and 反削; the shield's face; the boots of 冲锋, faster and faster; somebody driven into a wall
  'hew', 'shieldBlow', 'boots', 'ramWall',
  // BACKLOG 316: the strap drawn tight; a blow held off; 完美举盾, upward and long; 还礼, a breath in and a crash lower the more there was; the rim upward
  'shieldUp', 'shieldHold', 'shieldRing', 'giftOut', 'bashUp',
  // BACKLOG 318: a drum as 重锤 lands, the crack running on; a wind for each round of 横扫; the hammer's long note rising, a bell as it is down; a knee on the floor, a note for each beat, three strings cut short
  'maulDown', 'crackRun', 'swath', 'hammerUp', 'hammerDown', 'kneel', 'beat', 'beatOff',
  // BACKLOG 319: a blade stuck in plate and torn out; three chains rattling off, the locks all shut at once; fire out of the shield, a tick of it; a point that turns, and what it stops with
  'sunder', 'chainsOut', 'lockOn', 'breath', 'rushTurn', 'rushEnd',
  // BACKLOG 322: a little lock shut; 长夜 drawn in, a breath the wrong way; the three locks of a full box springing one after another
  'sinShut', 'drawNight', 'boxFull',
  // BACKLOG 323: 化身, 开匣, the iron falling off him again
  'avatar', 'openBox', 'nightGone',
  /** 龙骑士 (BACKLOG 324): she turns into another; a breath before her fire, the fire, her teeth, a leap */ 'shape', 'petIn', 'petFire', 'petBite', 'petLeap', /** a drill (BACKLOG 325): its teeth going round; down into the floor, up out of it */ 'drill', 'digIn', 'digOut', /** his wings (BACKLOG 332): one beat of them, folded to come down */ 'wing', 'swoop', /** her size (BACKLOG 333): a claw, her tail, a foot; her teeth; her own voice, an octave down */ 'beast', 'maw', 'beastRoar', /** 龙威 (BACKLOG 334): the shield's foot in the floor; wings' wind with fire in it; the whirl of it winding up */ 'mightPlant', 'mightGust', 'mightTurn', /** 圣骑士 (BACKLOG 330): light closing over him, struck, broken; a shield's foot in the floor and a low chord; the floor lit, a choir's one breath; a rush of air */ 'wardUp', 'wardHit', 'wardBreak', 'sanctum', 'glow', 'lightRush', /** 惩戒骑士 (BACKLOG 331): a seal struck and fire up out of it; a boot, and the whole hall gives; the blade down */ 'sinFire', 'dread', 'verdict'] as const;
/** Sounds that go on until they are stopped: 三处亮起来. */
export const HELD_NAMES = ['lit'] as const;

const hz = num.positive(), vol = num.positive().max(1), at = num.min(0);
const WAVE = z.enum(['sine', 'square', 'sawtooth', 'triangle']);
/** `noise`: [seconds, filter Hz from, to, loudness]; `at`: seconds after the sound starts. */
export const Noise = z.strictObject({ noise: z.tuple([num.positive(), hz, hz, vol]), filter: z.enum(['bandpass', 'lowpass', 'highpass']), q: num.positive(), at });
/** `tone`: [Hz from, to, seconds, loudness]. */
export const Tone = z.strictObject({ tone: z.tuple([hz, hz, num.positive(), vol]), wave: WAVE, at });
/** `gap`: seconds before the same sound may play again (default the file's `gap`); `rev`: played backwards; `scale`: how much higher the 1st, 2nd, … of a row sounds (举灯). */
const Sound = z.strictObject({ gap: num.min(0).optional(), rev: z.boolean().optional(), scale: z.array(num.positive()).min(1).optional(), parts: z.array(z.union([Noise, Tone])).min(1) });
const level = num.int().min(0).max(VOL_MAX);
/** Goes on: fades in over `in` s, out over `out` s. */
const Held = z.strictObject({ in: num.positive(), out: num.positive(), tones: z.array(z.strictObject({ f: hz, vol, wave: WAVE })).min(1) });
export const SfxData = z.strictObject({
  /** `vol`: the volumes to start with; a volume v is (v / 10) ^ `curve`, the master's × `base`; louder than `knee` the output bends, never past `ceil`. */
  mix: z.strictObject({ vol: z.strictObject({ master: level, music: level, sfx: level, ambient: level }), curve: num.positive(), base: num.positive(), knee: num.positive().max(1), ceil: num.positive().max(1) })
    .refine((m) => m.knee < m.ceil, 'knee 要小于 ceil'),
  gap: num.min(0), /** in the smoke (BACKLOG 282) nothing above this is heard, Hz */ muffle: hz,
  /** 影子学招: the hero's own sound at `pitch` × its pitch, backwards. */
  copy: z.strictObject({ pitch: num.positive() }),
  /** A 旧我's (BACKLOG 254): × these. */ past: z.strictObject({ pitch: num.positive(), vol: num.positive().max(1) }),
  held: z.record(z.enum(HELD_NAMES), Held),
  sounds: z.record(z.enum(SFX_NAMES), Sound),
});
export type SfxData = z.infer<typeof SfxData>;
export type SfxName = (typeof SFX_NAMES)[number];
export type HeldName = (typeof HELD_NAMES)[number];
export type Channel = (typeof CHANNELS)[number];
export type Volumes = Record<Channel, number>;
/** `step`: the nth of a row, from 0 (`scale`); `copy`: 你的影子 doing the hero's; `past`: a 旧我. */
export interface SfxOpts { step?: number; copy?: boolean; past?: boolean }
