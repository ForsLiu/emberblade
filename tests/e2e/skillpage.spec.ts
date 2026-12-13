import { test, expect, type Page, type Locator } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 84 (SPEC M3.6 2.): the skill page on a desktop, a landscape and a portrait phone. Real drags (a long touch then a
// drag on the phones) move 弧光斩 from F to Q and drag 旋刃 out of the bar; in a dungeon the new key (on a phone the button
// on the second page after 翻页) casts it and the old one does nothing; 旋刃 is not on any key. Two characters keep their
// own layouts through switching and a reload. Out of full screen, leaving the page in a dungeon asks first and in 落星镇 it
// does not; on the desktop the real full-screen button calls the keyboard lock (a stand-in records the calls).

// two characters, Lv10 with 黑泥洼 and 旧矿坑 cleared: 挑天斩, 坠星斩, 旋刃, 弧光斩 on A S D F
const flags = { rescued: { hock: true, bruno: true }, cage_broken: false, sat_down: false, invitation: null, seen: [] };
const ONE = { gold: 0, bag: [{ id: 0, lv: 0, fails: 0 }], worn: { weapon: 0 }, cleared: 2, best: '', mute: false, forgot: [], forgotLog: [], started: true, finished: false,
  name: '甲', cls: 'swordsman', branch: null, lv: 2, exp: 0, flags }; // Lv2: no level has taught a skill yet (BACKLOG 85: Lv3 裂骨斩)
const TWO = { ...ONE, name: '乙' };

const bar = (page: Page): Promise<(string | null)[]> => page.evaluate(() => window.__game.save.bar);
const slot = (page: Page, i: number) => page.locator(`#skBar [data-slot="${i}"]`);

async function center(l: Locator): Promise<{ x: number; y: number }> {
  const b = (await l.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
/** A real drag from `from` to `to`: the mouse, or a long touch (longer than `skillbar.hold`) then the finger moving. */
async function drag(page: Page, from: Locator, to: Locator, touch: boolean, shot = ''): Promise<void> {
  const a = await center(from), b = await center(to);
  if (!touch) {
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    expect(await page.evaluate(() => window.__game.dragging())).not.toBeNull();
    await expect(page.locator('#skillTip')).toBeHidden(); // no info box while carrying
    if (shot) await page.screenshot({ path: `${SHOTS}/${shot}.png` });
    await page.mouse.up(); return;
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
  await expect.poll(() => page.evaluate(() => window.__game.dragging()), { timeout: 2000 }).not.toBeNull(); // picked up
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 }] });
  if (shot) await page.screenshot({ path: `${SHOTS}/${shot}.png` });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** From the title: 选择角色 → character `i` → 落星镇. */
async function pick(page: Page, i: number, tap: boolean): Promise<void> {
  await press(page, '#ovTitle button[data-act="new"]', tap);
  await press(page, `#rsCards [data-slot="${i}"] b`, tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}
async function openPage(page: Page, tap: boolean): Promise<void> {
  await press(page, '#ovTown button[data-act="skills"]', tap);
  await expect(page.locator('#ovSkills')).toHaveClass(/show/);
}
async function closePage(page: Page, tap: boolean): Promise<void> {
  await press(page, '#ovSkills button[data-act="panelBack"]', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}
/** The hero ready to cast (full MP, no cooldowns, standing), then the move one moment after. */
const ready = (page: Page) => page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; h.inv = 99; });
const move = (page: Page) => page.evaluate(() => window.__game.hero.mkey as string | null);
const idle = (page: Page) => expect.poll(() => page.evaluate(() => !window.__game.hero.mkey && !window.__game.inp.buf), { timeout: 5000 }).toBe(true);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: the skill page — drag to another slot and out of the bar, two pages on a phone, one layout per character, leaving asks in a fight`, async ({ browser }) => {
    test.setTimeout(120_000);
    const touch = tag !== 'd';
    const { ctx, page } = touch ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, tag + ' ');
    await page.addInitScript(() => { // the keyboard lock stand-in
      const w = window as unknown as { kbLog: string[] }; w.kbLog = [];
      Object.defineProperty(navigator, 'keyboard', { configurable: true, value: { lock: (c?: string[]) => { w.kbLog.push('lock:' + (c ?? []).join(',')); return Promise.resolve(); }, unlock: () => { w.kbLog.push('unlock'); } } });
    });
    await page.goto('./');
    await page.evaluate(([a, b]) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [a, b, null, null, null, null], at: [2, 1, 0, 0, 0, 0], last: 0, mute: false }));
    }, [ONE, TWO]);
    await openGame(page);
    if (touch) await page.touchscreen.tap(5, vp.height - 5); // the first touch turns the touch layout on

    // character 甲: 弧光斩 F → Q, 旋刃 dragged out of the bar
    await pick(page, 0, touch);
    expect((await bar(page)).slice(0, 4)).toEqual(['rise', 'meteor', 'spin', 'arc']);
    await openPage(page, touch);
    await expect(page.locator('#skLine')).toHaveText(touch ? '长按技能，拖进格子。' : '把技能拖进格子，格子之间拖动就换位置。');
    await expect(slot(page, 6)).toHaveText(/Q\s*空/);
    await page.screenshot({ path: `${SHOTS}/${tag}_skillpage.png` });
    await drag(page, slot(page, 3), slot(page, 6), touch, `${tag}_skillpage_drag`);
    await expect.poll(() => bar(page)).toEqual(['rise', 'meteor', 'spin', null, null, null, 'arc', ...Array(7).fill(null)]);
    await drag(page, slot(page, 2), page.locator('#skTitle'), touch);
    await expect.poll(() => bar(page)).toEqual(['rise', 'meteor', null, null, null, null, 'arc', ...Array(7).fill(null)]);
    await page.screenshot({ path: `${SHOTS}/${tag}_skillpage_after.png` });
    await expect(page.locator('#skList li[data-row="spin"]')).toContainText('不在技能栏');
    await expect(page.locator('#skList li[data-row="cleave"]')).toContainText('需要 Lv'); // not learned: greyed with its level
    await closePage(page, touch);

    // character 乙: 挑天斩 A → H (and back: 甲's layout is untouched)
    await press(page, '#ovTown button[data-act="title"]', touch);
    await pick(page, 1, touch);
    expect((await bar(page)).slice(0, 4)).toEqual(['rise', 'meteor', 'spin', 'arc']);
    await openPage(page, touch);
    await drag(page, slot(page, 0), slot(page, 5), touch);
    await expect.poll(() => bar(page)).toEqual([null, 'meteor', 'spin', 'arc', null, 'rise', ...Array(8).fill(null)]);
    await closePage(page, touch);
    await press(page, '#ovTown button[data-act="title"]', touch);
    await pick(page, 0, touch);
    expect(await bar(page)).toEqual(['rise', 'meteor', null, null, null, null, 'arc', ...Array(7).fill(null)]);

    // a reload keeps both
    await page.reload(); await openGame(page);
    if (touch) await page.touchscreen.tap(5, vp.height - 5);
    await pick(page, 1, touch);
    expect((await bar(page))[5]).toBe('rise');
    await press(page, '#ovTown button[data-act="title"]', touch);
    await pick(page, 0, touch);
    expect((await bar(page))[6]).toBe('arc');

    // 落星镇 never asks before leaving
    const asks = () => page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; });
    expect(await asks()).toBe(false);

    // in 黑泥洼: the new slot casts 弧光斩, the old one nothing; 旋刃 is on no key
    await departTo(page, 0, touch);
    await page.waitForTimeout(300);
    if (!touch) {
      await ready(page); await page.keyboard.press('KeyQ'); await expect.poll(() => move(page)).toBe('arc'); await idle(page);
      for (const k of ['KeyF', 'KeyD']) { await ready(page); await page.keyboard.press(k); await page.waitForTimeout(150); expect(await move(page), k).toBeNull(); }
    } else {
      // first page: A S D F G H Ctrl — 挑天斩, 坠星斩 shown; 旋刃 and 弧光斩 not
      await expect(page.locator('.b[data-k="rise"]')).toBeVisible();
      await expect(page.locator('.b[data-p="3"]')).toBeHidden();
      for (const k of ['spin', 'arc']) await expect(page.locator(`.b[data-k="${k}"]`)).toHaveCount(0);
      await page.locator('#bFlip').tap(); // second page: Q W E R T Y Alt
      await expect(page.locator('.b[data-k="arc"]')).toBeVisible();
      await expect(page.locator('.b[data-k="rise"]')).toHaveCount(0);
      await page.screenshot({ path: `${SHOTS}/${tag}_skillpage_page2.png` });
      await ready(page); await page.locator('.b[data-k="arc"]').tap(); await expect.poll(() => move(page)).toBe('arc'); await idle(page);
      await page.locator('#bFlip').tap();
      await expect(page.locator('.b[data-k="rise"]')).toBeVisible();
    }
    // the skill page opened in the fight pauses it and shows the same layout
    if (!touch) {
      await page.keyboard.press('k');
      await expect(page.locator('#ovSkills')).toHaveClass(/show/);
      expect(await page.evaluate(() => window.__game.game.mode)).toBe('pause');
      await expect(slot(page, 6)).toContainText('弧光');
      await page.keyboard.press('k');
    }

    // in a fight, out of full screen: leaving asks
    expect(await asks()).toBe(true);
    if (!touch) { // the real full-screen button: the keyboard lock is called, and leaving no longer asks
      await page.click('#tools button[data-act="fs"]');
      await expect.poll(() => page.evaluate(() => (window as unknown as { kbLog: string[] }).kbLog.join('|'))).toContain('lock:');
      const log = await page.evaluate(() => (window as unknown as { kbLog: string[] }).kbLog[0]);
      for (const c of ['KeyW', 'KeyT', 'KeyN', 'ControlLeft', 'AltLeft']) expect(log).toContain(c);
      expect(await asks()).toBe(false);
      await page.click('#tools button[data-act="fs"]');
      await expect.poll(() => page.evaluate(() => (window as unknown as { kbLog: string[] }).kbLog)).toContain('unlock');
    }
    // the real thing: closing the page brings up the browser's leave dialog
    const dlg = new Promise<string>((res) => page.once('dialog', (d) => { res(d.type()); void d.accept(); }));
    await page.close({ runBeforeUnload: true });
    expect(await dlg).toBe('beforeunload');
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
