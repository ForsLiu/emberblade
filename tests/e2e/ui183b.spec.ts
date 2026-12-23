import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 183b (docs/ART.md 界面, M6 183b): on the three screens the title's words clear of the hero, the wall and the keys of a
// portrait phone, the level a grown piece counts as, the skill info off the skill bar, a key over 天洞's light
// stepping back; on desktop whose name stands over a bubble at the panel's edge, which keeps its place; a gamepad's focus corners, its group of slots and LB / RB.
// What the camera does and how words break: tests/unit/ui183b.test.ts. Screenshots `{d,l,p}_183b_*.png`.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const store = async (page: Page, extra: object = {}): Promise<void> => {
  await page.goto('./'); await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, ...extra }); await openGame(page);
};
type R = { x: number; y: number; width: number; height: number };
const meets = (a: R, b: R): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const box = async (page: Page, sel: string): Promise<R> => (await page.locator(sel).boundingBox())!;

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: title, panels, the light under the keys`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), shot = (n: string) => page.screenshot({ path: `${SHOTS}/${tag}_183b_${n}.png` }), tier = 4;
    await store(page);
    // the title: every word and button left of the hero (x 250 of 480), or under the picture; all of it on screen
    await shot('title'); const cv = await box(page, '#cv');
    for (const sel of ['#tLogo', '#tSub', '#tCont', '#tNew', '#ovTitle [data-act="settings"]', '#ovTitle [data-act="help"]', '#tMeta']) {
      const b = await box(page, sel); expect(b.y + b.height, sel).toBeLessThanOrEqual(vp.height);
      if (tag === 'p') expect(b.y, sel).toBeGreaterThanOrEqual(cv.y + cv.height); else expect(b.x + b.width, sel).toBeLessThanOrEqual(cv.x + cv.width * 240 / 480);
    }
    if (tag === 'p') { await expect(page.locator('#wall canvas')).toHaveCount(1); const w = await box(page, '#wall'); expect(Math.abs(w.y - cv.y - cv.height)).toBeLessThanOrEqual(1); expect(w.y + w.height).toBeGreaterThanOrEqual(vp.height); } else await expect(page.locator('#wall')).toBeHidden();
    await expect(page.locator('#tLogo')).toHaveText('坠星');

    // 落星镇
    await press(page, '#tCont', mobile); await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // a grown 史诗: the corner of its icon says what it counts as, in the bag and in its slot; its name is whole
    await page.evaluate((t) => { const G = window.__game, id = G.D.equipment.findIndex((q: { tier: number; lv: number; slot: string }) => q.tier === t && q.lv < 40 && q.slot === 'weapon'); G.save.bag.push({ id, lv: 0, fails: 0, new: true, lock: false }); G.save.worn.weapon = G.save.bag.length - 1; }, tier);
    await press(page, '#ovTown [data-act="equip"]', mobile);
    await expect(page.locator('#eqSlots [data-slot="weapon"] .gi small')).toHaveClass('grown'); await expect(page.locator('#eqSlots [data-slot="weapon"] .gi small')).toHaveText('40');
    expect(await page.evaluate(() => [...document.querySelectorAll('#eqBag .nm')].filter((e) => e.scrollWidth > e.clientWidth + 1).length)).toBe(0);
    await press(page, '#eqSlots [data-slot="weapon"]', mobile); await shot('equip'); await press(page, '#ovEquip [data-act="panelBack"]', mobile);

    // a phone's skill page: a long press on the name of each of the first skills, the info clear of the slots
    await press(page, '#ovTown [data-act="skills"]', mobile);
    if (mobile) for (const n of [0, 4]) {
      const t = await box(page, `#skList [data-drag] .tipName >> nth=${n}`), cdp = await ctx.newCDPSession(page), p = { x: t.x + t.width / 2, y: t.y + t.height / 2 };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await expect(page.locator('#skillTip')).toBeVisible();
      expect(meets(await box(page, '#skillTip'), await box(page, '#skBar'))).toBe(false); if (!n) await shot('tip'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await press(page, '#ovSkills [data-act="panelBack"]', mobile);

    // 终幕's heading has its small hole; then 天洞: the shadow brought down with a real blow, the light right behind the keys
    await press(page, '#ovTown [data-act="depart"]', mobile); await expect(page.locator('#dgList .dgGroup.hole')).toHaveCount(1); await page.locator('#dgList .dgGroup.hole').scrollIntoViewIfNeeded(); await shot('select');
    await page.locator('#dgList [data-dg="10"]').scrollIntoViewIfNeeded(); await press(page, '#dgList [data-dg="10"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play'); await page.evaluate(() => window.__game.room(2));
    await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return !!b && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; G.game.talk = []; Object.assign(b, { x: 500, y: 222, cd: 99, hp: 1 }); b.tide.t = 99; Object.assign(h, { x: 466, y: 222, face: 1, hp: h.maxHp }); });
    await expect.poll(async () => { await (mobile ? page.locator('.b[data-a="atk"]').tap() : page.keyboard.press('KeyX')); return page.evaluate(() => !!window.__game.state().choice); }, { timeout: 8_000, intervals: [60] }).toBe(true);
    await page.waitForFunction(() => { const G = window.__game, c = G.game.choice; if (c?.phase !== 'lit' || !c.seen || c.t < 1) return false; G.game.frozen = true; return true; }, undefined, { polling: 'raf', timeout: 15_000 });
    await page.waitForTimeout(260); await shot('lit');
    if (tag === 'l') { // the light (and the hand) stands in the lower right, under some keys and not the rest
      const o = await page.locator('#btns .b:visible').evaluateAll((l) => l.map((e) => [e.classList.contains('under'), Number(getComputedStyle(e).opacity)] as const)), under = o.filter(([u]) => u);
      expect(under.length).toBeGreaterThan(0); expect(under.every(([, a]) => a < 0.13)).toBe(true); expect(o.some(([u, a]) => !u && a > 0.3)).toBe(true);
    }
    if (tag === 'p') expect(await page.locator('#btns .b.under').count()).toBe(0); // below the picture there
    expect(errors).toEqual([]); await ctx.close();
  });
}

test('gamepad: corners round the focus, the held group on the bar, LB and RB through a long bag', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => { const w = window as unknown as { __b: boolean[] }; w.__b = Array(17).fill(false); navigator.getGamepads = () => [{ index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: w.__b.map((p) => ({ pressed: p, touched: p, value: p ? 1 : 0 })) } as unknown as Gamepad, null, null, null]; });
  const bag = [...FIXTURE.bag, ...Array.from({ length: 50 }, (_, i) => ({ id: i % 20, lv: 0, fails: 0, new: false, lock: false }))];
  await store(page, { bag });
  const hold = (b: number, on: boolean) => page.evaluate(([i, v]) => new Promise<void>((r) => { (window as unknown as { __b: boolean[] }).__b[i as number] = v as boolean; requestAnimationFrame(() => requestAnimationFrame(() => r())); }), [b, on] as const);
  const tap = async (b: number) => { await hold(b, true); await hold(b, false); };
  await tap(13); const f = await box(page, '.padfocus'), m = await box(page, '#padMark'); expect([f.x - m.x, f.y - m.y].map(Math.round)).toEqual([3, 3]); await page.screenshot({ path: `${SHOTS}/d_183b_focus.png` });
  await page.click('#tCont'); await page.click('#ovTown [data-act="equip"]'); await tap(13);
  await expect(page.locator('#eqBag .padfocus')).toHaveCount(1);
  const row = () => page.evaluate(() => [...document.querySelectorAll('#eqBag button')].indexOf(document.querySelector('.padfocus')!)), sees = () => page.evaluate(() => { const r = document.querySelector('.padfocus')!.getBoundingClientRect(), l = document.querySelector('#eqBag')!.getBoundingClientRect(); return r.top >= l.top - 1 && r.bottom <= l.bottom + 1; });
  const a = await row(); await tap(5); const b = await row(); expect(b).toBeGreaterThan(a + 4); expect(await sees()).toBe(true); await tap(5); expect(await row()).toBeGreaterThan(b + 4); await page.screenshot({ path: `${SHOTS}/d_183b_page.png` });
  for (let i = 0; i < 12; i++) await tap(5); expect(await row()).toBe(bag.length - 1); for (let i = 0; i < 16; i++) await tap(4); expect(await row()).toBe(0); expect(await sees()).toBe(true);
  await tap(1); await page.click('#ovTown [data-act="depart"]'); await page.click('#dgList [data-dg="0"]'); await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  await hold(5, true); expect(await page.evaluate(() => window.__game.heldSlots)).toEqual([0, 1, 2, 3]); expect((await page.evaluate(() => window.__game.state().input))).toBe('pad'); await page.screenshot({ path: `${SHOTS}/d_183b_held.png` }); await hold(5, false);
  expect(errors).toEqual([]);
});

test('落星镇: who talks from under the panel is named at its edge; 老霍克 walking past it does not make his bubble jump', async ({ page }) => {
  const errors = collectErrors(page), bubble = () => page.evaluate(() => window.__game.state().bubble);
  const said = ['lake.shadow', 'master.blood', 'talk.kingLit', 'talk.falls'], come = async (flags: object): Promise<void> => { await store(page, { forgotLog: [] }); await page.evaluate((f) => window.__game.flags(f), flags); await page.click('#tCont'); };
  await come({ breaks: 0, cage_broken: true, seen: said }); await expect.poll(async () => (await bubble())?.key, { timeout: 8_000 }).toBe('talk.cage');
  expect(await bubble()).toMatchObject({ who: 'harold', side: 1, name: '哈罗德' }); await page.screenshot({ path: `${SHOTS}/d_183b_name.png` });
  await come({ breaks: 60, cage_broken: false, seen: said }); await expect.poll(async () => (await bubble())?.key, { timeout: 8_000 }).toBe('talk.breaks');
  // his whole patrol while the line is up: he goes under the panel and out again
  const walk = await page.evaluate(async () => {
    const G = window.__game, out: { x: number; side: number; name: string; at: number }[] = [], t0 = G.game.atime;
    for (let i = 0; i < 30; i++) { G.game.atime = t0 + i * 1.5; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const s = G.state(); if (s.bubble?.key !== 'talk.breaks') break; out.push({ x: s.town.people.find((p: { id: string }) => p.id === 'hock').x, side: s.bubble.side, name: s.bubble.name, at: s.bubble.x }); }
    return out;
  });
  const xs = walk.map((w) => w.x); expect(Math.min(...xs)).toBeLessThan(170); expect(Math.max(...xs)).toBeGreaterThan(290);
  expect(new Set(walk.map((w) => w.side)).size).toBe(1); expect(walk.every((w) => !!w.name === (w.side !== 0))).toBe(true);
  expect(errors).toEqual([]);
});

test('the opening lines say A once the gamepad is what was used last, and a click again after the keyboard', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => { const w = window as unknown as { __b: boolean[] }; w.__b = Array(17).fill(false); navigator.getGamepads = () => [{ index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: w.__b.map((p) => ({ pressed: p, touched: p, value: p ? 1 : 0 })) } as unknown as Gamepad, null, null, null]; });
  await openGame(page); for (const s of ['#tNew', '#rsCards [data-new]', '#nmOk', '#clsOk']) await page.click(s);
  await expect(page.locator('#sHint')).toHaveText('点一下继续');
  const set = (b: number, v: boolean) => page.evaluate(([i, on]) => { (window as unknown as { __b: boolean[] }).__b[i as number] = on as boolean; }, [b, v] as const);
  await set(13, true); await expect(page.locator('#sHint')).toHaveText('按 A 继续'); await set(13, false);
  await page.keyboard.press('ShiftLeft'); await expect(page.locator('#sHint')).toHaveText('点一下继续'); expect(errors).toEqual([]);
});
