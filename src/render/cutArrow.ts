// "The cooldown is shorter now" on a key of the HUD (BACKLOG 273, docs/ART.md 双弹舱): 双弹舱's after a 换弹, 元素轮转's of another colour.
// Next to the ivory frame, which alone said only that something was different.
import { cx, S } from './screen';

const IVORY = '#efe6d8';
const R = (x: number, y: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(x * S, y * S, w * S, h * S); };
/** A small arrow down in the corner of a cell that ends at (`x`, `y`), logical px. */
export function cutArrow(x: number, y: number): void {
  R(x - 6.5, y - 7, 6, 6.5, 'rgba(14,16,36,.9)'); R(x - 4.25, y - 6.5, 1.5, 3, IVORY); for (let i = 0; i < 3; i++) R(x - 6 + i * 0.75, y - 3.75 + i * 0.9, 5 - i * 1.5, 0.95, IVORY);
}
