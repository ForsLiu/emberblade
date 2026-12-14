import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 101 (SPEC M4 1.): 剑圣's 换剑 in the 修炼场 (`?dev&dojo&branch=saint`).
// Desktop, real keys, as reports/M3.6-剑士新设计.md tried it: X X X, 换剑 in the third swing's recovery, then a select key
// 0 to 300 ms later — 32 times, every one the weapon chosen and no skill cast by the select key.
// Phones (landscape and portrait): the four tap targets of the panel and the 翻页 key are at least 44×44 CSS px, the four
// do not overlap, and tapping a cell's middle or its edges picks that cell's weapon.

const open = (page: Page, tag: string) => page.goto('./?dev&dojo&branch=saint').then(() => page.waitForFunction(() => !!window.__game?.game.dojo)).then(() => page.evaluate(() => {
  window.__game.dojo.set({ lv: 20 }); window.__game.dojo.set({ hero: { infMp: true } });
  const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x - 260; h.y = p.y; h.face = 1; // well away from the post: no hit-stop
})).then(() => tag);
/** Uses of every skill but 换剑 so far. */
const otherSkills = (page: Page) => page.evaluate(() => { const G = window.__game, m = G.stats().moves as Record<string, { uses: number }>; return Object.entries(m).filter(([k]) => k in G.D.skills && k !== 'swap').reduce((n, [, v]) => n + v.uses, 0); });
const rectOf = (page: Page, sel: string) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
const overlap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;

test('d: 换剑 in the recovery of X X X, a select key 0–300 ms later: 32 of 32 picked, no skill cast', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await open(page, 'd');
  const swapCode = await page.evaluate(() => { const G = window.__game; return G.D.skillbar.keys[G.bar().indexOf('swap')][0] as string; });
  const codes: [string, string][] = [['KeyA', 'tachi'], ['KeyS', 'dual'], ['KeyD', 'light'], ['KeyW', 'great']]; // each differs from the one before
  const skills0 = await otherSkills(page);
  for (let i = 0; i < 32; i++) {
    const [code, want] = codes[i % 4], delay = (Math.floor(i / 4) % 4) * 100;
    await page.waitForFunction(() => { const h = window.__game.hero; return !h.move && (h.cds.swap ?? 0) === 0; });
    await page.evaluate(() => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x - 260; h.y = p.y; h.face = 1; });
    // X held: 横斩 → 回斩 → 重劈; let go once the third swing starts, then wait for its recovery (after the hit, before the cancel)
    await page.keyboard.down('KeyX');
    await page.waitForFunction(() => window.__game.hero.mkey === 'atk3', undefined, { polling: 'raf' });
    await page.keyboard.up('KeyX');
    await page.waitForFunction(() => { const h = window.__game.hero; return h.mkey === 'atk3' && h.mt > h.move.hits[0].t; }, undefined, { polling: 'raf' });
    await page.keyboard.press(swapCode);
    if (delay) await page.waitForTimeout(delay);
    await page.keyboard.press(code);
    await expect.poll(() => page.evaluate(() => window.__game.state().weapon), { message: `try ${i}: ${code} +${delay} ms` }).toBe(want);
    expect(await page.evaluate(() => window.__game.state().swapOpen)).toBe(false);
    expect(await otherSkills(page), `try ${i}: no skill cast`).toBe(skills0);
  }
  expect((await page.evaluate(() => window.__game.stats().branch)).swaps).toBe(32);
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const [tag, vp] of [['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 换剑 tap targets and 翻页 at least 44×44, apart; a cell's middle and edges pick its weapon`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await open(page, tag);
    // 翻页
    await expect(page.locator('#bFlip')).toBeVisible();
    const flip = await rectOf(page, '#bFlip');
    expect(flip.w).toBeGreaterThanOrEqual(44); expect(flip.h).toBeGreaterThanOrEqual(44);
    const others = await page.locator('#btns .b:not(#bFlip):visible').evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }));
    for (const o of others) expect(overlap(flip, o), '翻页 apart from the other keys').toBe(false);
    const dots0 = await page.locator('#bFlipDots').textContent();
    await page.touchscreen.tap(flip.x + 2, flip.y + flip.h - 2); // a corner of the target, outside the drawn knob
    await expect(page.locator('#bFlipDots'), '翻页 turned the page').not.toHaveText(dots0 ?? '');
    await page.locator('#bFlip').tap();
    await expect(page.locator('#bFlipDots')).toHaveText(dots0 ?? '');

    const ids = ['great', 'tachi', 'dual', 'light'];
    let n = 0;
    for (const id of ['tachi', 'dual', 'light', 'great']) {
      await page.waitForFunction(() => !window.__game.hero.move);
      await page.evaluate(() => { window.__game.hero.cds.swap = 0; });
      await pressSkill(page, 'swap', true);
      await expect.poll(() => page.evaluate(() => window.__game.state().swapOpen)).toBe(true);
      const cells = await page.evaluate(() => window.__game.swapCells());
      const pads = await Promise.all(ids.map((w) => rectOf(page, `#swapPad [data-w="${w}"]`)));
      for (const r of pads) { expect(r.w).toBeGreaterThanOrEqual(44); expect(r.h).toBeGreaterThanOrEqual(44); }
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) expect(overlap(pads[a], pads[b]), `${ids[a]} and ${ids[b]} apart`).toBe(false);
      // every cell's middle and its four edges (1 px in) hit that cell's own target
      for (const c of cells) {
        const e = c.s / 2 - 1, pts = [[0, 0], [-e, 0], [e, 0], [0, -e], [0, e], [-e, -e], [e, e]];
        for (const [dx, dy] of pts) {
          const hit = await page.evaluate(([x, y]) => (document.elementFromPoint(x, y) as HTMLElement | null)?.dataset.w ?? null, [c.x + dx, c.y + dy]);
          expect(hit, `${c.id} at ${dx.toFixed(0)},${dy.toFixed(0)}`).toBe(c.id);
        }
      }
      if (n === 0) await page.screenshot({ path: `${SHOTS}/${tag}_swap101_panel.png` });
      // a real tap: on the edge for two of them, in the middle for the others
      const c = cells.find((x: { id: string }) => x.id === id)!, edge = n % 2 ? c.s / 2 - 2 : 0;
      await page.touchscreen.tap(c.x + edge, c.y - edge);
      await expect.poll(() => page.evaluate(() => window.__game.state().weapon), { message: `tap ${id}` }).toBe(id);
      n++;
    }
    expect((await page.evaluate(() => window.__game.stats().branch)).swaps).toBe(4);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
