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
  const atk = async () => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('KeyX'); };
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
  const spots = () => page.evaluate(() => { const G = window.__game; return { ...G.state().choice.spots, f: G.game.choice.e.face as number, side: Math.sign(G.hero.x - G.game.choice.e.x) || 1 }; });
  const strike = async (end: End): Promise<void> => {
    const s = await spots(); await levelWith(s.hollow.y);
    if (end === 'cut') { if (s.side === s.f) await walkTo(s.hollow.x + s.f * 60); await walkTo(s.hollow.x + s.side * 34); if ((await page.evaluate(() => window.__game.hero.face)) === s.side) await walkTo(s.hollow.x + s.side * 30); }
    else if (end === 'star') { if (s.side === s.f && await page.evaluate(([x, f]) => (window.__game.hero.x - x) * f > -12, [s.star.x, s.f] as const)) await walkTo(s.star.x - s.f * 40); await walkTo(s.star.x - s.f * 12); }
    else { if (await page.evaluate(([x, f]) => (window.__game.hero.x - x) * f > -28, [s.hand.x, s.f] as const)) await walkTo(s.hand.x - s.f * 50); await walkTo(s.hand.x - s.f * 28); }
    if (end === 'star') {
      await atk(); await page.waitForTimeout(500); expect((await choice(page)).end, 'on the ground the star is out of reach').toBeNull();
      await expect.poll(async () => { await jump(); await page.waitForTimeout(110); await atk(); await page.waitForTimeout(500); return (await choice(page)).end; }, { timeout: 15_000 }).toBe('star');
    } else if (end === 'cut') { // only a heavy blow counts: the attack key held, the chain runs to its third by itself (single presses are too far apart on a busy machine)
      const struck = () => page.waitForFunction(() => window.__game.state().choice?.end === 'cut', undefined, { polling: 'raf', timeout: 15_000 });
      if (!cdp) { await page.keyboard.down('KeyX'); await struck(); await page.keyboard.up('KeyX'); return; }
      const b = (await page.locator('.b[data-a="atk"]').boundingBox())!;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
      await struck(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await expect.poll(async () => { await atk(); return (await choice(page)).end; }, { timeout: 15_000, intervals: [120] }).toBe(end);
  };
  return { atk, jump, walkTo, levelWith, strike };
}
