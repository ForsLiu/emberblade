import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 261: the 奇术师's three of chapter two in the 修炼场, by real keys: two doors, into one and out of the other, a 傀儡's light sent back at it; the way back three seconds,
// the HP with it, his 旧我 all at once; the clock face on the floor, whoever is in it slowed. Then 星塔: a 旧我 beside a 时之残影. Pictures, the HUD, the words.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 's', 'f', `return ${src}`) as (g: E, h: E, s: E, f: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game, s = G.state(); if (ok(G, G.hero, s, s.fold)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/261_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const key = async (page: Page, k: string): Promise<void> => { const code = await page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k); await idle(page); await page.keyboard.press(code); };
const stand = (page: Page, x: number, y: number, face = 1): Promise<void> => page.evaluate(([X, Y, F]) => { const G = window.__game, h = G.hero; h.x = X; h.y = Y; h.face = F; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }, [x, y, face]);
const hold = async (page: Page, k: string, ms: number): Promise<void> => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((s) => window.__game.stats().moves[s]?.dmg ?? 0, k);
async function dojo(page: Page): Promise<{ x: number; y: number }> {
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as E).__n = { n: 0, frames: [] as number[] });
    for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; }
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); });
  });
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '奇术师' }); await page.click('#dkToggle'); await idle(page);
  return page.evaluate(() => { const p = window.__game.ents.find((e: E) => e.kind === 'post'); return { x: p.x, y: p.y }; });
}

test('d: 传送门: in at one, out of the other; a 傀儡\'s light comes back at it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), mid = await dojo(page), x0 = mid.x - 150;
  await stand(page, x0, mid.y); await key(page, 'portal'); await shot(page, `h.mkey === 'portal' && h.mt > 0.1 && h.mt < 0.16`, 'portal_ring'); await shot(page, `f.portal && h.mt > 0.2`, 'portal_open'); await idle(page); await page.waitForTimeout(300); await shot(page, 'true', 'portal');
  await hold(page, 'ArrowLeft', 250); await page.keyboard.down('ArrowRight'); await shot(page, `h.x > f.portal.doors[1].x - 2`, 'portal_through'); await page.keyboard.up('ArrowRight'); expect(await page.evaluate(() => window.__game.hero.x)).toBeGreaterThan(x0 + 160);
  // back at the first, a 傀儡 on the far side shoots into the other
  await idle(page); await stand(page, x0 - 40, mid.y); await page.evaluate(() => { const G = window.__game; for (const e of G.ents) if (e.kind === 'post') e.remove = true; G.dojo.spawn('construct'); }); await page.waitForTimeout(500);
  await page.evaluate(([x, y]) => { const G = window.__game, e = G.ents.find((q: E) => q.kind === 'construct'); Object.assign(e, { x: x + 300, y, cd: 0, inv: 0 }); }, [x0, mid.y]); await shot(page, `E.projs.some((p) => p.k === 'orb')`, 'orb_in'); await shot(page, `E.projs.some((p) => p.k === 'back' && Math.abs(p.x - p.x0) > 40)`, 'orb_out'); await expect.poll(() => dmg(page, 'portal')).toBeGreaterThan(0);
  expect(errors).toEqual([]); await ctx.close();
});

test('d: 逆转 with two 旧我 waiting, 时差 with three in it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), mid = await dojo(page);
  await page.evaluate(([x, y]) => { const G = window.__game; for (let i = 0; i < 2; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = x + (i - 1) * 40; e.post.hy = e.y = y + [0, 8, -8][i]; }); }, [mid.x, mid.y]);
  await stand(page, mid.x - 160, mid.y); await page.waitForTimeout(400); const x0 = await page.evaluate(() => window.__game.hero.x); await page.waitForTimeout(300); await hold(page, 'ArrowRight', 900); await key(page, 'gust'); await idle(page); await page.evaluate(() => { const h = window.__game.hero; h.hp = Math.round(h.maxHp * 0.4); }); await key(page, 'slit'); await idle(page);
  await key(page, 'turnBack'); await shot(page, `h.mkey === 'turnBack' && h.mt > 0.02 && h.mt < 0.06`, 'turn_glass'); await shot(page, `h.mkey === 'turnBack' && h.mt > 0.15`, 'turn'); await shot(page, `h.mkey === 'turnBack' && h.mt > 0.26`, 'turn_far'); await idle(page); await shot(page, 'true', 'turned');
  const r = await page.evaluate(() => ({ x: window.__game.hero.x, hp: window.__game.hero.hp / window.__game.hero.maxHp, waits: window.__game.state().pasts.filter((q: E) => q.left > 0).length })); expect(r.x).toBeLessThan(x0 + 60); expect(r.hp).toBeGreaterThan(0.9); expect(r.waits).toBe(0);
  // 时差, and out of it
  await stand(page, mid.x - 20, mid.y); await key(page, 'drift'); await shot(page, `h.mkey === 'drift' && h.mt > 0.17 && h.mt < 0.24`, 'drift_draw'); await shot(page, `f.drift > 0 && h.mt > 0.3`, 'drift_open'); await idle(page); await page.waitForTimeout(400);
  const at = await page.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, k: c.width / 480, v: c.height / 270 }; }); await shot(page, 'f.inDrift', 'drift'); await page.evaluate(() => { window.__game.game.frozen = true; }); await page.waitForTimeout(80);
  let told = false; for (let x = 112; x < 150 && !told; x += 2) { await page.mouse.move(at.x + x * at.k, at.y + 34 * at.v); await page.waitForTimeout(40); told = ((await page.locator('#skillTip').textContent()) ?? '').includes('冷却快 2 倍'); } expect(told).toBe(true); await page.screenshot({ path: `${SHOTS}/261_d_status.png` }); await page.mouse.move(at.x + 240 * at.k, at.y + 100 * at.v); await page.evaluate(() => { window.__game.game.frozen = false; });
  await page.evaluate(() => { (window as E).__n.frames = []; }); for (const k of ['gravity', 'slit', 'gust']) await key(page, k); await page.waitForTimeout(700); await shot(page, `f.drift > 0`, 'drift_busy'); const p95 = await page.evaluate(() => { const l = [...(window as E).__n.frames].sort((a: number, b: number) => a - b); return l[Math.floor(l.length * 0.95)] as number; }); console.log(`[261] 时差: ${p95} canvas calls`); expect(p95).toBeLessThanOrEqual(1500);
  await idle(page); await page.keyboard.press('KeyK'); for (const [k, line] of [['portal', '敌人的光弹、子弹进了门，打他们自己人。'], ['turnBack', '没放的旧我，马上放出来。'], ['drift', '你在里面，冷却快 2 倍。']] as const) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(line); await page.screenshot({ path: `${SHOTS}/261_d_tip_${k}.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});

test('d: 王道关 is open to a 魔法师; in 星塔 his 旧我 stand beside 时之残影', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  const go = (sel: string): Promise<void> => press(page, sel, false);
  await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="mage"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
  await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true); await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 6, lv: 26, started: true, finished: true }); G.branch('chrono'); G.goto('town'); }); await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await go('#ovTown button[data-act="depart"]'); await expect(page.locator('#dgList button[data-dg="5"]')).toBeEnabled(); expect(await page.locator('#dgList button[data-dg="7"]').getAttribute('data-lock')).toBe('先打通星塔'); await page.screenshot({ path: `${SHOTS}/261_d_select.png` }); await go('#dgList button[data-dg="6"]'); await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play'); expect(await page.evaluate(() => window.__game.game.dungeon)).toBe(6);
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.room(1); }); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'echo').length)).toBeGreaterThan(0); await page.evaluate(() => { const G = window.__game, h = G.hero; h.x = 420; let i = 0; for (const e of G.ents) if (e.kind === 'echo') Object.assign(e, { x: 480 + 50 * i++, y: h.y + 6 * i, hp: 1e6, maxHp: 1e6 }); else if (e.kind !== 'prop') e.remove = true; });
  await page.waitForTimeout(700);
  for (let i = 0; i < 5; i++) { // struck out of it by those beside him, or on a slow machine, there is no 旧我 left waiting by now (CI, PR 317): once more
    await page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }); await key(page, 'gust'); await idle(page); await hold(page, 'ArrowUp', 250); await key(page, 'slit'); await idle(page); await hold(page, 'ArrowDown', 300);
    if (await page.evaluate(() => (window.__game.state().pasts as E[]).some((q) => q.left > 0.3))) break;
  }
  await shot(page, `s.pasts.filter((q) => q.left > 0).length >= 1 && E.ents.some((e) => e.kind === 'echo')`, 'echoes'); await shot(page, `s.pasts.some((q) => q.left < 0) || s.pasts.length === 0`, 'echoes_strike');
  expect(errors).toEqual([]); await ctx.close();
});
