import { expect, type Page, type BrowserContext } from '@playwright/test';

// The last blow on 你的影子 by hand (SPEC M6 8.; ending166b.spec.ts, fullrun6.spec.ts): real arrow keys or a finger on the
// real joystick up to the spot, then the real attack and jump keys (the touch buttons on a phone).
export type End = 'star' | 'cut' | 'moon';
export const choice = (page: Page) => page.evaluate(() => window.__game.state().choice);

export interface Hand {
  atk: () => Promise<void>;
  jump: () => Promise<void>;
  /** Along the room until the hero is past `x`. */
  walkTo: (x: number) => Promise<void>;
  /** Up or down the floor until the hero is level with `y`. */
  levelWith: (y: number) => Promise<void>;
  /** To the spot of `end` and strikes until it takes the blow. */
  strike: (end: End) => Promise<void>;
}

export async function handOf(ctx: BrowserContext, page: Page, mobile: boolean): Promise<Hand> {
  const cdp = mobile ? await ctx.newCDPSession(page) : null;
  // the finger goes to where the key is: page.tap waits for it to be still for two frames each time, too long between presses on a busy machine
  let key: { x: number; y: number } | null = null;
  const atkKey = async () => { if (!key) { const b = (await page.locator('.b[data-a="atk"]').boundingBox())!; key = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; } return key; };
  const atk = async () => { if (mobile) { const k = await atkKey(); await page.touchscreen.tap(k.x, k.y); } else await page.keyboard.press('KeyX'); };
  const jump = async () => { if (mobile) await page.tap('.b[data-a="jump"]'); else await page.keyboard.press('Space'); };
  /** Holds one way (dx, dy each -1, 0 or 1) while `there` waits. */
  const hold = async (dx: number, dy: number, there: () => Promise<unknown>): Promise<void> => {
    if (!cdp) { const k = dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp'; await page.keyboard.down(k); await there(); await page.keyboard.up(k); return; }
    const [jx, jy] = await page.evaluate(() => { const r = document.getElementById('joy')!.getBoundingClientRect(); return [r.left + r.width * 0.4, r.top + r.height * 0.6]; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jx, y: jy }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: jx + dx * 30, y: jy + dy * 30 }] });
    await there(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const until = (axis: 'x' | 'y', to: number, d: number, near: number) => page.waitForFunction(([k, t, s, n]) => (t - window.__game.hero[k]) * s <= n, [axis, to, d, near] as const, { polling: 'raf', timeout: 15_000 });
  const walkTo = async (x: number): Promise<void> => { const d = await page.evaluate((to) => Math.sign(to - window.__game.hero.x), x); if (d) await hold(d, 0, () => until('x', x, d, 3)); };
  const levelWith = async (y: number): Promise<void> => { const d = await page.evaluate((to) => { const g = to - window.__game.hero.y; return Math.abs(g) <= 4 ? 0 : Math.sign(g); }, y); if (d) await hold(0, d, () => until('y', y, d, 2)); };
  /** The spots, and which way the shadow kneels: the hand and the star hang on that side. */
  const spots = () => page.evaluate(() => { const G = window.__game; return { ...G.state().choice.spots, f: G.game.choice.e.face as number }; });
  /**
   * Stands on side `d` (1 right, -1 left) of `x`, `lo` to `hi` px from it, facing it. A key let go a slow frame late carries the hero
   * past the spot, his back to it (CI, BACKLOG 171): then out and in again, as a player would.
   */
  const approach = async (x: number, d: number, lo: number, hi: number): Promise<void> => {
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(80); // let him stop
      const [off, face] = await page.evaluate(([to, q]) => { const h = window.__game.hero; return [(h.x - to) * q, h.face as number]; }, [x, d] as const);
      if (off >= lo && off <= hi && face === -d) return;
      if (off < hi + 12) await walkTo(x + d * (hi + 25));
      await walkTo(x + d * (lo + (hi - lo) * 0.75));
    }
    throw new Error(`could not stand ${lo} to ${hi} px off ${x}`);
  };
  const strike = async (end: End): Promise<void> => {
    const s = await spots(); await levelWith(s.hollow.y);
    // from the side of the shadow where the room is wide: the hollow from in front of it, the hand and the star from between them and it
    if (end === 'cut') await approach(s.hollow.x, s.f, 6, 50); else if (end === 'moon') await approach(s.hand.x, -s.f, 8, 46); else await approach(s.star.x, -s.f, 0, 22);
    if (end === 'star') {
      await atk(); await page.waitForTimeout(500); expect((await choice(page)).end, 'on the ground the star is out of reach').toBeNull();
      await expect.poll(async () => { await jump(); await page.waitForTimeout(110); await atk(); await page.waitForTimeout(500); return (await choice(page)).end; }, { timeout: 15_000 }).toBe('star');
    } else if (end === 'cut') { // only a heavy blow counts: the attack key held, the chain runs to its third by itself (single presses are too far apart on a busy machine)
      const struck = () => page.waitForFunction(() => window.__game.state().choice?.end === 'cut', undefined, { polling: 'raf', timeout: 15_000 });
      if (!cdp) { await page.keyboard.down('KeyX'); await struck(); await page.keyboard.up('KeyX'); return; }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await atkKey()] });
      await struck(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await expect.poll(async () => { await atk(); return (await choice(page)).end; }, { timeout: 15_000, intervals: [120] }).toBe(end);
  };
  return { atk, jump, walkTo, levelWith, strike };
}
