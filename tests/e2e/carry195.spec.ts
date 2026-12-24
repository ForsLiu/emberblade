import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 195 (SPEC M7 验收·导出导入): 导出存档 and 导入存档 under 选择角色 on the three screens, by the real buttons and a real file.
const ROSTER = 'ember-trial-roster', stored = (page: Page) => page.evaluate((k) => localStorage.getItem(k), ROSTER);
const fixture = (f: string) => (JSON.parse(fs.readFileSync(`tests/fixtures/saves/${f}.json`, 'utf8')) as { storage: Record<string, string> }).storage;

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: a file out of one browser, into an empty one; what cannot come in says why`, async ({ browser }) => {
    const open = async () => { const o = mobile ? await newMobilePage(browser, vp) : await browser.newContext({ viewport: vp }).then(async (ctx) => ({ ctx, page: await ctx.newPage() })); return { ...o, errors: collectErrors(o.page) }; };
    const pick = async (page: Page, text: string) => {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(page, '#rsIn', mobile)]);
      await chooser.setFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    };
    const says = async (page: Page, text: string, shot: string) => {
      await expect(page.locator('#rsFull')).toHaveText(text);
      await page.screenshot({ path: `${SHOTS}/${tag}_195_${shot}.png` });
      // the line and the three buttons are whole on the screen, the buttons beside each other
      for (const id of ['#rsFull', '#rsOut', '#rsIn', '#ovRoster [data-act="title"]']) { const r = (await page.locator(id).boundingBox())!; expect(r.x, id).toBeGreaterThanOrEqual(0); expect(r.y, id).toBeGreaterThanOrEqual(0); expect(r.x + r.width, id).toBeLessThanOrEqual(vp.width); expect(r.y + r.height, id).toBeLessThanOrEqual(vp.height); }
    };

    // two characters of a real save (M6), out by the button
    const a = await open(), m6 = JSON.parse(fixture('M6')[ROSTER]); m6.slots[2] = { ...m6.slots[0], name: '阿乙', gold: 12 }; m6.at[2] = 5;
    await a.page.goto('./'); await a.page.evaluate(([k, v]) => localStorage.setItem(k, v), [ROSTER, JSON.stringify(m6)]); await openGame(a.page);
    await press(a.page, '#tNew', mobile); await expect(a.page.locator('#rsOut')).toHaveText('导出存档'); await expect(a.page.locator('#rsIn')).toHaveText('导入存档');
    const [file] = await Promise.all([a.page.waitForEvent('download'), press(a.page, '#rsOut', mobile)]);
    expect(file.suggestedFilename()).toBe('zhuixing-save.json'); await says(a.page, '存档导出好了，留好那个文件。', 'out');
    const text = fs.readFileSync(await file.path(), 'utf8'), was = JSON.parse(text).slots.filter(Boolean); expect(was).toHaveLength(2);

    // into an empty browser: the same characters, still there after a reload, 继续 works
    const b = await open(); await openGame(b.page); await press(b.page, '#tNew', mobile); await expect(b.page.locator('#rsOut')).toBeDisabled();
    await pick(b.page, text); await says(b.page, '导入了两个角色。', 'in'); await expect(b.page.locator('#rsCards [data-slot]')).toHaveCount(2);
    expect(JSON.parse((await stored(b.page))!).slots.filter(Boolean)).toEqual(was);
    await openGame(b.page); await press(b.page, '#tCont', mobile); await expect(b.page.locator('#ovTown')).toHaveClass(/show/);
    await press(b.page, '#ovTown button[data-act="title"]', mobile); await press(b.page, '#tNew', mobile);

    // M1's single save as a file, beside the two; the very same file twice
    const m1 = fixture('M1')['ember-trial-save'];
    for (const n of [3, 4]) { await pick(b.page, m1); await expect(b.page.locator('#rsCards [data-slot]')).toHaveCount(n); await expect(b.page.locator('#rsFull')).toHaveText('导入了一个角色。'); }
    // (M1 named no class: its card shows the hero all the same)
    expect(await b.page.locator('#rsCards [data-slot="2"] canvas').evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0))).toBe(true);
    expect(JSON.parse((await stored(b.page))!).slots.slice(0, 2).map((s: { name: string }) => s.name)).toEqual(was.map((s: { name: string }) => s.name));

    // three that do not come in: said, not a byte changed
    const kept = await stored(b.page);
    for (const [t, line, shot] of [['{"a":1}', '这不是《坠星》的存档。', 'bad'], [JSON.stringify({ v: 99, slots: [] }), '这份存档是新版本存的，先更新游戏。', 'newer'], [JSON.stringify({ ...m6, slots: [m6.slots[0], m6.slots[0], m6.slots[0]] }), '空位不够，先删掉一个角色。', 'full']] as const) {
      await pick(b.page, t); await says(b.page, line, shot); expect(await stored(b.page)).toBe(kept); await expect(b.page.locator('#rsCards [data-slot]')).toHaveCount(4);
    }
    expect([...a.errors, ...b.errors]).toEqual([]); await a.ctx.close(); await b.ctx.close();
  });
}

test('the gamepad\'s focus reaches both, and A saves the file', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const pad = { id: 'made up', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), timestamp: 0 };
    (window as any).__pad = pad; navigator.getGamepads = () => [pad as any];
  });
  await page.goto('./'); await page.evaluate(([k, v]) => localStorage.setItem(k, v), [ROSTER, fixture('M6')[ROSTER]]); await openGame(page); await page.click('#tNew');
  const tap = async (b: number) => { for (const v of [true, false]) { await page.evaluate(([i, p]) => Object.assign((window as any).__pad.buttons[i as number], { pressed: p, value: p ? 1 : 0 }), [b, v] as const); await page.waitForTimeout(80); } };
  const at = () => page.evaluate(() => { const f = document.querySelector<HTMLElement>('.padfocus'); return f ? f.id || f.dataset.act || f.dataset.slot || f.dataset.new : null; });
  const seen: (string | null | undefined)[] = [];
  for (const b of [13, 13, 13, 14, 14, 15, 15]) { await tap(b); seen.push(await at()); }
  expect(seen).toContain('rsOut'); expect(seen).toContain('rsIn');
  while ((await at()) !== 'rsOut') await tap(14);
  const [file] = await Promise.all([page.waitForEvent('download'), tap(0)]); expect(file.suggestedFilename()).toBe('zhuixing-save.json');
  expect(errors).toEqual([]);
});
