import { test, expect, type Page } from '@playwright/test';
import { collectErrors, lentOnBar, newMobilePage, openGame, pickMaster, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 102 (SPEC M4 1.): the skill bar's short names (剑气斩 “气斩”, 饮血突进 “突进”; “剑气” on its own shows nowhere,
// DOM or canvas), the touch cooldown seconds outside the key (clear of every key's name and key label), the landscape
// skill page shows at least 6 rows with 返回 clear of the list, and in a portrait 训练场 a lent skill on the second page
// turns the keys to it while the master is tried and back after. Screenshots: the cooldown keys, 拔刀术's foot ring.

// Lv20 剑圣, chapter 1 done: 剑气斩 and 拔刀术 learned (the canvas bar and the touch keys show “气斩”)
const flags = { rescued: { hock: true, bruno: true, lyra: true, finn: true, grin: true, toby: true, harold: true, buck: true }, cage_broken: true, sat_down: false, invitation: 'cut', seen: [] };
const SAINT = { gold: 0, bag: [{ id: 0, lv: 0, fails: 0 }], worn: { weapon: 0 }, cleared: 5, best: '', mute: false, forgot: [], forgotLog: [], started: true, finished: true,
  name: '甲', cls: 'swordsman', branch: 'saint', lv: 20, exp: 0, flags };

async function load(page: Page, save: object, touch: boolean, vp: { height: number }): Promise<void> {
  await page.goto('./');
  await page.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [a, null, null, null, null, null], at: [2, 0, 0, 0, 0, 0], last: 0, mute: false }));
  }, save);
  await openGame(page);
  if (touch) await page.touchscreen.tap(5, vp.height - 5); // the first touch turns the touch layout on
  await press(page, '#ovTitle button[data-act="new"]', touch);
  await press(page, '#rsCards [data-slot="0"] b', touch);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

type Box = { x: number; y: number; width: number; height: number };
const meets = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Every canvas fillText this frame onwards (the HUD and the bubbles write through it). */
const watchCanvas = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { canvasText: Set<string> }; w.canvasText = new Set();
  const f = CanvasRenderingContext2D.prototype.fillText;
  // BACKLOG 121: each text's box in canvas px with the time it was drawn (the desktop skill bar is drawn on the canvas)
  const v = window as unknown as { canvasBoxes: { t: string; at: number; x0: number; x1: number; y0: number; y1: number }[] }; v.canvasBoxes = [];
  CanvasRenderingContext2D.prototype.fillText = function (t: string, ...r: [number, number, number?]) {
    w.canvasText.add(String(t));
    const m = this.measureText(String(t)), [x, y] = r, wd = m.width, x0 = this.textAlign === 'center' ? x - wd / 2 : this.textAlign === 'right' || this.textAlign === 'end' ? x - wd : x;
    v.canvasBoxes.push({ t: String(t), at: performance.now(), x0, x1: x0 + wd, y0: y - m.actualBoundingBoxAscent, y1: y + m.actualBoundingBoxDescent });
    if (v.canvasBoxes.length > 4000) v.canvasBoxes.splice(0, 2000);
    return f.call(this, t, ...r);
  };
});
/** The text boxes of the last frame drawn (those within 6 ms of the last one). */
const lastFrame = (page: Page) => page.evaluate(() => {
  const b = (window as unknown as { canvasBoxes: { t: string; at: number; x0: number; x1: number; y0: number; y1: number }[] }).canvasBoxes, end = b[b.length - 1].at;
  return b.filter((x) => x.at >= end - 6);
});
/** “剑气” anywhere but inside the full name 剑气斩 (docs/STORY.md 技能栏上的简称). */
const bare = (s: string): boolean => s.replace(/剑气斩/g, '').includes('剑气');

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: short names on the bar, no bare “剑气”, touch cooldown seconds outside the key, the skill page`, async ({ browser }) => {
    test.setTimeout(120_000);
    const touch = tag !== 'd';
    const { ctx, page } = touch ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, tag + ' ');
    await watchCanvas(page);
    await load(page, SAINT, touch, vp);
    expect(await page.evaluate(() => window.__game.barName('slash'))).toBe('气斩');
    expect(await page.evaluate(() => window.__game.barName('bloodRush'))).toBe('突进');
    expect(await page.evaluate(() => window.__game.barName('spin'))).toBe('旋刃');

    // the skill page: “气斩” in its slot; landscape: at least 6 list rows in view and 返回 clear of the list
    await press(page, '#ovTown button[data-act="skills"]', touch);
    await expect(page.locator('#ovSkills')).toHaveClass(/show/);
    const slashSlot = page.locator('#skBar [data-drag="slash"] span');
    await expect(slashSlot).toHaveText('气斩');
    const pageText = await page.locator('#ovSkills').innerText();
    expect(bare(pageText), pageText).toBe(false);
    await page.screenshot({ path: `${SHOTS}/${tag}_102_skillpage.png` });
    const grid = (await page.locator('#ovSkills .skGrid').boundingBox())!, back = (await page.locator('#ovSkills button[data-act="panelBack"]').boundingBox())!;
    expect(meets(grid, back), `返回 ${JSON.stringify(back)} over the list ${JSON.stringify(grid)}`).toBe(false);
    const rows = await page.locator('#skList li').evaluateAll((ls, g) => ls.filter((l) => { const r = l.getBoundingClientRect(); return r.height > 0 && r.top >= g.y - 0.5 && r.bottom <= g.y + g.height + 0.5; }).length, grid);
    if (tag === 'l') expect(rows, 'list rows in view').toBeGreaterThanOrEqual(6);
    await press(page, '#ovSkills button[data-act="panelBack"]', touch);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // a fight: 剑气斩 and 拔刀术 cooling down
    await page.evaluate(() => window.__game.goto('play', 0));
    await expect.poll(() => page.evaluate(() => window.__game.state().mode)).toBe('play');
    await page.evaluate(() => { const G = window.__game; G.state(); G.hero.inv = 99; G.hero.cds.slash = 3.5; G.hero.cds.draw = 2.5; G.hero.cds.spin = 5; });
    await page.waitForTimeout(300);
    if (touch) {
      const keys = page.locator('#btns .b[data-k]');
      const n = await keys.count(); expect(n).toBeGreaterThan(0);
      const names: Box[] = [];
      for (let i = 0; i < n; i++) names.push((await keys.nth(i).locator('.t').boundingBox())!);
      for (const k of ['slash', 'draw', 'spin']) {
        const b = page.locator(`#btns .b[data-k="${k}"]`); if (!(await b.count())) continue;
        await expect(b.locator('.n')).not.toHaveText('');
        await expect(b.locator('.t')).toContainText(await page.evaluate((x) => window.__game.barName(x), k));
        const nb = (await b.locator('.n').boundingBox())!;
        for (const t of names) expect(meets(nb, t), `${k}'s seconds ${JSON.stringify(nb)} over a name ${JSON.stringify(t)}`).toBe(false);
      }
      expect(bare(await page.locator('#btns').innerText())).toBe(false);
    }
    await page.screenshot({ path: `${SHOTS}/${tag}_102_cooldown.png` });
    if (!touch) {
      // SPEC M4 验收 (BACKLOG 121): on the desktop bar each cooldown number's box meets no other text (the skill's name, its key)
      // the numbers and the boxes from the same frame: frozen first, then one more frame drawn (no 0.5 s tick in between)
      await page.evaluate(() => { window.__game.game.frozen = true; });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const hk = await page.evaluate(() => window.__game.hudKeys) as Record<string, { cd: string }>;
      const frame = await lastFrame(page);
      for (const k of ['slash', 'draw', 'spin']) {
        const cd = hk[k]?.cd; expect(cd, `${k} cooling down`).toBeTruthy();
        const nm = await page.evaluate((x) => window.__game.barName(x), k);
        const mine = frame.filter((b) => b.t === cd); expect(mine.length, `${k}: ${cd} drawn`).toBeGreaterThan(0);
        expect(frame.some((b) => b.t === nm), `${k}: name ${nm} drawn`).toBe(true);
        for (const c of mine) for (const o of frame) {
          if (o === c || o.t === cd) continue;
          const hit = c.x0 < o.x1 && o.x0 < c.x1 && c.y0 < o.y1 && o.y0 < c.y1;
          expect(hit, `${k}'s seconds ${cd} ${JSON.stringify(c)} over “${o.t}” ${JSON.stringify(o)}`).toBe(false);
        }
      }
      await page.evaluate(() => { window.__game.game.frozen = false; });
    }
    if (!touch) {
      // 拔刀术's ring at the feet (docs/ART.md 拔刀术, M4): held on its real key, mid-charge and full
      const code = await page.evaluate(() => { const G = window.__game, i = G.bar().indexOf('draw'); G.hero.cds.draw = 0; G.hero.mp = G.hero.maxMp; return G.D.skillbar.keys[i][0] as string; });
      await page.keyboard.down(code);
      await expect.poll(() => page.evaluate(() => window.__game.state().charge?.p ?? 0), { timeout: 3000 }).toBeGreaterThan(0.4);
      await page.screenshot({ path: `${SHOTS}/${tag}_102_ring_half.png` });
      await expect.poll(() => page.evaluate(() => window.__game.state().charge?.p ?? 0), { timeout: 3000 }).toBeGreaterThanOrEqual(1);
      await page.screenshot({ path: `${SHOTS}/${tag}_102_ring_full.png` });
      await page.keyboard.up(code);
    }
    const seen = await page.evaluate(() => [...(window as unknown as { canvasText: Set<string> }).canvasText]);
    if (!touch) expect(seen).toContain('气斩');
    expect(seen.filter(bare), 'canvas text').toEqual([]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

const train = (page: Page) => page.evaluate(() => window.__game.state().train);

test('p: trying a master whose skill is on the second page turns the touch keys to it, and back after', async ({ browser }) => {
  test.setTimeout(120_000);
  const vp = VIEWPORTS.portrait, { ctx, page } = await newMobilePage(browser, vp);
  const errors = collectErrors(page, 'p ');
  await openGame(page);
  await page.touchscreen.tap(5, vp.height - 5);
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 3, lv: 13, started: true, branch: null }); G.bar('tidy'); G.goto('town'); });
  await page.tap('#bTrain');
  await expect.poll(async () => !!(await train(page))).toBe(true);
  await expect(page.locator('#bFlipDots')).toHaveText('•');
  const t = await train(page), m = t.masters.find((x: { who: string }) => x.who === 'katherine');
  await walkTo(page, m.x + 10, m.y + 20);
  await expect.poll(async () => (await train(page)).near).toBe('katherine');
  const lent = (await lentOnBar(page))!;
  // the lent skill is on the second page (a Lv13 hero's first page is full)
  expect(await page.evaluate((k) => { const G = window.__game, i = G.bar().indexOf(k); return G.D.skillbar.pages.findIndex((p: number[]) => p.includes(i)); }, lent)).toBe(1);
  await expect(page.locator('#bFlipDots')).toHaveText('••');
  await expect(page.locator(`#btns .b[data-k="${lent}"]`)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/p_102_trial_page2.png` });
  // walking away turns back to the first page
  await walkTo(page, 60, m.y + 20);
  await expect.poll(async () => (await train(page)).near).toBeNull();
  await expect(page.locator('#bFlipDots')).toHaveText('•');
  expect(errors).toEqual([]);
  await ctx.close();
});

test('d: after 拜师 the master speaking off the view: the bubble at that edge, an arrow out and their likeness; the card clear of the bar', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, started: true, branch: null }); G.bar('tidy'); G.goto('town'); });
  await page.click('#bTrain');
  await pickMaster(page, 'blood', false, '', 'town', async () => {
    // 乌尔夫 is far left of the door: his 拜师 line keeps to the left edge
    const b = await page.evaluate(() => window.__game.state().bubble);
    expect(b?.who).toBe('ulf'); expect(b?.side).toBe(-1);
    const v = await page.evaluate(() => window.__game.view);
    expect(b!.x - v.left).toBeLessThan(40 * v.css);
    await page.screenshot({ path: `${SHOTS}/d_102_bubble_off.png` });
    // the skill card keeps left of the skill bar (M3.6 playtest: its right edge touched the bar)
    const card = await page.evaluate(() => window.__game.cardRect()), keys = await page.evaluate(() => window.__game.keyRects) as Record<string, { x: number; y: number; w: number; h: number }>;
    expect(card).not.toBeNull();
    const cb = { x: card!.x, y: card!.y, width: card!.w, height: card!.h };
    for (const r of Object.values(keys)) expect(meets(cb, { x: r.x, y: r.y, width: r.w, height: r.h }), JSON.stringify([cb, r])).toBe(false);
  });
  expect(errors).toEqual([]);
  await ctx.close();
});
