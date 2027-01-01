import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 324: a 龙骑士 by real keys: 转职 in the 修炼场 panel, 换形's panel opened, looked at and picked from, a way held; two 龙技 in each of the two shapes; the HUD and the boxes of words; every action frame by frame (`324_<shape>_<action>.png`).
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const shape = (page: Page): Promise<string> => page.evaluate(() => window.__game.state().shape);
const fresh = (page: Page): Promise<void> => page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const k of Object.keys(h.cds)) h.cds[k] = 0; });
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string, wide = 960): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'q', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.state())) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/324_d_${name}.png`, clip: { x: 0, y: 0, width: wide, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: the panel, a way held, two 龙技 in each shape', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '龙骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; G.hero.x = 240; G.hero.face = 1; });
  await shot(page, `q.pet.act === 'chin' && q.pet.x > h.x + 24`, 'chin');
  await page.evaluate(() => { const G = window.__game; for (const dx of [70, 95, 120]) { G.dojo.spawn('skeleton', { act: false }); const m = G.ents.at(-1); Object.assign(m, { x: G.hero.x + dx, y: G.hero.y + (dx - 95) / 6, hp: 1e6, maxHp: 1e6, inv: 0, state: 'idle' }); } }); const [key, breath, rush, guard] = await Promise.all(['shape', 'dragonBreath', 'dragonRush', 'guard'].map((k) => code(page, k)));
  const hurt = (): Promise<number> => page.evaluate(() => window.__game.ents.reduce((a: number, m: any) => a + (m.maxHp - m.hp), 0)); let was = 0; const more = async (): Promise<void> => { await expect.poll(hurt).toBeGreaterThan(was); was = await hurt(); };
  await page.keyboard.press(breath); await shot(page, `h.mkey === 'dragonBreath' && h.mt > 0.14`, 'free_point'); await more(); await shot(page, `q.petFires > 0 && E.ents.some((m) => m.maxHp - m.hp > 0)`, 'free_breath'); await expect.poll(() => page.evaluate(() => window.__game.state().petFires)).toBe(0);
  await page.keyboard.press(rush); await shot(page, `h.mkey === 'dragonRush' && h.mt > 0.2`, 'free_leap'); await shot(page, `q.pet.act === 'hold'`, 'free_hold'); await more(); await idle(page);
  // the panel: one that is not his yet, looked at and let go of; then the shield
  const learnAll = (v: boolean): Promise<void> => page.evaluate((all) => { const G = window.__game; if (!all) G.save.cleared = 6; G.dojo.set({ hero: { learnAll: all } }); }, v); await learnAll(false); // 骑乘 not his yet (BACKLOG 333)
  await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => !document.querySelector<HTMLElement>('#swapPad')!.hidden)).toBe(true); await page.keyboard.down('KeyS'); await page.waitForTimeout(200); await expect(page.locator('#skillTip')).toContainText('星塔'); await page.screenshot({ path: `${SHOTS}/324_d_panel_off.png` }); await page.keyboard.up('KeyS'); await page.waitForTimeout(80); expect(await shape(page)).toBe('free'); await learnAll(true);
  await page.keyboard.down('KeyA'); await page.waitForTimeout(200); await expect(page.locator('#skillTip')).toContainText('盾焰喷射'); await page.screenshot({ path: `${SHOTS}/324_d_panel.png` }); await page.keyboard.up('KeyA'); await expect.poll(() => shape(page)).toBe('ward'); await idle(page); await shot(page, `h.state === 'idle'`, 'ward');
  await fresh(page); await page.keyboard.down(breath); await shot(page, `h.state === 'charge' && h.st > 0.9`, 'ward_breath'); await more(); await page.keyboard.up(breath); await idle(page);
  await page.keyboard.press(rush); await shot(page, `h.mkey === 'dragonRush' && h.mt > 0.25`, 'ward_rush'); await more(); await idle(page);
  await page.keyboard.down(guard); await shot(page, `h.state === 'guard' && h.st > 0.3`, 'ward_guard'); await page.keyboard.up(guard); await idle(page);
  // a way none of his: the panel; the middle one by the key again; then one with its way held
  await fresh(page); await page.keyboard.press(key); await page.waitForTimeout(150); await page.keyboard.press(key); await expect.poll(() => shape(page)).toBe('free'); await idle(page); await fresh(page); await page.keyboard.down('ArrowLeft'); await page.keyboard.press(key); await expect.poll(() => shape(page)).toBe('ward'); await page.keyboard.up('ArrowLeft'); await expect(page.locator('#swapPad')).toBeHidden(); await idle(page);
  await page.mouse.move(120 * 2.667, 36 * 2.667); await page.waitForTimeout(250); await expect(page.locator('#skillTip')).toContainText('现在是盾形'); await page.screenshot({ path: `${SHOTS}/324_d_box.png` }); await page.mouse.move(900, 400);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toContainText('换形'); await page.locator('#ovSkills [data-tip^="dragonBreath"]').first().hover(); await page.waitForTimeout(150); await expect(page.locator('#skillTip')).toContainText('盾形：盾焰喷射'); await page.screenshot({ path: `${SHOTS}/324_d_skills.png` }); await page.keyboard.press('KeyK');
  expect(errors).toEqual([]); await ctx.close();
});

const MOVES: Act[] = [{ name: 'chain', n: 90, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' }, { name: 'idle', n: 20, has: ['idle'] }, { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') }, { name: 'back', n: 28, has: ['back'], keys: tap('KeyZ') }, { name: 'air', n: 60, has: ['air'], keys: async (p) => { await p.keyboard.press('Space'); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 12; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.press('KeyX'); } }, { name: 'thrown', n: 100, has: ['down', 'getup'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } }];
for (const s of ['free', 'ward'] as const) test(`d: ${s} frame by frame`, async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('dragon'); G.dojo.set({ lv: 20, hero: { learnAll: true } }); });
  const ready = async (to: string = s): Promise<void> => { await idle(page); await fresh(page); await page.evaluate((id) => { window.__game.shape(id as 'free'); }, to); };
  for (const a of MOVES) { await ready(); await strip(page, s, a, 324); }
  for (const [k, n] of [['dragonBreath', s === 'free' ? 100 : 100], ['dragonRush', 44], ['bash', 30], ['maul', 56], ['swath', 76]] as const) { await ready(); const c = await code(page, k), held = s === 'ward' && k === 'dragonBreath'; await strip(page, s, { name: k, n, has: [held ? 'charge' : k], keys: held ? hold(c) : tap(c), ...(held ? { up: c } : {}) }, 324); await page.waitForTimeout(300); }
  // into this shape, by its way, or by the key twice
  await ready(s === 'free' ? 'ward' : 'free'); const c = await code(page, 'shape'); await strip(page, s, { name: 'shape', n: 24, every: 1, has: ['shape'], keys: async (p) => { if (s === 'ward') { await p.keyboard.down('ArrowLeft'); await p.keyboard.press(c); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 1; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.up('ArrowLeft'); } else { await p.keyboard.press(c); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 3; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.press(c); } } }, 324);
  expect(errors).toEqual([]); await page.context().close();
});
