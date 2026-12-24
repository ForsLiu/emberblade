import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 209: 双枪客 by real keys and fingers, all three screens: made one at 落星镇's 转职 (?dev, on the desktop), then in the 修炼场 the
// five kinds of bullet picked on 换弹's panel one after another (W A S D and the key again; the cells by touch), a shot of each at three posts.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page) => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const st = (page: Page): Promise<{ ammo: string; swapOpen: boolean }> => page.evaluate(() => { const s = window.__game.state(); return { ammo: s.ammo, swapOpen: s.swapOpen }; });
const KINDS = [['glue', 'KeyA', '黏胶弹'], ['burst', 'KeyS', '爆裂弹'], ['pierce', 'KeyD', '穿甲弹'], ['bounce', null, '跳弹'], ['fire', 'ArrowUp', '燃烧弹'] /* 换弹 itself is on W here: W is the middle one, the cell writes ↑ */] as const;

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 双枪客 changes to each kind and fires it`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap);
    if (!tap) {
      await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="gunner"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
      await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true);
      await openGame(page, '?dev'); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await go('#ovTown button[data-act="change"]');
      await expect(page.locator('#chCards [data-branch="pistol"]')).toContainText('贴着脸打，随时换五种子弹'); await page.screenshot({ path: `${SHOTS}/209_${tag}_change.png` });
      await go('#chCards [data-change="pistol"]'); await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('pistol');
    }
    await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
    await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch('pistol'); }); if (!tap) await page.click('#dkToggle');
    // three posts: one in the way, one right behind it, one farther back in another row
    await page.evaluate(() => { const G = window.__game; while (G.ents.filter((e: E) => e.kind === 'post').length < 3) G.dojo.post(); const h = G.hero, p = G.ents.filter((e: E) => e.kind === 'post'); p.forEach((e: E, i: number) => { e.x = 330 + [0, 26, 75][i]; e.y = 224 + [0, 0, -22][i]; }); h.x = 240; h.y = 224; h.face = 1; });
    await shot(page, `h.state === 'idle'`, `209_${tag}_stand`); expect(await page.evaluate(() => window.__game.mag)).toEqual({ lit: 12, n: 12 });
    for (const [id, key, name] of KINDS) {
      await pressSkill(page, 'ammo', tap); await expect.poll(async () => (await st(page)).swapOpen).toBe(true);
      if (id === 'glue') { // the panel, held open for its picture; every cell under its own tap target, none over another
        await page.evaluate(() => { window.__game.game.frozen = true; }); await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/209_${tag}_panel.png` });
        const cells = await page.evaluate(() => window.__game.swapCells()), pads = await page.locator('#swapPad button:visible').evaluateAll((l) => l.map((b) => { const r = b.getBoundingClientRect(); return { id: (b as HTMLElement).dataset.w, x: r.x, y: r.y, w: r.width, h: r.height }; }));
        expect(pads.map((p) => p.id).sort()).toEqual(['bounce', 'burst', 'fire', 'glue', 'pierce']);
        for (const p of pads) { expect(Math.min(p.w, p.h)).toBeGreaterThanOrEqual(44); const c = cells.find((q: E) => q.id === p.id)!; expect(c.x).toBeGreaterThan(p.x); expect(c.x).toBeLessThan(p.x + p.w); expect(c.y).toBeGreaterThan(p.y); expect(c.y).toBeLessThan(p.y + p.h); for (const q of pads) if (q !== p) expect(p.x + p.w <= q.x + 0.5 || q.x + q.w <= p.x + 0.5 || p.y + p.h <= q.y + 0.5 || q.y + q.h <= p.y + 0.5, `${p.id} ${q.id}`).toBe(true); }
        await page.evaluate(() => { window.__game.game.frozen = false; });
      }
      if (tap) await page.locator(`#swapPad [data-w="${id}"]`).tap(); else if (key) await page.keyboard.press(key); else await pressSkill(page, 'ammo', false);
      await expect.poll(async () => (await st(page)).ammo).toBe(id); expect((await st(page)).swapOpen).toBe(false); await expect.poll(() => page.evaluate(() => window.__game.ammoShown)).toBe(name);
      await idle(page); await page.evaluate(() => { const h = window.__game.hero; h.x = 240; h.y = 224; h.face = 1; });
      const before = await page.evaluate(() => window.__game.stats().moves.atk1?.uses ?? 0);
      await (tap ? page.locator('.b[data-a="atk"]').tap() : page.keyboard.press('KeyX')); await shot(page, `(E.stats().moves.atk1?.uses ?? 0) > ${before} && h.mkey === 'atk1' && h.mt > 0.115`, `209_${tag}_${id}_fly`); await page.waitForTimeout(90); await shot(page, 'true', `209_${tag}_${id}_hit`); await idle(page);
    }
    const b = await page.evaluate(() => window.__game.stats().branch); expect(b.ammoSwaps).toBe(5); expect(Object.values(b.ammoT as Record<string, number>).every((t) => t > 0)).toBe(true);
    for (const [k, at] of [['fanfire', 0.4], ['hover', 0.5], ['spinKick', 0.3], ['scatter', 0.12], ['kick', 0.1]] as const) { await page.evaluate(() => { const h = window.__game.hero; h.x = 262; h.face = 1; }); await pressSkill(page, k, tap); await shot(page, `h.mkey === '${k}' && h.mt > ${at}`, `209_${tag}_${k}`); await idle(page); }
    if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="ammo"] .tipName'); await expect(page.locator('#skillTip')).toContainText('两把枪同时装满。'); await page.screenshot({ path: `${SHOTS}/209_${tag}_skills.png` }); }
    expect(errors).toEqual([]); await ctx.close();
  });
}
