import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, press, VIEWPORTS } from './helpers';

// BACKLOG 172 (SPEC M6 验收“声音”): the sounds as they really come out, rendered off line through the game's own mixer
// (`__game.loud`): 落星镇's twelve layers each and together, every sound effect, the four volumes at 0 and 10; and a panel
// button is heard, unless it makes a sound of its own.

const TOWN = Array.from({ length: 12 }, (_, i) => i + 1);

test('落星镇: each of the twelve layers −38 to −24 dBFS, all together at most −3; the 祷词 in the gap of the others', async ({ page }) => {
  const errors = collectErrors(page); await openGame(page);
  const r = await page.evaluate(async (all) => {
    const G = window.__game, one = await Promise.all(all.map((l) => G.loud({ layers: [l] }))), sum = await G.loud({ layers: all });
    const c: number[] = sum.at[11], end = c[1] + G.D.town.sounds['11'].len, rest = all.filter((l) => l !== 11);
    return { one: one.map((m: any) => [m.loud, m.peak]), sum: [sum.loud, sum.peak], pray: await G.loud({ layers: all, only: [11], span: [c[0], end] }), quiet: await G.loud({ layers: all, only: rest, span: [c[0] + 0.02, end] }), off: await G.loud({ layers: all, vol: { ambient: 0 } }), full: await G.loud({ layers: all, vol: { master: 10, ambient: 10 } }) };
  }, TOWN);
  r.one.forEach(([loud, peak]: number[], i: number) => { console.log(`[172] layer ${i + 1}: ${loud.toFixed(1)} dBFS, peak ${peak.toFixed(1)}`); expect(loud, `layer ${i + 1}`).toBeGreaterThanOrEqual(-38); expect(loud, `layer ${i + 1}`).toBeLessThanOrEqual(-24); });
  console.log(`[172] all twelve: ${r.sum[0].toFixed(1)} dBFS, peak ${r.sum[1].toFixed(1)}`);
  expect(r.sum[1]).toBeLessThanOrEqual(-3); expect(r.full.peak).toBeLessThanOrEqual(-1); expect(r.off.peak).toBe(-Infinity);
  expect(r.pray.loud).toBeGreaterThan(-38); expect(r.quiet.peak).toBeLessThan(-60);
  expect(errors).toEqual([]);
});

// BACKLOG 196 (SPEC M7 验收“响度”): what plays at the same time keeps its place in the mix, at the default volumes.
test('落星镇: the twelve layers leave its music heard; a boss: the hero is heard over its music, a hit well over a miss', async ({ page }) => {
  const errors = collectErrors(page); await openGame(page);
  const r = await page.evaluate(async () => {
    const G = window.__game, loud = async (o: object): Promise<number> => (await G.loud(o)).loud, sfx = async (n: string): Promise<number> => loud({ sfx: n });
    const [town, boss, shadow, swing, heavy, jump, land, hit] = await Promise.all([loud({ track: 'town' }), loud({ track: 'boss' }), loud({ track: 'shadow' }), sfx('swing'), sfx('heavy'), sfx('jump'), sfx('land'), sfx('hit')]);
    // (fewer people lit: fewer parts of the music too)
    const amb = await Promise.all([1, 5, 8, 12].map(async (n) => [await loud({ layers: Array.from({ length: n }, (_, i) => i + 1) }), await loud({ track: 'town', tier: G.D.town.tiers.filter(([min]: [number, number]) => n >= min).length - 1 })]));
    return { amb, town, boss, shadow, swing, heavy, jump, land, hit };
  });
  console.log(`[196] ${JSON.stringify(r, (_, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v))}`);
  const [a, m] = r.amb[3]; expect(a - m).toBeLessThanOrEqual(3); // (the fewer lit are only printed: QUESTIONS Q192)
  for (const k of ['swing', 'heavy', 'jump'] as const) { expect(r[k] - r.boss, k).toBeGreaterThanOrEqual(-5); expect(r[k] - r.shadow, k).toBeGreaterThanOrEqual(-5); }
  for (const m of [r.boss, r.shadow]) expect(r.land - m).toBeGreaterThanOrEqual(-8);
  expect(r.hit - r.swing).toBeGreaterThanOrEqual(6);
  expect(errors).toEqual([]);
});

test('every sound effect: heard at the default volumes, at most −1 dBFS at 10 even before the limiter, silent at 0', async ({ page }) => {
  const errors = collectErrors(page); await openGame(page);
  const r = await page.evaluate(async () => {
    const G = window.__game, jobs: [string, object][] = [...Object.keys(G.D.sfx.sounds).map((n): [string, object] => [n, { sfx: n, step: 11 }]), ['skill, 你的影子', { sfx: 'skill', copy: true }], ['lit', { held: 'lit' }]];
    return Promise.all(jobs.map(async ([n, o]) => ({ n, def: await G.loud(o), top: await G.loud({ ...o, raw: true, vol: { master: 10, sfx: 10 } }), noSfx: (await G.loud({ ...o, vol: { sfx: 0 } })).peak, noMaster: (await G.loud({ ...o, vol: { master: 0 } })).peak, others: (await G.loud({ ...o, vol: { music: 0, ambient: 0 } })).peak })));
  });
  for (const s of r) {
    console.log(`[172] ${s.n}: ${s.def.loud.toFixed(1)} dBFS, peak ${s.def.peak.toFixed(1)}, at 10 ${s.top.peak.toFixed(1)}`);
    expect(s.def.peak, s.n).toBeGreaterThan(-35); expect(s.top.peak, s.n).toBeLessThanOrEqual(-1);
    expect(s.noSfx, s.n).toBe(-Infinity); expect(s.noMaster, s.n).toBe(-Infinity); expect(s.others, s.n).toBeCloseTo(s.def.peak, 5);
  }
  expect(r).toHaveLength(247); // four of BACKLOG 337, four of BACKLOG 336, three of BACKLOG 335, three of BACKLOG 334, three of BACKLOG 333, two of BACKLOG 332, three of BACKLOG 331, six of BACKLOG 330, three of BACKLOG 325, five of BACKLOG 324, three of 323, three of 322, six of BACKLOG 319, eight of BACKLOG 318, five of BACKLOG 316, four of BACKLOG 315, one of BACKLOG 312, four of BACKLOG 299, five of BACKLOG 298, three of BACKLOG 297, three of BACKLOG 296, four of BACKLOG 295, five of BACKLOG 294, three of BACKLOG 289, four of BACKLOG 288, two of BACKLOG 287, four of BACKLOG 285, two of BACKLOG 284, eight of the 刺客 (BACKLOG 282), three of BACKLOG 265, three of BACKLOG 264, three of BACKLOG 263, four of BACKLOG 262, seven of BACKLOG 261, six of BACKLOG 260, six of BACKLOG 259, one of BACKLOG 257, four of BACKLOG 254, three of BACKLOG 253, the 魔法师's nine (BACKLOG 247), seven (BACKLOG 249), six (BACKLOG 250) and five (BACKLOG 252); 33, and the 枪手's: five (BACKLOG 202), five (BACKLOG 205), two (BACKLOG 207), two (BACKLOG 208), seven (BACKLOG 209), two (BACKLOG 214), two (BACKLOG 215), one (BACKLOG 216), two (BACKLOG 217), three (BACKLOG 219), three (BACKLOG 220)
  expect(errors).toEqual([]);
});

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: a panel button clicks, not on top of its own sound; the volumes; the long note of the three spots, cut by mute`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `); await openGame(page);
    const audio = () => page.evaluate(() => window.__game.state().audio), clicks = async (): Promise<number> => (await audio()).played.click ?? 0;
    expect((await audio()).vol).toEqual({ master: 8, music: 6, sfx: 8, ambient: 7 });
    await enterDungeon(page, 0, mobile);
    // 三处亮起来: the long note is on until M is pressed (or the 声音 button), and back after
    await page.evaluate(() => { const G = window.__game; Object.assign(G.D.growth.dodge, { min: 1, max: 1 }); G.game.dungeon = 10; G.room(2); });
    await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return b && b.bid === 'shadow' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
    expect((await audio()).held).toBeNull();
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; Object.assign(b, { x: 380, y: 222, z: 0, cd: 99, hp: 1 }); b.tide.t = 99; Object.assign(h, { x: 344, y: 222, face: 1, hp: h.maxHp }); G.hitTarget(h, b, { mult: 1 }, h.x); });
    await expect.poll(async () => (await audio()).held, { timeout: 15_000 }).toBe('lit');
    expect(await page.evaluate(() => window.__game.state().choice.phase)).toBe('lit');
    await page.keyboard.press('KeyM'); await expect.poll(async () => (await audio()).held).toBeNull(); expect((await audio()).gain).toBe(0);
    await page.keyboard.press('KeyM'); await expect.poll(async () => (await audio()).held).toBe('lit');
    expect((await audio()).gain).toBeGreaterThan(0);
    // the page hidden: no more frames are drawn, and the note stops all the same (review 172)
    const hid = await page.evaluate(() => {
      const raf = window.requestAnimationFrame; let kept: FrameRequestCallback | null = null; window.requestAnimationFrame = (f) => { kept = f; return 0; };
      return new Promise<unknown[]>((done) => setTimeout(() => {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
        const s = window.__game.state(), out = [s.audio.held, s.mode, !!kept, s.audio.gain];
        delete (document as any).hidden; document.dispatchEvent(new Event('visibilitychange')); window.requestAnimationFrame = raf; if (kept) raf(kept); done(out);
      }, 300));
    });
    expect(hid).toEqual([null, 'pause', true, 0]); expect((await audio()).gain).toBeGreaterThan(0);
    await page.evaluate(() => { window.__game.goto('town'); }); await expect.poll(async () => (await audio()).held).toBeNull();
    // the same sound twice within `gap` of the audio clock is played once, and on a busy machine that clock can stand still between two presses (CI, BACKLOG 198)
    const gap = JSON.parse(fs.readFileSync('data/sfx.json', 'utf8')).gap as number, apart = async (): Promise<void> => { const t = (await audio()).now as number; await expect.poll(async () => (await audio()).now).toBeGreaterThan(t + gap); };
    await apart(); const n = await clicks(); expect(n).toBeGreaterThan(0);
    await press(page, '#ovTown button[data-act="book"]', mobile); await expect.poll(clicks).toBe(n + 1); await apart();
    await press(page, '#ovBook button[data-act="town"]', mobile); await expect.poll(clicks).toBe(n + 2); await apart();
    // 穿上: the sound of the piece alone
    const top: number = await page.evaluate(() => { const G = window.__game; return G.give(G.D.equipment.find((e: any) => e.slot === 'top' && e.lv === 1 && !e.branch).name); });
    await press(page, '#ovTown button[data-act="equip"]', mobile); await expect.poll(clicks).toBe(n + 3); await apart();
    await page.evaluate(() => { const G = window.__game, w = window as any; w.__eq = G.state().audio.played.equip ?? 0; });
    await press(page, `#ovEquip [data-bag="${top}"]`, mobile); await page.evaluate(() => new Promise((r) => setTimeout(r, 50))); const clicked = await clicks(); await apart(); // (a row of the bag is a button or not)
    await press(page, '#eqWear', mobile);
    await expect.poll(() => page.evaluate(() => (window.__game.state().audio.played.equip ?? 0) - (window as any).__eq)).toBe(1);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 50))); expect(await clicks()).toBe(clicked);
    expect(await page.evaluate(() => window.__game.volume({ sfx: 0, master: 12 }))).toEqual({ master: 10, music: 6, sfx: 0, ambient: 7 });
    expect((await audio()).vol).toEqual({ master: 10, music: 6, sfx: 0, ambient: 7 });
    expect(errors).toEqual([]); await ctx.close();
  });
}
