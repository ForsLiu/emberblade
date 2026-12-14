import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 37: 镇门「请帖」. The first clear of 黄铜大厅 → 结算 → the real 回落星镇 button leads out of the town gate, not
// to the menu: no monsters, the townsfolk inside the gate, 雷纳德 and four paladins outside, the banner pole between.
// Desktop (all eight lit): walk up with real keys, the letter / 玛格 / 布鲁诺 / 皮普 speak, three real attacks cut the letter
// down. Landscape (four lit): half the townsfolk turn away and 玛格 stays silent; a real jump (touch button) under the
// letter keeps it. Then 雷纳德's goodbye, the paladins walk off, 第一章结尾 with the number of people lit, the credits,
// the title; the save is finished with the choice made.

const EIGHT = ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby'];
const st = (page: Page) => page.evaluate(() => window.__game.state());
const bubbleKey = (page: Page) => page.evaluate(() => window.__game.state().bubble?.key ?? null);

/** Waits until line `key` is the bubble on screen; records every key seen on the way. */
async function waitLine(page: Page, key: string, seen: string[], timeout = 20000): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const k = await bubbleKey(page);
    if (k && seen[seen.length - 1] !== k) seen.push(k);
    if (k === key) return;
    await page.waitForTimeout(50);
  }
  throw new Error(`no ${key}; seen ${seen.join(', ')}`);
}

async function toGate(page: Page, lit: string[], tap: boolean): Promise<void> {
  await openGame(page);
  await press(page, '#ovTitle button[data-act="new"]', tap);
  await press(page, '#rsCards [data-new]', tap);
  await press(page, '#ovName button[data-act="nameOk"]', tap);
  await press(page, '#ovClass button[data-act="classOk"]', tap);
  for (let n = 0; n < 3; n++) await press(page, '#ovStory', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  // M3 (BACKLOG 49): a save that reaches the gate has picked a master (else 玛格 keeps sending it to the 训练场)
  await page.evaluate((r) => { const G = window.__game; G.save.cleared = 4; G.save.lv = 17; G.save.branch = 'blood'; G.flags({ rescued: Object.fromEntries(r.map((w) => [w, true])) }); }, lit);
  await departTo(page, 4, tap);
  // the fight itself is skipped: boss room, past its last wave, the auto-fight walks out through the door
  await page.evaluate(() => { const G = window.__game; G.room(99); G.wave(99); G.auto(true); });
  await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 20_000 }).toBe('result');
  await page.evaluate(() => window.__game.auto(false));
  await expect(page.locator('#rNext')).toHaveText('回落星镇');
  await press(page, '#rNext', tap);
  await expect.poll(() => page.evaluate(() => !!window.__game.state().gate)).toBe(true);
  await expect(page.locator('#ovTown')).not.toHaveClass(/show/);
}

/** After the choice: goodbye, the paladins walk off, 第一章结尾 (n people lit), the credits, the title. */
async function ending(page: Page, tag: string, n: number, seen: string[], tap: boolean): Promise<void> {
  await waitLine(page, 'gate.bye', seen);
  await expect.poll(async () => (await st(page)).gate?.folk.find((f: any) => f.who === 'paladin')?.state, { timeout: 5000 }).toBe('leave');
  await page.screenshot({ path: `${SHOTS}/${tag}_gate_leave.png` });
  await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 30_000 });
  await expect(page.locator('#sLine')).toHaveText(`那一夜，落星镇亮起了${n}盏灯。`);
  expect((await st(page)).backdrop).toBe('sky');
  await page.screenshot({ path: `${SHOTS}/${tag}_chapter_end.png` });
  await press(page, '#ovStory', tap);
  await expect(page.locator('#sLine')).toHaveText('第一章《落星边境》· 完');
  await press(page, '#ovStory', tap);
  await expect(page.locator('#crTitle')).toHaveText('制作人员名单');
  expect(await page.evaluate(() => window.__game.save.finished)).toBe(true);
  await press(page, '#ovCredits button[data-act="title"]', tap);
  await expect(page.locator('#ovTitle')).toHaveClass(/show/);
}

test('d: eight lit — the town speaks up, three real attacks cut the letter down', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page);
  await toGate(page, EIGHT, false);
  const seen: string[] = [];
  await waitLine(page, 'gate.reynard', seen);
  const g0 = (await st(page)).gate;
  expect(g0.folk.filter((f: any) => f.who !== 'reynard' && f.who !== 'paladin').map((f: any) => f.who).sort()).toEqual(['mag', 'pip', ...EIGHT].sort());
  expect(g0.folk.filter((f: any) => f.who === 'paladin')).toHaveLength(4);
  expect(g0.folk.every((f: any) => (f.who === 'reynard' || f.who === 'paladin') ? f.face === -1 : f.face === 1)).toBe(true);
  expect((await st(page)).monsters).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/d_gate_start.png` });
  // walk up to the pole: the letter, then the town
  await walkTo(page, g0.pole.x - 30, g0.pole.y);
  await waitLine(page, 'gate.letter', seen);
  await page.screenshot({ path: `${SHOTS}/d_gate_letter.png` });
  // near the pole the letter gives a little shake every 1.5 s (BACKLOG 54)
  await expect.poll(async () => Math.abs((await st(page)).gate.letter.wobble), { timeout: 3000, intervals: [20] }).toBeGreaterThan(1);
  await page.screenshot({ path: `${SHOTS}/d_gate_wobble.png` });
  await waitLine(page, 'gate.mag', seen);
  expect((await st(page)).bubble.text).toBe('诺瓦的事，诺瓦自己定。');
  await page.screenshot({ path: `${SHOTS}/d_gate_mag.png` });
  await waitLine(page, 'gate.bruno', seen);
  await waitLine(page, 'gate.pip', seen);
  expect(seen).toEqual(['gate.reynard', 'gate.letter', 'gate.mag', 'gate.bruno', 'gate.pip']);
  // three real attacks, one at a time
  await page.evaluate(() => { window.__game.hero.face = 1; });
  for (let i = 0; i < 6 && (await st(page)).gate.pole.state !== 'broken'; i++) {
    await page.keyboard.press('KeyX');
    await expect.poll(() => page.evaluate(() => window.__game.hero.state), { timeout: 3000 }).not.toBe('move');
    await page.waitForTimeout(120);
  }
  await expect.poll(async () => (await st(page)).gate.choice).toBe('cut');
  expect((await st(page)).gate.pole.hits).toBe(3);
  expect((await st(page)).flags.invitation).toBe('cut');
  await waitLine(page, 'gate.cut', seen);
  await page.screenshot({ path: `${SHOTS}/d_gate_cut.png` });
  await ending(page, 'd', 8, seen, false);
  expect(seen.slice(-2)).toEqual(['gate.cut', 'gate.bye']);
  expect(await page.evaluate(() => window.__game.save.flags.invitation)).toBe('cut');
  expect(errors).toEqual([]);
  await ctx.close();
});

test('m_land: four lit — half turn away, a real jump keeps the letter', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.landscape);
  const errors = collectErrors(page);
  const four = ['hock', 'bruno', 'tilly', 'harold'];
  await toGate(page, four, true);
  const seen: string[] = [];
  await waitLine(page, 'gate.reynard', seen);
  const g0 = (await st(page)).gate, town = g0.folk.filter((f: any) => f.who !== 'reynard' && f.who !== 'paladin');
  expect(town).toHaveLength(6);
  expect(town.filter((f: any) => f.face === -1)).toHaveLength(3);
  expect(town.find((f: any) => f.who === 'pip').face).toBe(1);
  await page.screenshot({ path: `${SHOTS}/m_land_gate_start.png` });
  await walkTo(page, g0.letter.x, g0.letter.y, 4);
  await waitLine(page, 'gate.letter', seen);
  await waitLine(page, 'gate.pip', seen);
  expect(seen).toEqual(['gate.reynard', 'gate.letter', 'gate.pip']);
  await page.screenshot({ path: `${SHOTS}/m_land_gate_pip.png` });
  // the paladins and 雷纳德 are clear of the touch buttons (BACKLOG 54) once the camera is back on the hero (while a
  // townsperson speaks it turns to them, playtest 37)
  await expect.poll(async () => (await st(page)).bubble, { timeout: 15000 }).toBeNull();
  await expect.poll(async () => { const a = await page.evaluate(() => window.__game.game.camX); await page.waitForTimeout(100); return Math.abs(a - await page.evaluate(() => window.__game.game.camX)); }, { timeout: 5000 }).toBeLessThan(0.5);
  await page.screenshot({ path: `${SHOTS}/m_land_gate_knights.png` });
  const hidden = await page.evaluate(() => {
    const G = window.__game, v = G.view, cam = G.game.camX, btns = [...document.querySelectorAll('.b')].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0);
    return G.ents.filter((e: any) => e.prop?.who === 'paladin' || e.prop?.who === 'reynard').filter((e: any) => {
      const l = v.left + (e.x - e.w / 2 - cam - v.x0) * v.css, r = v.left + (e.x + e.w / 2 - cam - v.x0) * v.css, t = v.topPx + (v.top + e.y - e.h) * v.css, b = v.topPx + (v.top + e.y) * v.css;
      return btns.some((q) => q.left < r && q.right > l && q.top < b && q.bottom > t);
    }).length;
  });
  expect(hidden).toBe(0);
  // the real jump button, right under the letter
  await page.tap('.b[data-a="jump"]');
  await expect.poll(async () => (await st(page)).gate.choice, { timeout: 3000 }).toBe('kept');
  expect((await st(page)).gate.letter.state).toBe('kept');
  expect((await st(page)).gate.pole.state).toBe('idle');
  await waitLine(page, 'gate.kept', seen);
  await page.screenshot({ path: `${SHOTS}/m_land_gate_kept.png` });
  await ending(page, 'm_land', 4, seen, true);
  expect(seen.slice(-2)).toEqual(['gate.kept', 'gate.bye']);
  expect(await page.evaluate(() => window.__game.save.flags.invitation)).toBe('kept');
  // 继续 after the chapter: 落星镇, 玛格 points to 王道关 (town.ch2: with a master and 王道关 in the data, BACKLOG 107)
  await press(page, '#tCont', true);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.ch2');
  expect(errors).toEqual([]);
  await ctx.close();
});
