import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 323: 化身 by real keys: 转职 in the 修炼场 panel, the box filled by his own blows, 化身, the three blows of the great blade, 开匣, himself again; the HUD and the boxes of words; face to face with 维克多's 夜罚者, in
// colours and as one colour; every action frame by frame (`323_night_<action>.png`).
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const night = (page: Page): Promise<boolean> => page.evaluate(() => window.__game.state().night.on);
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string, wide = 960): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'q', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.state().night)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/323_d_${name}.png`, clip: { x: 0, y: 0, width: wide, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: the box filled, 化身, three blows, 开匣, himself again', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '惩戒骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; G.hero.x = 300; G.hero.face = 1; G.dojo.spawn('golem', { act: false }); const m = G.ents.at(-1); m.x = 340; m.y = G.hero.y; m.hp = m.maxHp = 1e6; m.inv = 0; m.state = 'idle'; });
  const [avatar, guard, bash] = await Promise.all(['avatar', 'guard', 'bash'].map((k) => code(page, k))), full = (): Promise<boolean> => page.evaluate(() => window.__game.state().box.full);
  await page.keyboard.press(avatar); await page.waitForTimeout(150); expect(await night(page)).toBe(false); // empty: nothing
  for (let i = 0; i < 14 && !(await full()); i++) { await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: any) => e.kind === 'golem'), i = G.ents.filter((e: any) => !e.dead && e.kind !== 'hero').indexOf(m); for (const k of ['break', 'bind', 'burn', 'fear']) G.status(i, k, 30); m.x = G.hero.x + 36; m.y = G.hero.y; G.hero.cds.bash = 0; G.hero.mp = G.hero.maxMp; }); await page.keyboard.press(bash); await page.waitForTimeout(120); await idle(page); }
  expect(await full()).toBe(true); await shot(page, `h.state === 'idle'`, 'full');
  await page.keyboard.press(avatar); await shot(page, `q.on && q.since > 0.08`, 'turn'); await idle(page); await shot(page, `h.state === 'idle' && q.on`, 'night');
  await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: any) => e.kind === 'golem'); m.x = G.hero.x + 60; G.box(100); }); await page.keyboard.down('KeyX'); for (const [k, t] of [['atk1', 0.15], ['atk2', 0.15], ['atk3', 0.32]] as const) await shot(page, `h.mkey === '${k}' && h.mt > ${t}`, k); await page.keyboard.up('KeyX'); await idle(page);
  await page.evaluate(() => { window.__game.box(60); }); await page.keyboard.press(guard); await shot(page, `h.mkey === 'nightOpen' && h.mt > 0.16`, 'open'); await idle(page); expect(await night(page)).toBe(true);
  await page.evaluate(() => { window.__game.box(100); }); await page.mouse.move(119 * 2.667, 35 * 2.667); await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/323_d_box.png` }); await page.mouse.move(900, 400);
  await shot(page, `!q.on && q.sinceOff > 0.06`, 'back'); await page.waitForTimeout(400); await page.keyboard.down(guard); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('guard'); await page.keyboard.up(guard);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toContainText('化身'); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/323_d_skills.png` }); await page.keyboard.press('KeyK');
  expect(errors).toEqual([]); await ctx.close();
});

test("d: beside 维克多's 夜罚者, in colours and in one colour", async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('judge'); G.dojo.set({ lv: 20, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; G.box(100); });
  await page.keyboard.press(await code(page, 'avatar')); await expect.poll(() => night(page)).toBe(true); await idle(page);
  await page.evaluate(() => { const G = window.__game; G.box(100); G.hero.x = 260; G.hero.face = 1; G.dojo.spawn('victor', { act: false }); const b = G.ents.at(-1); Object.assign(b, { x: 350, y: G.hero.y, inv: 0, state: 'idle', phase: 2, form: true, face: -1 }); G.hero.inv = 0; }); await page.waitForTimeout(150); await shot(page, 'true', 'victor', 1280);
  await page.evaluate(() => { const G = window.__game, b = G.ents.at(-1); G.box(100); b.flash = 1; G.hero.flash = 1; }); await shot(page, 'true', 'victor_flat', 1280);
  expect(errors).toEqual([]); await page.context().close();
});

const dash = async (p: Page): Promise<void> => { await p.keyboard.press('ArrowRight'); await p.keyboard.down('ArrowRight'); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 12; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.press('KeyX'); };
const MOVES: Act[] = [{ name: 'chain', n: 110, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' }, { name: 'idle', n: 20, has: ['idle'] }, { name: 'run', n: 48, has: ['dash'], keys: dash, up: 'ArrowRight' }, { name: 'air', n: 60, has: ['air'], keys: async (p) => { await p.keyboard.press('Space'); await p.evaluate(async () => { const g = window.__game.game; g.stepN = 12; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }); await p.keyboard.press('KeyX'); } },
  { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') }, { name: 'back', n: 28, has: ['back'], keys: tap('KeyZ') }, { name: 'thrown', n: 100, has: ['down', 'getup'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } }];
test('d: the 夜罚者 frame by frame', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('judge'); G.dojo.set({ lv: 20, hero: { learnAll: true } }); });
  const ready = async (): Promise<void> => { await idle(page); await page.evaluate(() => { const G = window.__game, h = G.hero; h.mp = h.maxMp; for (const q of Object.keys(h.cds)) h.cds[q] = 0; G.box(100); }); if (!(await night(page))) { await page.keyboard.press(await code(page, 'avatar')); await expect.poll(() => night(page)).toBe(true); await idle(page); await page.evaluate(() => { window.__game.box(100); window.__game.hero.cds.guard = 0; }); } };
  await idle(page); await page.evaluate(() => { window.__game.box(100); }); await strip(page, 'night', { name: 'avatar', n: 40, has: ['avatar'], keys: tap(await code(page, 'avatar')) }, 323);
  for (const a of MOVES) { await ready(); await strip(page, 'night', a, 323); }
  for (const [k, n, key] of [['nightOpen', 28, 'guard'], ['bash', 32, 'bash'], ['maul', 60, 'maul'], ['swath', 80, 'swath'], ['sunder', 36, 'sunder'], ['chains', 40, 'chains']] as const) { await ready(); await strip(page, 'night', { name: k, n, has: [k], keys: tap(await code(page, key)) }, 323); }
  expect(errors).toEqual([]); await page.context().close();
});
