import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 325: 火花 a drill, by real keys: the three shapes one after another, 螺旋突刺, 钻地; her name given and changed in 落星镇's equipment panel; every action frame by frame (`325_drill_<action>.png`).
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const shape = (page: Page): Promise<string> => page.evaluate(() => window.__game.state().shape);
const fresh = (page: Page): Promise<void> => page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const k of Object.keys(h.cds)) h.cds[k] = 0; });
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/325_d_${name}.png`, clip: { x: 0, y: 0, width: 1280, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: three shapes by turns, 螺旋突刺 and 钻地', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '龙骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true } }); for (const e of G.ents) e.remove = true; for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: false }); });
  const put = (): Promise<void> => page.evaluate(() => { const G = window.__game; G.hero.x = 160; G.hero.face = 1; G.ents.filter((e: any) => e.kind === 'skeleton').forEach((m: any, i: number) => Object.assign(m, { x: 230 + 35 * i, y: G.hero.y + 5 * i - 5, z: 0, vx: 0, vz: 0, hp: 1e6, maxHp: 1e6, inv: 0, state: 'idle' })); });
  await put(); const [key, breath, rush, guard] = await Promise.all(['shape', 'dragonBreath', 'dragonRush', 'guard'].map((k) => code(page, k)));
  const hurt = (): Promise<number> => page.evaluate(() => window.__game.ents.reduce((a: number, m: any) => a + (m.maxHp - m.hp || 0), 0)), to = async (k: string, id: string): Promise<void> => { await fresh(page); await page.keyboard.down(k); await page.keyboard.press(key); await expect.poll(() => shape(page)).toBe(id); await page.keyboard.up(k); await idle(page); };
  // the panel's cell for it, then by its way held
  await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => !document.querySelector<HTMLElement>('#swapPad')!.hidden)).toBe(true); await page.keyboard.down('KeyD'); await page.waitForTimeout(200); await expect(page.locator('#skillTip')).toContainText('螺旋突刺'); await page.screenshot({ path: `${SHOTS}/325_d_panel.png` }); await page.keyboard.up('KeyD'); await expect.poll(() => shape(page)).toBe('drill'); await idle(page); await shot(page, `h.state === 'idle'`, 'stand');
  await put(); await fresh(page); await page.keyboard.press(rush); await shot(page, `h.mkey === 'dragonRush' && h.mt > 0.28`, 'spiral'); await shot(page, `h.mkey === 'dragonRush' && h.mt > 0.47`, 'spiral_end'); await idle(page); expect(await hurt()).toBeGreaterThan(0); expect(await page.evaluate(() => window.__game.hero.x)).toBeGreaterThan(340);
  await put(); await fresh(page); await page.keyboard.press(breath); await shot(page, `h.mkey === 'dragonBreath' && h.mt > 0.26`, 'under'); await shot(page, `h.mkey === 'dragonBreath' && h.mt > 0.45`, 'out'); await idle(page); expect(await hurt()).toBeGreaterThan(0);
  await put(); await page.evaluate(() => { window.__game.hero.x = 190; }); await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk2' && h.mt > 0.13`, 'chain2'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.385`, 'chain3'); await page.keyboard.up('KeyX'); await idle(page);
  await page.keyboard.down(guard); await shot(page, `h.state === 'guard' && h.st > 0.3`, 'guard'); await page.keyboard.up(guard); await idle(page);
  await to('ArrowLeft', 'ward'); await to('ArrowRight', 'drill'); await fresh(page); await page.keyboard.press(key); await page.waitForTimeout(150); await page.keyboard.press(key); await expect.poll(() => shape(page)).toBe('free'); await idle(page); await to('ArrowRight', 'drill'); await to('ArrowLeft', 'ward');
  await page.keyboard.press('KeyK'); await page.locator('#ovSkills [data-tip^="dragonBreath"]').first().hover(); await page.waitForTimeout(150); await expect(page.locator('#skillTip')).toContainText('剑形：钻地'); await page.screenshot({ path: `${SHOTS}/325_d_skills.png` }); await page.keyboard.press('KeyK');
  expect(errors).toEqual([]); await ctx.close();
});

test('d: her name in 落星镇', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), pet = page.locator('#eqSlots [data-pet]');
  await openGame(page, '?dev'); await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName button[data-act="nameOk"]'); await page.click('#clsCards [data-cls="knight"]'); await page.click('#clsOk');
  for (let n = 0; n < 3; n++) await page.click('#ovStory'); await page.evaluate(() => { const S = window.__game.save; S.lv = 20; S.cleared = 5; window.__game.goto('town'); });
  await page.click('#ovTown [data-act="equip"]'); await expect(pet).toHaveCount(0); await page.keyboard.press('Escape'); // no dragon, no picture
  await page.click('#ovTown [data-act="change"]'); await page.click('#chCards button[data-change="dragon"]'); await page.click('#ovTown [data-act="equip"]'); await expect(pet.locator('b:visible')).toHaveText('火花'); await pet.hover(); await expect(pet.locator('b:visible')).toHaveText('改名'); await page.mouse.move(5, 5); await page.screenshot({ path: `${SHOTS}/325_d_equip.png` });
  const ask = async (name: string, end: string): Promise<void> => { await pet.click(); await expect(page.locator('#ovName')).toHaveClass(/show/); await expect(page.locator('#nmTitle')).toHaveText('给你的龙起个名字'); await page.fill('#nmInput', name); if (end === 'ok') await page.click('#nmOk'); else await page.press('#nmInput', end); await expect(page.locator('#ovEquip')).toHaveClass(/show/); await page.mouse.move(5, 5); };
  await pet.click(); await expect(page.locator('#nmInput')).toHaveValue('火花'); await page.screenshot({ path: `${SHOTS}/325_d_name.png` }); await page.press('#nmInput', 'Escape'); await expect(page.locator('#ovEquip')).toHaveClass(/show/);
  await ask(' 一二三四五六七 ', 'Enter'); await expect(pet.locator('b:visible')).toHaveText('一二三四五六'); await page.screenshot({ path: `${SHOTS}/325_d_equip6.png` }); await ask('小红', 'Escape'); await expect(pet.locator('b:visible')).toHaveText('一二三四五六'); await ask('<b>&', 'ok'); await expect(pet.locator('b:visible')).toHaveText('<b>&'); await ask('', 'ok'); await expect(pet.locator('b:visible')).toHaveText('火花'); await ask('小红', 'ok');
  await page.keyboard.press('Escape'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await page.keyboard.press('KeyK'); await page.locator('#ovSkills [data-tip^="shape"]').first().hover(); await expect(page.locator('#skillTip')).toContainText('让小红换一个样子'); await page.keyboard.press('Escape');
  await page.reload(); await page.click('#ovTitle [data-act="cont"]'); await page.click('#ovTown [data-act="equip"]'); await expect(pet.locator('b:visible')).toHaveText('小红'); expect(errors).toEqual([]); await ctx.close();
});

const MOVES: Act[] = [{ name: 'chain', n: 92, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' }, { name: 'idle', n: 20, has: ['idle'] }, { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') }, { name: 'back', n: 28, has: ['back'], keys: tap('KeyZ') }, { name: 'thrown', n: 100, has: ['down', 'getup'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } }];
test('d: a drill frame by frame', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('dragon'); G.dojo.set({ lv: 20, hero: { learnAll: true } }); });
  const ready = async (id: string): Promise<void> => { await idle(page); await fresh(page); await page.evaluate((s) => { window.__game.shape(s as 'free'); }, id); };
  for (const a of MOVES) { await ready('drill'); await strip(page, 'drill', a, 325); }
  for (const [k, n] of [['dragonBreath', 50], ['dragonRush', 46], ['bash', 30], ['maul', 56], ['swath', 76]] as const) { await ready('drill'); await strip(page, 'drill', { name: k, n, has: [k], keys: tap(await code(page, k)) }, 325); await page.waitForTimeout(300); }
  await ready('free'); const c = await code(page, 'shape'); await strip(page, 'drill', { name: 'shape', n: 24, every: 1, has: ['shape'], keys: async (p) => { await p.keyboard.down('ArrowRight'); await p.keyboard.press(c); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 1; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.up('ArrowRight'); } }, 325);
  expect(errors).toEqual([]); await page.context().close();
});
