// What a skill key shows (BACKLOG 76): the cooldown number and the HP a skill paid in HP costs. The desktop skill bar
// (render/hud.ts) and the touch skill buttons (ui/controls.ts) both read these, so they never differ.

/** Cooldown left as shown on a key: whole seconds rounded up from 1 s, below that one decimal rounded down (0.9 … 0.1); '' when ready. */
export function cdText(cd: number): string {
  if (!(cd > 0)) return '';
  if (cd >= 1) return String(Math.ceil(cd));
  return (Math.max(1, Math.floor(cd * 10 + 1e-9)) / 10).toFixed(1);
}
