// Fixed world constants (not part of the editable game data).

/** Logical screen size in pixels; the canvas is scaled up from this. */
export const VW = 480, VH = 270;
/** Gravity in px/s². */
export const G = 980;
/** Room width and the walkable depth band (y from top to bot). */
export const ROOM = { w: 1040, top: 186, bot: 258 };
/** Fixed simulation step in seconds. */
export const STEP = 1 / 60;

/** Tier colors: common, advanced, rare, artifact, epic (docs/ART.md 品级色). */
export const TIER_COL = ['#c8c2b8', '#5aa9ff', '#b26bff', '#ff7ab8', '#ffd23f'];
/** 预警红: ground warnings for enemy attacks only, never on a body (docs/ART.md). */
export const WARN_RED = '#ff4040';
/** 暗金: trim, weak spots at rest, the touch-layout pointer to an unseen boss (docs/ART.md). */
export const DARK_GOLD = '#b08d57';
/** 灯火橙: fire, lamps, explosions (docs/ART.md). */
export const LAMP_ORANGE = '#ff8a2a';
/**
 * Status outlines (docs/PILLARS.md 状态提示; combat cues, not part of the palette): super armor flips between red and
 * yellow every ARMOR_FLIP s of game time; invincibility is plain white.
 */
export const ARMOR_RED = '#ff3b2f', ARMOR_YELLOW = '#ffd23f', INV_WHITE = '#ffffff', ARMOR_FLIP = 0.06;

/** 'dummy' is the training post (BACKLOG 24), 'prop' a story prop (BACKLOG 26): never in a wave, so not in MON_KINDS. */
export type MonKind = 'slime' | 'skeleton' | 'imp' | 'boss' | 'dummy' | 'prop';
export const MON_KINDS: MonKind[] = ['slime', 'skeleton', 'imp', 'boss'];
/** The kinds in data/monsters.json (every boss is kind 'boss' with its own entry in data/bosses.json). */
export type MobKind = Exclude<MonKind, 'boss' | 'dummy' | 'prop'>;
/** Not a foe: the training post and story props never fight, never count for clearing a room and never block anyone. */
export const inert = (k: MonKind | 'hero'): k is 'dummy' | 'prop' => k === 'dummy' || k === 'prop';
/** Body size plus knockback (km) and launch (lm) multipliers per monster kind (a boss's size comes from its data `body`). */
export const MON: Record<MonKind, { w: number; h: number; km: number; lm: number }> = {
  slime: { w: 20, h: 14, km: 1.3, lm: 1.15 },
  skeleton: { w: 16, h: 38, km: 1, lm: 1 },
  imp: { w: 14, h: 22, km: 1.25, lm: 1.15 },
  boss: { w: 40, h: 66, km: 0.12, lm: 0 },
  /** Size comes from data/absorb.json (`dummy`); it is never knocked back or launched. */
  dummy: { w: 0, h: 0, km: 0, lm: 0 },
  /** Size comes from data/props.json; never knocked back or launched. */
  prop: { w: 0, h: 0, km: 0, lm: 0 },
};
