// Fixed world constants (not part of the editable game data).

/** Logical screen size in pixels; the canvas is scaled up from this. */
export const VW = 480, VH = 270;
/** Gravity in px/s². */
export const G = 980;
/** Room width and the walkable depth band (y from top to bot). */
export const ROOM = { w: 1040, top: 186, bot: 258 };
/** Fixed simulation step in seconds. */
export const STEP = 1 / 60;

export const TIER_COL = ['#e8e4dc', '#6aa8ff', '#c77dff', '#ff6fb1', '#ffb347'];
export const TIER_NAME = ['普通', '高级', '稀有', '神器', '史诗'];

export type MonKind = 'slime' | 'skeleton' | 'imp' | 'boss';
export const MON_KINDS: MonKind[] = ['slime', 'skeleton', 'imp', 'boss'];
/** Body size plus knockback (km) and launch (lm) multipliers per monster kind. */
export const MON: Record<MonKind, { w: number; h: number; km: number; lm: number }> = {
  slime: { w: 20, h: 14, km: 1.3, lm: 1.15 },
  skeleton: { w: 16, h: 38, km: 1, lm: 1 },
  imp: { w: 14, h: 22, km: 1.25, lm: 1.15 },
  boss: { w: 40, h: 66, km: 0.12, lm: 0 },
};
