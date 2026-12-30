import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 305b: a 毒牙 in a pack by real keys: the flowers, 撕裂, 引爆; the small numbers of 瘟疫之潮 one a sort on each; 药罐子 and 蝎尾 in hand; a boss winding up in the poison fog, its warning and its weak spot in sight.
type E = any;
const BAR = ['nest', 'detonate', 'rend', 'acid', 'numbDart', 'sand', 'smoke'], CODE = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyQ'];
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state())) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 12_000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/305b_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
async function yard(page: Page, n: number): Promise<(k: string) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(([bar, m]) => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch('venom'); G.save.bar.splice(0, 14, ...(bar as unknown as never[]), ...Array(14 - bar.length).fill(null)); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < m; i++) G.dojo.spawn('skeleton', { act: false }); }, [BAR, n] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(n);
  await page.evaluate(() => { const G = window.__game; G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 430 + i * 17, y: 232 + [0, 10, -10, 6, -6, 12][i], face: -1, inv: 0, hp: 1e7, maxHp: 1e7 })); Object.assign(G.hero, { x: 400, y: 232, face: 1 }); });
  return async (k) => { await idle(page); const c = await page.evaluate((q) => { const h = window.__game.hero; h.cds[q] = 0; return h.cast as number; }, k); await page.keyboard.press(CODE[BAR.indexOf(k)]); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const wear = (page: Page, name: string): Promise<void> => page.evaluate((n) => { const G = window.__game, id = G.D.equipment.findIndex((q: E) => q.name === n); G.save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); G.save.worn.weapon = G.save.bag.length - 1; }, name);

test('d: a pack: flowers, 撕裂, 引爆; the 潮 and its numbers; 药罐子, 蝎尾', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 6);
  await wear(page, '蝎尾'); await shot(page, `h.state === 'idle'`, 'tail'); await wear(page, '药罐子'); await key('sand'); await key('acid'); await idle(page); await page.waitForTimeout(400); await key('numbDart'); await idle(page); await shot(page, 'true', 'flowers');
  await key('rend'); await shot(page, `h.mkey === 'rend' && h.mt > 0.5`, 'rend'); await key('detonate'); await shot(page, `h.mkey === 'detonate' && h.mt > 0.36 || h.state === 'idle'`, 'snap'); await idle(page);
  await key('nest'); await idle(page); await key('nest'); await expect.poll(() => page.evaluate(() => window.__game.nums.filter((n: E) => String(n.src).startsWith('tide.')).length), { timeout: 10_000 }).toBeGreaterThan(5);
  const l = await page.evaluate(() => { const G = window.__game, m = new Map<string, number>(); for (const n of G.nums as E[]) if (String(n.src).startsWith('tide.')) { const k = `${G.ents.indexOf(n.ref)} ${n.src}`; m.set(k, (m.get(k) ?? 0) + 1); } return [...m.values()]; }); expect(Math.max(...l)).toBe(1); await shot(page, 'true', 'tide'); await page.waitForTimeout(400); await shot(page, 'true', 'tide2');
  await expect.poll(() => page.evaluate(() => window.__game.hero.state), { timeout: 8000 }).toBe('idle'); await page.waitForTimeout(1200); await key('detonate'); await shot(page, `h.state === 'move' && h.mt > 0.36 || h.state === 'idle'`, 'last'); expect(errors).toEqual([]); await ctx.close();
});

test('d: a boss winds up in the poison fog: the warning and the lit weak spot in sight', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, 0);
  await page.evaluate(() => { window.__game.dojo.spawn('hawk', { act: true }); }); await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: E) => e.kind === 'boss' && !['spawn', 'seated'].includes(e.state))), { timeout: 10_000 }).toBe(true);
  await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: E) => e.kind === 'boss'); Object.assign(m, { x: 440, y: 232, face: -1, state: 'idle', cd: 99, hp: 1e7, maxHp: 1e7 }); Object.assign(G.hero, { x: 412, y: 232, face: 1 }); }); await key('smoke'); await idle(page); await key('sand'); await idle(page);
  for (const [mv, name] of [['spin', 'boss'], ['fog', 'bossFog']] as const) {
    await page.evaluate((q) => { const G = window.__game, m = G.ents.find((e: E) => e.kind === 'boss'); Object.assign(m, { x: 440, y: 232, state: 'wind', mv: q, st: 0, vx: 0, vy: 0, brkCd: 0, hitDone: false }); }, mv);
    await shot(page, `(() => { const m = G.ents.find((e) => e.kind === 'boss'), c = G.clouds[0]; return m.state === 'wind' && m.mv === '${mv}' && m.st > 0.3 && c && Math.abs(m.x - c.x) < c.r; })()`, name);
  } expect(errors).toEqual([]); await ctx.close();
});
