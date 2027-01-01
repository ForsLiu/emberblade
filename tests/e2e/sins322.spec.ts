import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 322: a 惩戒骑士 by real keys: 转职 in the 修炼场 panel; 盾砸, 破甲斩, 审讯锁链, three locks shut over each, the thread of 长夜 into the box and the box filling; full; a boss with what does not hold
// him written down; a crowd with specks for the far ones; next to a 毒牙's flowers; every action in black iron frame by frame (`322_judge_<action>.png`); his face, the HUD, the boxes of words.
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string, wide = 960): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'q', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.state().box)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/322_d_${name}.png`, clip: { x: 0, y: 0, width: wide, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const row = (page: Page, dx: number[], kind = 'skeleton'): Promise<void> => page.evaluate(([at, k]) => { const G = window.__game; G.dojo.clearFoes(); G.hero.x = 300; G.hero.face = 1; G.hero.hp = G.hero.maxHp; G.hero.mp = G.hero.maxMp; for (const q of Object.keys(G.hero.cds)) G.hero.cds[q] = 0; for (const d of at) { G.dojo.spawn(k, { act: false }); const m = G.ents.at(-1); m.x = 300 + d; m.y = G.hero.y + (d % 3) * 4; m.hp = m.maxHp = 1e6; m.inv = 0; m.state = 'idle'; m.face = -1; } }, [dx, kind] as const);
const box = (page: Page): Promise<{ v: number; full: boolean }> => page.evaluate(() => window.__game.state().box);

test('d: a 惩戒骑士: 盾砸, 破甲斩, 锁链: three locks shut, the box filling', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '惩戒骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; });
  const [sunder, chains, bash] = await Promise.all(['sunder', 'chains', 'bash'].map((k) => code(page, k))), sins = (): Promise<number> => page.evaluate(() => { const m = window.__game.ents.find((e: any) => e.kind === 'golem' || e.kind === 'boss'); return ['feeble', 'break', 'bind'].filter((k) => m.fx[k] || m.noted?.[k]).length; });
  await row(page, [36], 'golem'); await shot(page, `h.state === 'idle'`, 'rest');
  await page.keyboard.down('KeyX'); await expect.poll(() => page.evaluate(() => window.__game.dojo.stats().moves.atk3?.hits ?? 0)).toBeGreaterThan(0); await page.keyboard.up('KeyX'); await idle(page);
  await page.keyboard.press(sunder); await shot(page, `h.mkey === 'sunder' && h.mt > 0.24`, 'sunder'); await idle(page); await page.keyboard.press(chains); await shot(page, `h.mkey === 'chains' && h.mt > 0.3`, 'chains'); await idle(page); expect(await sins()).toBe(3);
  const before = (await box(page)).v; await page.keyboard.press(bash); await shot(page, `q.sinceGain > 0.1 && q.sinceGain < 1 && q.v > ${before}`, 'drawn'); await idle(page); expect((await box(page)).v).toBeCloseTo(before + 15 /* (5 for each since 329) */, 5);
  await page.mouse.move(119 * 2.667, 35 * 2.667); await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/322_d_box.png` }); await page.mouse.move(900, 400);
  // full by his own blows, all five against it
  for (let i = 0; i < 14 && !(await box(page)).full; i++) { await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: any) => e.kind === 'golem'), i = G.ents.filter((e: any) => !e.dead && e.kind !== 'hero').indexOf(m); for (const k of ['break', 'bind', 'burn', 'fear']) G.status(i, k, 30); m.x = G.hero.x + 36; m.y = G.hero.y; G.hero.cds.bash = 0; G.hero.mp = G.hero.maxMp; }); await page.keyboard.press(bash); await page.waitForTimeout(120); await idle(page); }
  expect((await box(page)).full).toBe(true); await shot(page, `h.state === 'idle' && q.full`, 'full');
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toContainText('审讯锁链'); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/322_d_skills.png` }); await page.keyboard.press('KeyK');
  expect(errors).toEqual([]); await ctx.close();
});

test('d: many at once, a boss, and the 毒牙\'s flowers beside them', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); const put = (kinds: string[][]): Promise<void> => page.evaluate((all) => { const G = window.__game, foes = G.ents.filter((e: any) => !e.dead && e.kind !== 'hero'); all.forEach((ks, i) => ks.forEach((k) => G.status(i, k, 40))); foes.forEach((e: any) => { e.state = 'idle'; }); }, kinds);
  await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('judge'); G.dojo.set({ lv: 20 }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; });
  const all = ['feeble', 'break', 'bind', 'burn', 'fear'], dx = [40, 76, 112, 148, 184, 220, 256, -50, -90]; await row(page, dx); await page.waitForTimeout(60); await put(dx.map((_, i) => all.slice(0, 1 + (i % 5)))); await page.waitForTimeout(200); await shot(page, 'true', 'crowd', 1280);
  await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); G.dojo.spawn('hawk', { act: false }); const b = G.ents.at(-1); b.x = 380; b.y = G.hero.y; b.inv = 0; b.state = 'idle'; }); await page.waitForTimeout(60); await put([all]); await page.waitForTimeout(200); await shot(page, 'true', 'boss', 1280);
  await page.evaluate(() => { const G = window.__game; G.cls('assassin'); G.branch('venom'); }); await row(page, [40, 80, 120]); await page.waitForTimeout(60); await put([['poison'], ['poison', 'blind', 'burn'], ['poison', 'blind', 'burn', 'numb', 'bleed']]); await page.waitForTimeout(200); await shot(page, 'true', 'venom', 1280);
  expect(errors).toEqual([]); await page.context().close();
});

const MOVES: Act[] = [{ name: 'chain', n: 90, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' }, { name: 'idle', n: 20, has: ['idle'] }, { name: 'run', n: 20, has: ['walk'], keys: hold('ArrowRight'), up: 'ArrowRight' },
  { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') }, { name: 'guard', n: 20, has: ['guard'], keys: hold('KeyA'), up: 'KeyA' }, { name: 'thrown', n: 100, has: ['down', 'getup'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } }];
test('d: a 惩戒骑士 frame by frame in black iron', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('judge'); G.dojo.set({ lv: 20 }); G.dojo.set({ hero: { learnAll: true } }); });
  for (const a of MOVES) await strip(page, 'judge', a, 322);
  for (const [k, n] of [['sunder', 34], ['chains', 36], ['maul', 60], ['swath', 80]] as const) { await idle(page); await page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const q of Object.keys(h.cds)) h.cds[q] = 0; }); await strip(page, 'judge', { name: k, n, has: [k], keys: tap(await code(page, k)) }, 322); }
  expect(errors).toEqual([]); await page.context().close();
});
