import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 185 (SPEC M7 验收“遮挡”): the hero 10 px behind somebody big and at most 12 px to either side. The game is frozen and the
// canvas read with and without the hero (`dbg.noHero`, render only): of the hero's own silhouette (read the same way with the
// big one taken off the floor) at least six pixels in ten can be told from the picture without them; with 无敌 or 霸体 on, at
// least eight in ten of the outline's pixels are the outline's colour. All eleven bosses, 夜罚者, 星骸魔像 and 夜魇 on the
// desktop; 你的影子, standing and with the three spots lit, on all three screens.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
type Seen = { body: number; share: number; ring: number; ringShare: number };

/** Measures the hero at (big one's x + dx, y − 10) as it stands now. `status`: null, 'inv' or 'armor'. */
const measure = (page: Page, dx: number, status: null | 'inv' | 'armor') => page.evaluate(async ([dx, status]) => {
  const G = window.__game, h = G.hero, e = (window as any).__big, cv = document.getElementById('cv') as HTMLCanvasElement, c = cv.getContext('2d')!;
  const plain = { x: e.x + (dx as number), y: e.y - 10, z: 0, vx: 0, vy: 0, vz: 0, face: 1, inv: 0, flash: 0, state: 'idle', st: 0, move: null, mkey: null, mt: 0 };
  Object.assign(h, plain, status === 'inv' ? { inv: 1 } : status === 'armor' ? { state: 'move', mkey: 'atk1', move: { ...G.D.moves.atk1, armor: true }, mt: 0.05 } : {});
  const shot = async (o: { hero?: boolean; ring?: boolean; big?: boolean }) => {
    G.dbg.noHero = o.hero === false; G.dbg.noOutline = o.ring === false; const all = [...G.ents], at = all.indexOf(e); if (o.big === false) G.ents.splice(at, 1);
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    const d = c.getImageData(0, 0, cv.width, cv.height).data; if (o.big === false) G.ents.splice(at, 0, e); G.dbg.noHero = G.dbg.noOutline = false; return d;
  };
  const off = (a: Uint8ClampedArray, b: Uint8ClampedArray, i: number) => Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
  const aloneNoRing = await shot({ big: false, ring: false }), alone = await shot({ big: false }), nobody = await shot({ big: false, hero: false }), now = await shot({}), without = await shot({ hero: false });
  const r = { body: 0, share: 0, ring: 0, ringShare: 0 };
  for (let i = 0; i < now.length; i += 4) {
    if (off(aloneNoRing, nobody, i) >= 20) { r.body++; if (off(now, without, i) >= 20) r.share++; }
    if (off(alone, aloneNoRing, i) >= 60) { r.ring++; if (off(now, alone, i) <= 40) r.ringShare++; }
  }
  return { ...r, share: r.share / Math.max(1, r.body), ringShare: r.ringShare / Math.max(1, r.ring) } as Seen;
}, [dx, status] as const);
/** The big one held still in the middle of the floor, the hero beside it, the camera settled; then frozen. */
const pose = async (page: Page) => {
  await page.evaluate(() => { const G = window.__game, e = (window as any).__big; G.game.talk = []; for (const o of G.ents) if (o !== e) Object.assign(o, { x: 1000, cd: 99 }); Object.assign(e, { x: 520, y: 225, z: 0, vx: 0, vy: 0, cd: 99, face: -1 }); Object.assign(G.hero, { x: 520, y: 215, z: 0, state: 'idle', inv: 9 }); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const G = window.__game, e = (window as any).__big; G.game.frozen = true; G.game.stepN = 0; if (e.kind !== 'boss') e.state = 'idle'; });
};
const check = async (page: Page, who: string, statuses = true, at = [0, 12, -12]) => {
  for (const dx of at) { const m = await measure(page, dx, null); console.log(`[185] ${who} ${dx}: ${(m.share * 100).toFixed(0)}% of ${m.body}`); expect.soft(m.body, who).toBeGreaterThan(200); expect.soft(m.share, `${who} ${dx}: the body`).toBeGreaterThanOrEqual(0.6); }
  if (statuses) for (const s of ['inv', 'armor'] as const) { const m = await measure(page, 0, s); console.log(`[185] ${who} ${s}: ${(m.ringShare * 100).toFixed(0)}% of ${m.ring}`); expect.soft(m.ring, `${who} ${s}`).toBeGreaterThan(60); expect.soft(m.ringShare, `${who} ${s}: the outline`).toBeGreaterThanOrEqual(0.8); }
  await measure(page, 0, null);
};
const load = async (page: Page, mobile: boolean, branch = 'blood') => {
  await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, branch });
  await openGame(page); await press(page, '#tCont', mobile); await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.evaluate(() => { Object.assign(window.__game.D.growth.dodge, { min: 1, max: 1 }); });
};
/** The boss of dungeon `dg` itself, or (`again`: beaten before) its 星影. */
const toBoss = async (page: Page, dg: number, again = false) => {
  await page.evaluate(([n, a]) => { const G = window.__game; G.game.frozen = false; G.save.cleared = n + a; G.goto('play', n); G.room(G.state().rooms - 1); G.game.god = true; }, [dg, again ? 1 : 0]);
  await page.waitForFunction(() => { const G = window.__game, b = G.game.boss; if (!b || b.state === 'spawn' || G.game.mode !== 'play') return false; (window as any).__big = b; return true; }, undefined, { polling: 'raf', timeout: 10_000 });
};

for (const part of [0, 1, 2]) test(`d: behind every boss, 夜罚者, 星骸魔像 and 夜魇 (${part + 1}/3)`, async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page); await load(page, false);
  const bosses = await page.evaluate(() => window.__game.D.dungeons.map((d: { boss: string }) => d.boss) as string[]);
  for (const [dg, id] of bosses.entries()) {
    if (dg % 3 !== part) continue;
    await toBoss(page, dg); await pose(page); await check(page, id, true, id === 'cyrus' ? [0, 12, -12, 30, -30] : undefined); await page.screenshot({ path: `${SHOTS}/d_185_${id}.png` });
    if (id === 'cyrus') { await page.evaluate(() => { (window as any).__big.face *= -1; }); await check(page, 'cyrus turned', false, [30, -30]); } // his hourglass is a picture of its own (review 185)
    if (id === 'hawk') { await toBoss(page, dg, true); await pose(page); await check(page, '星影'); await page.screenshot({ path: `${SHOTS}/d_185_shade.png` }); }
    if (id === 'victor') { await page.evaluate(() => Object.assign((window as any).__big, { form: true, phase: 2 })); await check(page, '夜罚者'); await page.screenshot({ path: `${SHOTS}/d_185_punisher.png` }); }
  }
  for (const kind of ['golem', 'wraith'].filter((_, i) => i === part)) {
    await page.evaluate((k) => {
      const G = window.__game; G.game.frozen = false;
      for (const [d, g] of G.D.dungeons.entries()) for (const [r, ws] of g.rooms.entries()) for (const [w, wave] of ws.entries()) if (wave.some(([m]: [string]) => m === k)) { G.goto('play', d); G.room(r); G.wave(w); G.game.god = true; return; }
    }, kind);
    await page.waitForFunction((k) => { const e = window.__game.ents.find((m: { kind: string; state: string }) => m.kind === k && m.state !== 'spawn'); if (!e) return false; (window as any).__big = e; return true; }, kind, { polling: 'raf', timeout: 10_000 });
    await pose(page); await check(page, kind); await page.screenshot({ path: `${SHOTS}/d_185_${kind}.png` });
  }
  expect(errors).toEqual([]);
});

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) test(`${tag}: behind 你的影子, and as it kneels with the three spots lit (${branch})`, async ({ browser }) => {
  const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
  const errors = collectErrors(page, `${tag} `); await load(page, mobile, branch);
  await toBoss(page, 10); await pose(page); await check(page, `${tag} shadow`); await page.screenshot({ path: `${SHOTS}/${tag}_185_shadow.png` });
  await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; G.game.frozen = false; Object.assign(b, { hp: 1, inv: 0 }); b.tide.t = 99; Object.assign(h, { x: 484, y: 225, state: 'idle', inv: 0 }); G.hitTarget(h, b, { mult: 1 }, h.x); });
  await page.waitForFunction(() => { const c = window.__game.game.choice; return c?.phase === 'lit' && c.t > 0.7; }, undefined, { polling: 'raf', timeout: 15_000 });
  await page.evaluate(() => { const G = window.__game; G.game.frozen = true; G.game.stepN = 0; });
  await check(page, `${tag} kneeling`, false); await page.screenshot({ path: `${SHOTS}/${tag}_185_lit.png` });
  expect(errors).toEqual([]); await ctx.close();
});

test('d: in plain sight nothing changes: beside the boss, behind a walking 审判官, and gone in the frames a fallen hero blinks away', async ({ page }) => {
  const errors = collectErrors(page); await load(page, false, 'rune'); await toBoss(page, 10); await pose(page);
  /** Pixels round the hero that differ with and without the redrawing (`behind.alpha` 0: it leaves the body alone). */
  const redrawn = (set: object) => page.evaluate(async (set) => {
    const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, c = cv.getContext('2d')!, A = G.D.view.behind, was = A.alpha; Object.assign(G.hero, set);
    const look = async (a: number) => { A.alpha = a; await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))); return c.getImageData(0, 0, cv.width, cv.height).data; };
    const on = await look(1), off = await look(0); A.alpha = was; let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 6) n++; return n;
  }, set);
  expect(await redrawn({ x: 520, y: 215, inv: 0, state: 'idle' }), 'behind it').toBeGreaterThan(500);
  expect(await redrawn({ x: 690, y: 215 }), 'well to the side').toBe(0);
  const dead = (st: number) => ({ x: 520, y: 215, state: 'dead', st, dead: true });
  expect(await redrawn(dead(6.5 / 16)), 'blinked away').toBe(0); expect(await redrawn(dead(7.5 / 16)), 'and back').toBeGreaterThan(100);
  // a small monster is never big, however high its walk lifts it
  await page.evaluate(() => { const G = window.__game, d = G.D.dungeons.findIndex((g: { rooms: [string, number][][][] }) => g.rooms.flat(2).some(([k]) => k === 'inquisitor')); G.game.frozen = false; G.goto('play', d); G.room(0); G.game.god = true; });
  await page.waitForFunction(() => { const e = window.__game.ents.find((m: { kind: string; state: string }) => m.kind === 'inquisitor' && m.state !== 'spawn'); if (e) (window as any).__big = e; return !!e; }, undefined, { polling: 'raf', timeout: 10_000 });
  await pose(page);
  for (let i = 0; i < 8; i++) { await page.evaluate((k) => Object.assign((window as any).__big, { state: 'walk', vx: 40, anim: k / 8 }), i); expect(await redrawn({ x: 520, y: 215, inv: 0, state: 'idle', dead: false }), `step ${i}`).toBe(0); }
  expect(errors).toEqual([]);
});
