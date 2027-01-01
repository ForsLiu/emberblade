// Fixed world constants (not part of the editable game data).

/** Logical screen size in pixels; the canvas is scaled up from this. */
export const VW = 480, VH = 270;
/** Gravity in px/s². */
export const G = 980;
/** s a monster lies where it fell. */
export const DOWN_TIME = 0.8;
/** Room width and the walkable depth band (y from top to bot). */
export const ROOM = { w: 1040, top: 186, bot: 258 };
/** How close to a wall an actor's centre can get (logic/physics.ts roomX). */
export const ROOM_EDGE = 14;
/** As far right as the hero gets while the door is shut. */
export const DOOR_STOP = ROOM.w - 58;
/** Fixed simulation step in seconds. */
export const STEP = 1 / 60;

/** Tier colors: common, advanced, rare, artifact, epic (docs/ART.md 品级色). */
export const TIER_COL = ['#c8c2b8', '#5aa9ff', '#b26bff', '#ff7ab8', '#ffd23f'];
/** 预警红: ground warnings for enemy attacks only, never on a body (docs/ART.md). */
export const WARN_RED = '#ff4040';
/** The lines of a warning on the darkest floors (观星台, 天洞; BACKLOG 249b): a step brighter. */
export const WARN_LIT = '#ff7070';
/** 暗金: trim, weak spots at rest, the touch-layout pointer to an unseen boss (docs/ART.md). */
export const DARK_GOLD = '#b08d57';
/** 灯火橙: fire, lamps, explosions (docs/ART.md). */
export const LAMP_ORANGE = '#ff8a2a';
/**
 * Status outlines (docs/PILLARS.md 状态提示; combat cues, not part of the palette): super armor flips between red and
 * yellow every ARMOR_FLIP s of game time; invincibility is plain white.
 */
export const ARMOR_RED = '#ff3b2f', ARMOR_YELLOW = '#ffd23f', INV_WHITE = '#ffffff', ARMOR_FLIP = 0.06;

/**
 * 'dummy' is the training post (BACKLOG 24), 'prop' a story prop (BACKLOG 26), 'post' a 修炼场 post (BACKLOG 41, it can
 * hit back): never in a wave, so not in MON_KINDS.
 */
export type MonKind = 'slime' | 'skeleton' | 'imp' | 'bandit' | 'gunner' | 'wolf' | 'clock' | 'golem' | 'bat' | 'gargoyle' | 'guard' | 'construct' | 'echo' | 'inquisitor' | 'wraith' | 'beetle' | 'inkshade' | 'boss' | 'dummy' | 'prop' | 'post';
export const MON_KINDS: MonKind[] = ['slime', 'skeleton', 'imp', 'bandit', 'gunner', 'wolf', 'clock', 'golem', 'bat', 'gargoyle', 'guard', 'construct', 'echo', 'inquisitor', 'wraith', 'beetle', 'inkshade', 'boss'];
/** The kinds in data/monsters.json (every boss is kind 'boss' with its own entry in data/bosses.json). */
export type MobKind = Exclude<MonKind, 'boss' | 'dummy' | 'prop' | 'post'>;
/** Not a foe: the training post and story props never fight, never count for clearing a room and never block anyone. */
export const inert = (k: MonKind | 'hero'): k is 'dummy' | 'prop' => k === 'dummy' || k === 'prop';
/** Kinds with no entry in data/monsters.json besides 'boss': the inert ones and the 修炼场 post (data/dojo.json). */
export const noData = (k: MonKind | 'hero'): k is 'dummy' | 'prop' | 'post' => inert(k) || k === 'post';
/**
 * Knockback (km) and launch (lm) multipliers of the kinds not in data/monsters.json (each small monster has its own `body`,
 * `km`, `lm` there, Q3). A boss's size comes from its data `body`; the training post and story props are never moved.
 */
export const FIXED_KM: Record<'boss' | 'dummy' | 'prop' | 'post', { km: number; lm: number }> = {
  boss: { km: 0.12, lm: 0 },
  /** a 修炼场 post with 浮空倒地 on is moved like a small monster (logic/dojo.ts sets km, lm from its settings) */
  post: { km: 0, lm: 0 },
  dummy: { km: 0, lm: 0 },
  prop: { km: 0, lm: 0 },
};
/** The hero's states of having been struck: staggered, in the air, on the floor, getting up. */
export const STRUCK: readonly string[] = ['hurt', 'air', 'down', 'getup'];
