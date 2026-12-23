import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 182 (docs/ART.md 对话头像): from tests/fixtures/ch3start.json on the three screens: the pictures in 落星镇's bubble, on
// the shop's, the forge's and the well's titles, in 皮普的本子 (the credits': ending167.spec.ts); in a fight the bubble with one stays on the
// screen, off the combo count and the boss's bar, wherever the speaker stands; the boss's big words, the pickup lines and the
// bubble never one over the other. Screenshots `{tag}_182_*`.
type Box = { x: number; y: number; w: number; h: number };
const SAVE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const LINES = JSON.parse(fs.readFileSync('data/story.json', 'utf8')).lines as Record<string, [string, string]>;
const LIT = JSON.parse(fs.readFileSync('data/endings.json', 'utf8')).lamps as string[];
const hit = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const shot = async (page: Page, name: string) => { await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
/** Line `key` over the hero, a boss or someone far below, held still; what is drawn, CSS px. */
const drawn = (page: Page, key: string, over: 'hero' | 'boss' | 'low', x: number, z = 0) => page.evaluate(async ([k, who, text, o, dx, up]) => {
  const G = window.__game, v = G.view, h = G.hero, b = G.game.boss, e = o === 'boss' ? b : h; G.game.frozen = true;
  e.x = Math.round(G.game.camX) + v.x0 + (dx as number); e.z = up;
  G.game.talk = [{ key: k, who, text, ent: e, t: 0.5, dur: 3, ...(o === 'low' ? { low: true } : {}) }];
  await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const c = G.comboBox, bar = G.bossBar, w = G.bannerBox;
  const w2 = G.bossArrow, arrow = w2 && { x: v.left + (w2.x - 8) * v.css, y: v.topPx + (w2.y - 8) * v.css, w: 16 * v.css, h: 16 * v.css };
  return { b: G.state().bubble, arrow, combo: c, bar, words: w && { x: 0, w: innerWidth, y: w.y, h: w.h }, view: { l: v.left, t: v.topPx, r: v.left + v.w * v.css, b: v.topPx + (v.top + 270) * v.css, css: v.css, w: v.w } };
}, [key, LINES[key][0], LINES[key][1], over, x, z] as const);

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'saint'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'blood']] as const) {
  test(`${tag}: 对话头像 in the bubbles, the panels and the book, and the words in a boss's room`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); },
      { ...SAVE, branch, flags: { ...SAVE.flags, rescued: Object.fromEntries(LIT.map((k) => [k, true])) } });
    await openGame(page); await press(page, '#tCont', mobile); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const face = tag === 'p' ? 20 : 24;
    await expect.poll(() => page.evaluate(() => { const b = window.__game.state().bubble; return b ? b.face / window.__game.view.css : 0; })).toBeCloseTo(face, 1);
    await shot(page, `${tag}_182_town`);

    // the panels: a picture by each title
    for (const [act, ov, id, who] of [['shopPanel', '#ovShop', '#shPic', 'tilly'], ['forgePanel', '#ovForge', '#fPic', 'bruno'], ['well', '#ovWell', '#wlPic', 'hock']]) {
      await press(page, `#ovTown button[data-act="${act}"]`, mobile); await expect(page.locator(ov)).toHaveClass(/show/);
      expect(await page.locator(id).evaluate((c: HTMLCanvasElement) => [c.dataset.who, c.width, c.height])).toEqual([who, 24, 24]);
      await shot(page, `${tag}_182_${act}`); await press(page, `${ov} button[data-act="town"]`, mobile);
    }
    await press(page, '#ovTown button[data-act="book"]', mobile); await expect(page.locator('#ovBook')).toHaveClass(/show/);
    expect(await page.locator('#bkLit li canvas').evaluateAll((l) => l.map((c) => (c as HTMLElement).dataset.who))).toEqual(LIT); await shot(page, `${tag}_182_book`);
    expect(await page.locator('#bkLit').evaluate((l) => l.scrollWidth - l.clientWidth), 'the longest name fits its column').toBeLessThanOrEqual(0);
    if (tag !== 'l') expect(await page.locator('#bkLit').evaluate((l) => l.scrollHeight - l.clientHeight), 'all twelve at once').toBeLessThanOrEqual(0);
    await press(page, '#ovBook button[data-act="town"]', mobile);

    // in the fight with 你的影子: "首领来袭", the lines of the room before, "不。"
    await press(page, '#ovTown button[data-act="depart"]', mobile); await page.locator('#dgList button[data-dg="10"]').scrollIntoViewIfNeeded(); await press(page, '#dgList button[data-dg="10"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await page.evaluate(() => { const G = window.__game; G.game.god = true; G.room(2); for (const t of ['获得【稀有】星核钢链坠，放进背包', '有能穿的装备了。']) G.game.msgs.push({ text: t, col: '#efe6d8', t: 0 }); });
    const w0 = await drawn(page, 'hole.no', 'boss', 200);
    expect(w0.words).not.toBeNull(); expect(hit(w0.b, w0.words!)).toBe(false); expect(await page.evaluate(() => window.__game.msgLow), 'the lines wait').toBeNull();
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; if (G.game.banner) G.game.banner.t = 1; for (let i = 0; i < 5; i++) G.nums.push({ x: b.x - 40 + i * 20, y: 222, z: 130 + i * 12, v: '12345', kind: 'dmg', t: 0, ref: null }); });
    await shot(page, `${tag}_182_words`);
    await page.evaluate(() => { const G = window.__game; G.nums.length = 0; G.game.talk = []; G.game.frozen = false; });
    await expect.poll(() => page.evaluate(() => window.__game.msgLow !== null && window.__game.game.msgs.length === 2 && !window.__game.game.banner), { timeout: 5_000 }).toBe(true); // and come up once they are gone
    await expect.poll(() => page.evaluate(() => window.__game.game.boss.state !== 'spawn')).toBe(true);

    // everywhere the speaker may stand, with a combo up: on the screen, off the count, the bar and the lines
    const lim = await page.evaluate(() => window.__game.view.w as number);
    for (const key of ['hole.reply', 'hole.half', 'd6.hand', 'gate.letter', 'm3.morgan']) for (const over of ['hero', 'boss'] as const) for (const x of [6, lim / 2, lim - 30, ...(over === 'boss' ? [-40, lim + 40] : [])]) for (const z of [0, 70]) {
      await page.evaluate(() => { const G = window.__game; G.game.combo = 124; G.game.comboT = 5; });
      const r = await drawn(page, key, over, x, z), b = r.b as Box & { face: number }, at = `${key} ${over} ${x} ${z}: ${JSON.stringify(r)}`;
      expect(b.face / r.view.css, at).toBeCloseTo(face, 1); expect(b.h, at).toBeGreaterThanOrEqual(b.face - 0.01);
      expect(b.x >= r.view.l && b.x + b.w <= r.view.r + 0.5 && b.y >= r.view.t && b.y + b.h <= r.view.b + 0.5, at).toBe(true);
      for (const o of [r.combo, r.bar]) { expect(o, at).not.toBeNull(); expect(hit(b, o), at).toBe(false); }
      if (r.arrow) expect(hit(b, r.arrow), at).toBe(false);
    }
    await page.evaluate(() => { const G = window.__game; G.game.combo = 0; G.game.msgs = []; });
    await drawn(page, 'hole.reply', 'hero', lim / 2); await shot(page, `${tag}_182_hero`);
    await drawn(page, 'hole.half', 'boss', lim + 40); await shot(page, `${tag}_182_away`);
    // a line from below keeps clear of the touch keys
    for (const w of LIT) {
      const r = await drawn(page, 'lamp.' + w, 'low', lim * 0.4);
      const keys = await page.evaluate(() => [...document.querySelectorAll('#btns > *, #joyBase')].map((n) => n.getBoundingClientRect()).filter((q) => q.width).map((q) => ({ x: q.x, y: q.y, w: q.width, h: q.height })));
      expect(r.b.x >= r.view.l && r.b.x + r.b.w <= r.view.r + 0.5 && r.b.y + r.b.h <= r.view.b, JSON.stringify(r)).toBe(true); if (tag === 'l') for (const k of keys) expect(hit(r.b, k), `${w} ${JSON.stringify([r.b, k])}`).toBe(false);
    }
    await shot(page, `${tag}_182_low`);
    expect(errors).toEqual([]); await ctx.close();
  });
}
