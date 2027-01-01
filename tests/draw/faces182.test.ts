// BACKLOG 182 (docs/ART.md 对话头像): everyone who speaks has a picture, looked at pixel by pixel; and the words of 终幕 that
// used to pile up (playtest 171): what goes as 你的影子 kneels, numbers and pickup lines giving way to the boss's big words.
import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { DARK_GOLD, STEP, VH } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { PEOPLE, STORY } from '../../src/logic/story';
import { ENDINGS } from '../../src/logic/endings';
import { nextWave, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { banner, msg } from '../../src/logic/fx';
import { fixSeed } from '../../src/logic/rng';
import { bannerBox, bossWords, comboBox, dodgeDown, msgBox, overlaps, underWords, type Box } from '../../src/logic/hudDodge';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => { const st: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }; return new Proxy(st, { get: (t, k: string) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
let F: typeof import('../../src/render/faces');
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); F = await import('../../src/render/faces'); });

const PAPERS = ['plan', 'letter'], WHO = Object.keys(PEOPLE).filter((id) => !PAPERS.includes(id));
const at = (p: Pix, x: number, y: number): number => p.data[y * p.w + x];
/** Pixels of any of `cols` in the box x0..x1, y0..y1. */
const count = (p: Pix, cols: string[], [x0, x1, y0, y1]: number[] = [1, 22, 1, 22]): number => { const c = cols.map(pixel); let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (c.includes(at(p, x, y))) n++; return n; };

describe('对话头像', () => {
  it('everyone in people.json has one, 37 of them, and so has every speaker of a line', () => {
    expect(WHO).toHaveLength(37); // 罗兰 (324), 戈德温 (317), 艾薇 (289), 多萝西 (288), 渡鸦夫人 (287), 独眼凯 (283), 卢恩 (253), 奥托 (BACKLOG 207), 吉莉 (208), 杰西 (209), 温蒂 (248), 伊莎贝拉 (252)
    for (const id of [...Object.keys(PEOPLE), ...Object.values(STORY.lines).map(([who]) => who)]) expect(F.hasFace(id), id).toBe(true);
    expect(F.hasFace('nobody')).toBe(false); expect(F.faceOf('nobody')).toBeNull();
  });

  it('24 × 24, filled to its iron frame of dark gold, the hero\'s alone in starlight gold; no two alike', () => {
    const star = pixel('#ffd36b'), seen = new Set<string>();
    for (const id of WHO) {
      const p = F.paintFace(id); expect([p.w, p.h, p.data.length], id).toEqual([24, 24, 576]); expect(p.data.includes(0), id).toBe(false);
      for (const i of [5, 12, 18]) for (const [x, y] of [[i, 0], [0, i]]) expect(at(p, x, y), id).toBe(id === 'hero' ? star : pixel(DARK_GOLD));
      if (id !== 'hero') for (const c of ['#ffd36b', '#fff6d8', '#ffd23f']) expect(p.data.includes(pixel(c)), `${id} ${c}`).toBe(false);
      expect(new Set(p.data).size, id).toBeGreaterThan(8);
      seen.add(p.data.join());
    }
    expect(seen.size).toBe(37);
  });

  it('at most 24 colours a figure (docs/ART.md 像素的规矩), the frame, the ground behind and the ink line not counted', () => {
    const drawn = [...WHO.map((id) => F.paintFace(id)), ...PAPERS.map((id) => F.paintFace(id)), ...(['blood', 'rune', 'saint', 'cannon', 'clock', 'pistol'] as const).flatMap((l) => [F.paintFace('hero', l), F.paintFace('hero', l, true), F.paintFace('shadow', l)])];
    const ground = ['#232a4a', '#1a2040', '#10142a', '#2a0f18', '#3f7f96'].map(pixel);
    drawn.forEach((p, i) => { const cols = new Set<number>(); for (let y = 1; y < 23; y++) for (let x = 1; x < 23; x++) cols.add(at(p, x, y)); for (const c of [0, ...ground]) cols.delete(c); expect(cols.size, `${i} ${WHO[i] ?? ''}`).toBeLessThanOrEqual(24); });
  });

  it('图纸 and 请帖 are a sheet of paper with no frame', () => {
    for (const id of PAPERS) { const p = F.paintFace(id); expect(F.isPaper(id)).toBe(true); for (const [x, y] of [[0, 0], [12, 0], [0, 12], [23, 23]]) expect(at(p, x, y), id).toBe(0); expect(count(p, ['#d8c49a', '#efe3c8'])).toBeGreaterThan(100); }
  });

  it('the marks of docs/ART.md\'s table are there, big enough to see', () => {
    // person: [what, its colours, at least so many pixels, where]
    const marks: Record<string, [string, string[], number, number[]?][]> = {
      hero: [['white hair', ['#f4eee2', '#cfc8cc'], 60], ['red scarf', ['#ff7a3a', '#e8551f'], 25, [1, 22, 16, 22]], ['starlight in the eyes', ['#ffd36b'], 4, [9, 16, 10, 13]]],
      mag: [['braid', ['#c4c2cc', '#94929e'], 60], ['scarf', ['#ff7a3a', '#e8551f'], 12], ['the lamp on the hook', ['#ff9a3a', '#ffd9a0'], 6, [16, 22, 3, 10]]],
      pip: [['glasses', ['#d9b45c', '#a8823a'], 14, [6, 18, 8, 13]], ['their glint', ['#f2f8ff'], 4], ['quill', ['#efe3c8', '#d0c09a'], 8, [1, 7, 2, 14]]],
      hock: [['beard', ['#e4e0d8', '#b4afae'], 35], ['lamplight on the chin', ['#ffc890', '#ff9a3a', '#ffd9a0'], 12, [6, 17, 16, 22]], ['brim', ['#6e6688', '#3f3954'], 40, [1, 22, 1, 10]]],
      bruno: [['beard', ['#8a4e2c', '#633520'], 40], ['soot, on the lit side', ['#33262a', '#5a4038'], 9, [6, 13, 3, 13]]],
      tilly: [['the gap in her teeth', ['#1c1018'], 1, [12, 12, 14, 14]], ['the teeth by it', ['#ffffff'], 4, [10, 15, 14, 14]], ['the gap two px wide', ['#1c1018'], 4, [11, 12, 13, 14]], ['the bag of sweets by her shoulder', ['#e88aa0', '#fbe6dc', '#ffd9a0'], 30, [14, 22, 14, 22]]],
      harold: [['goggles', ['#d9b45c', '#5a8a98', '#cfe6ea'], 16, [6, 18, 4, 8]], ['collar', ['#7c8cc8', '#5a6aa8'], 25, [1, 22, 14, 22]]],
      finn: [['hat', ['#a8489a', '#7a2a6a'], 25], ['feather', ['#8ad0a0', '#3f9468'], 8], ['lute', ['#46301f', '#6b4a2f'], 12, [15, 22, 10, 22]]],
      lyra: [['drum', ['#efe3c8'], 40, [12, 22, 13, 22]], ['its jingles', ['#ecca80'], 6, [12, 22, 13, 22]], ['one brow up', ['#561a2a'], 3, [13, 16, 7, 8]]],
      grin: [['goggles', ['#d9b45c', '#8ab0c0', '#f2f8ff'], 16, [6, 18, 4, 9]], ['grease', ['#3a2c28'], 7], ['grin', ['#ffffff'], 8]],
      toby: [['bucket', ['#a4a8b2', '#6e727e'], 60], ['big eyes', ['#ffffff', '#1c1018'], 20, [7, 17, 10, 14]], ['drumstick', ['#f0d8a8', '#c09a60'], 6]],
      amy: [['cap', ['#5a6aa8', '#3a4a8a'], 25, [1, 22, 1, 8]], ['ink on the nose', ['#1c2a5a'], 3, [11, 15, 11, 14]], ['books', ['#a83c44', '#3f8a68', '#d9b45c'], 25]],
      king: [['crown', ['#d0aa58', '#a07a34'], 25, [1, 22, 1, 7]], ['beard', ['#e4e0d8', '#b4afae'], 60]],
      selene: [['horns', ['#d8c8a4'], 10], ['scar', ['#a83440'], 6], ['scales', ['#e05048', '#a82830'], 35, [1, 22, 15, 22]]],
      ona: [['cloth over the eyes', ['#8a84a0', '#5a5470'], 18, [5, 18, 8, 13]], ['lens', ['#d8c49a', '#f6ecd0'], 18, [14, 22, 1, 9]]],
      buck: [['two slits', ['#140a0e', '#ff9a3a'], 12, [7, 17, 10, 11]], ['scarf', ['#ff5a48', '#d92b2b'], 20], ['sparks', ['#ff7a2a', '#ffb347', '#fff0d0'], 9, [16, 22, 1, 6]]],
      baul: [['the brass tooth', ['#f0b030', '#ffe08a'], 4, [10, 13, 14, 17]], ['monocle', ['#ecca80', '#a8c0c8', '#f2f8ff'], 20, [12, 18, 7, 13]], ['collar', ['#ecca80', '#c9a24a'], 25, [1, 22, 16, 22]]],
      reynard: [['gold hair', ['#ecca70', '#b88c3c'], 30], ['gorget', ['#ece4d0', '#bfb498'], 50, [1, 22, 14, 22]]],
      cyrus: [['the white half', ['#f0ece0', '#b4afa6'], 40, [1, 11, 1, 20]], ['the black half', ['#32262c', '#54444a'], 40, [11, 22, 1, 20]], ['hourglass', ['#c4b080', '#3a4470'], 12, [15, 22, 1, 11]]],
      victor: [['scar', ['#7a2e30'], 5], ['chain', ['#b8bcc4', '#6a6e78'], 25], ['cold light', ['#5fd0e0', '#a8eef6'], 20]],
      augustine: [['white hair and beard', ['#f4f2ec', '#cac6c0'], 70], ['level mouth', ['#6a4038'], 5, [10, 14, 14, 14]]],
      ulf: [['tattoos', ['#c8202c'], 15], ['plaits', ['#ece8de', '#bdb7b0'], 25], ['wolf\'s eyes', ['#d8a040'], 4, [1, 22, 1, 7]]],
      morgan: [['pale chin', ['#dcc4b0', '#b4988a'], 15], ['soul lantern', ['#bcd7ff', '#f2f8ff', '#7a9ce0'], 20]],
      katherine: [['bun', ['#e4e4ec', '#b0b0bc'], 12, [7, 16, 1, 5]], ['white crown', ['#fffaf0'], 12, [1, 9, 15, 21]]],
      otto: [['soot', ['#4a3c38', '#33262a'], 40, [6, 18, 5, 17]], ['cotton in the ears', ['#f0ece0'], 6], ['pipe', ['#8a6440', '#6b4a2f'], 14, [13, 22, 12, 20]], ['clean round the eyes', ['#e6b48c'], 6, [7, 17, 8, 12]]],
      gilly: [['goggles over half the face', ['#9cb4c4', '#5a7890', '#f4f0e0'], 20, [6, 18, 9, 14]], ['grey curls', ['#c8c4cc', '#96929e'], 35], ['flier on top', ['#c9a24a', '#e0c088'], 12, [6, 18, 1, 4]]],
      jesse: [['wide sand hat', ['#c8a878', '#94744c', '#5e4630'], 60, [1, 22, 1, 10]], ['straw in the mouth', ['#d9c45c', '#f0e08a'], 7, [14, 22, 12, 17]], ['a week\'s beard', ['#8a5a40'], 12]],
      wendy: [['hat with its point fallen in', ['#7684b0', '#4a5680', '#2c3452'], 70, [1, 22, 1, 8]], ['one eyebrow', ['#4a3626'], 5, [8, 11, 9, 10]], ['the scorch where the other was', ['#c86a50'], 3, [13, 16, 8, 10]], ['cork and its smoke', ['#b08a5c', '#a9b86a', '#8d8f99'], 10, [14, 22, 5, 16]]],
      corva: [['half a mask', ['#5c5a78', '#35334e', '#201e36'], 40, [7, 19, 8, 14]], ['a dark mouth', ['#5a1626', '#7c2238'], 7, [10, 16, 14, 17]], ['a collar of feathers higher than the head', ['#4a4468', '#2b2844', '#1a1830', '#8a4f7c'], 8, [1, 22, 1, 4]], ['a crow at its edge', ['#0e0c1a'], 10, [15, 22, 1, 6]]],
      dorothy: [['a leather beak', ['#a47c54', '#76583a', '#4a3626'], 40, [8, 22, 5, 15]], ['small round glasses on it', ['#d9b45c', '#24343c', '#d8eef0'], 24, [9, 20, 6, 12]], ['a length of green snake', ['#b6e04a', '#7fa334', '#4c6420'], 25, [10, 22, 15, 22]]],
      ivy: [['two bars of mud', ['#7a5a3c', '#5a4028', '#3c2a1a'], 14, [7, 17, 8, 13]], ['a bow behind the shoulder, skins on its string', ['#c79a64', '#9a7044'], 24, [1, 6, 1, 22]], ['grey fur', ['#e6e0d4', '#b0a89e', '#746e6a'], 40, [3, 20, 5, 21]]],
      roland: [['white hair combed back', ['#f0ead8', '#cdc6b6', '#96907f'], 60, [3, 20, 1, 9]], ['one side of it singed', ['#4a3c36'], 8, [3, 8, 6, 14]], ['the collar of bronze scales', ['#d39a74', '#a4563c', '#4a3020'], 50, [1, 22, 16, 22]], ['an old eye over his shoulder', ['#e8a03a'], 5, [15, 22, 5, 9]]],
      godwin: [['the beard over the gorget', ['#f0ead8', '#d4ccb6', '#a49a84'], 60, [6, 18, 12, 22]], ['an ear turned to you', ['#b4826a', '#dcae8a', '#7e5646'], 12, [4, 7, 9, 14]], ['dull silver-grey shoulders', ['#9a9ca6', '#6c6e7a', '#444652'], 50, [1, 22, 16, 22]]],
      kai: [['the patch', ['#4a2c1c', '#2a1810'], 18, [7, 13, 8, 13]], ['a copper coin on it', ['#c07a48', '#eab07c', '#8a4e2a'], 4, [8, 11, 9, 12]], ['one corner of the mouth up', ['#6e2e2a'], 6, [10, 16, 13, 15]], ['the collar up round the ears', ['#8f6a46', '#664830', '#3e2a1c'], 60, [1, 22, 11, 20]]],
      luen: [['a light on the shoulder', ['#efe3c8', '#fffaf0', '#d8d0b8'], 18, [1, 8, 11, 18]], ['a tuning fork at the end of the plait', ['#d9b45c'], 5, [10, 14, 19, 22]], ['pale hair', ['#d8d2c0', '#a8a08c'], 18, [6, 18, 2, 11]]],
      isabella: [['red on the left', ['#d8465a', '#a02a40'], 45, [1, 11, 1, 22]], ['ice blue on the right', ['#dcebff', '#9cbcf0'], 45, [12, 22, 1, 22]], ['a bent badge', ['#d9b45c', '#6a4e20'], 8, [9, 16, 17, 22]]],
      shadow: [['two cold eyes', ['#5fd0e0'], 8, [8, 16, 10, 13]]],
    };
    expect(Object.keys(marks).sort()).toEqual([...WHO].sort());
    for (const [id, list] of Object.entries(marks)) { const p = F.paintFace(id); for (const [what, cols, n, box] of list) expect(count(p, cols, box), `${id}: ${what}`).toBeGreaterThanOrEqual(n); }
  });

  it('诺瓦 follows the branch, 血刃\'s eyes red in 血怒; 你的影子 has the same outline and nothing of a face but the eyes', () => {
    const looks = (['none', 'blood', 'rune', 'saint', 'gunner', 'cannon', 'clock', 'pistol', 'mage', 'element', 'summon', 'chrono', 'assassin', 'raven', 'venom', 'hunter'] as const).map((l) => F.paintFace('hero', l).data.join()); expect(new Set(looks).size).toBe(16);
    const red = pixel('#e02834'); expect(F.paintFace('hero', 'blood', true).data.includes(red)).toBe(true); expect(F.paintFace('hero', 'blood').data.includes(red)).toBe(false);
    for (const l of ['none', 'saint'] as const) {
      const h = F.paintFace('hero', l), s = F.paintFace('shadow', l), ground = ['#232a4a', '#1a2040'].map(pixel); let differ = 0;
      for (let y = 1; y < 23; y++) for (let x = 1; x < 23; x++) if (!ground.includes(at(h, x, y)) && ground.includes(at(s, x, y))) differ++; // (one way: 剑圣's coat has the ground's own blue in it)
      expect(differ, l).toBe(0); expect(count(s, ['#5fd0e0'])).toBe(8);
      for (const c of ['#f0c09a', '#e8551f', '#f4eee2']) expect(s.data.includes(pixel(c)), `${l} ${c}`).toBe(false);
    }
  });
});

const run = (sec: number, each?: () => boolean | void): void => { for (let t = 0; t < sec; t += STEP) { tick(STEP); if (each?.()) return; } };
const HOLE = DEFAULT_DATA.dungeons.findIndex((d) => d.boss === 'shadow');
beforeEach(() => {
  fixSeed(182); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {};
  Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 42, branch: 'blood' }); save.flags.awakened = true; for (const w of ENDINGS.lamps) save.flags.rescued[w] = true;
  Object.assign(game, { god: true, slowmo: false, frozen: false, freeSkills: false, dojo: null, train: null, well: null, choice: null, diff: 'normal' });
});
afterEach(() => { fixSeed(null); game.choice = null; game.god = false; W.D = clone(DEFAULT_DATA); });

/** Its 夜潮 interrupted by a real heavy hit with a lamp left, then the blow that takes its last HP. */
function fellOnBreak(): void {
  resetRun(); game.dungeon = HOLE; skipToRoom(2); const b = game.boss!, h = W.hero!; run(6, () => b.state !== 'spawn'); run(4); game.talk = [];
  const mv = Object.entries(W.D.bosses.shadow.attacks).find(([, A]) => A.timed)![0];
  Object.assign(b, { state: 'wind', mv, st: 0.4, brkCd: 0, x: 400, y: 222, hp: b.maxHp, phase: 2 }); Object.assign(h, { x: 366, y: 222, z: 0, face: 1, state: 'idle', move: null });
  hitTarget(h, b, W.D.moves.atk3.hits![0], h.x); expect(b.state).toBe('interrupted'); expect(game.talk.map((t) => t.key)).toEqual(['lamp.' + b.tide!.lit!.who]);
  run(0.2); b.hp = 1; hitTarget(h, b, { mult: 1 }, h.x); expect(b.dead).toBe(true);
}

describe('你的影子 has no HP left (playtest 171, 6)', () => {
  it('the lamp\'s line goes at once and was not said; "……不。" comes as it kneels, at 0.8 s; the next fight starts with that line', () => {
    fellOnBreak(); const who = game.choice!.e.tide!.lit!.who;
    expect(game.talk).toEqual([]); expect(save.flags.seen).not.toContain('lamp.' + who);
    let said = -1; run(4, () => { if (game.talk[0]?.key === 'hole.still') { said = game.choice!.age; return true; } return false; });
    expect(said).toBeGreaterThanOrEqual(0.8 - 1e-6); expect(said).toBeLessThan(0.8 + STEP * 2);
    game.choice = null; resetRun(); game.dungeon = HOLE; skipToRoom(2); expect(game.boss!.tide!.lamps[0]).toBe(who);
  });
  it('a line heard out stays said', () => {
    save.flags.seen.push('lamp.hock'); fellOnBreak(); expect(save.flags.seen).toContain('lamp.hock');
  });
  it('potions still work and put up none either', () => {
    fellOnBreak(); run(2); W.items = []; W.nums = []; const h = W.hero!; for (const k of ['hp', 'mp'] as const) W.items.push({ isItem: true, k, v: 1, x: h.x, y: h.y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 });
    run(1, () => { expect(W.nums).toEqual([]); }); expect(W.items).toEqual([]);
  });
  it('gold still counts but puts up no number until the room is left; before, it does', () => {
    const coin = (): void => { const h = W.hero!; W.items.push({ isItem: true, k: 'gold', v: 57, x: h.x, y: h.y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 }); };
    const golds = (): number => W.nums.filter((n) => n.kind === 'gold').length;
    fellOnBreak(); run(2); W.items = []; W.nums = []; const g0 = save.gold; coin(); run(1, () => { expect(golds()).toBe(0); }); expect(save.gold).toBe(g0 + 57);
    game.choice = null; resetRun(); game.dungeon = 0; nextWave(); W.nums = []; coin(); let up = 0; run(1, () => { up = Math.max(up, golds()); }); expect(up).toBe(1);
  });
});

describe('the boss\'s big words (playtest 171, 7 and 8)', () => {
  it('"首领来袭" and "狂暴了！" are; a room\'s number is not', () => {
    resetRun(); game.dungeon = HOLE; nextWave(); expect(game.banner).toBeTruthy(); expect(bossWords()).toBe(false);
    skipToRoom(2); expect(bossWords()).toBe(true); const b = game.boss!; run(6, () => b.state !== 'spawn'); run(3); expect(bossWords()).toBe(false);
    b.hp = b.maxHp * 0.49; run(3, () => b.phase === 2); expect(bossWords()).toBe(true);
  });
  it('numbers in their band are down to 40%, clear of it or with other words up not', () => {
    for (const top of [0, 50]) {
      const b = bannerBox(480, top), mid = b.y + b.h / 2; banner('x', true);
      expect(underWords(mid, 9, top)).toBe(0.4); expect(underWords(b.y - 4, 9, top)).toBe(0.4); expect(underWords(b.y - 6, 9, top)).toBe(1); expect(underWords(b.y + b.h + 6, 9, top)).toBe(1);
      banner('x'); expect(underWords(mid, 9, top)).toBe(1); game.banner = null; expect(underWords(mid, 9, top)).toBe(1);
    }
  });
  it('the last room\'s pickup lines stop where they are until the words are gone, then run on', () => {
    resetRun(); game.dungeon = HOLE; skipToRoom(2); game.msgs = []; msg('a'); expect(bossWords()).toBe(true);
    run(1.5); expect(game.msgs[0].t).toBe(0); run(5, () => !bossWords()); expect(game.msgs).toHaveLength(1); run(1); expect(game.msgs[0].t).toBeGreaterThan(0.5); run(4); expect(game.msgs).toEqual([]);
  });
  it('wherever the speaker stands, on all three screens, a bubble covers neither the boss\'s bar, the words, the lines nor the combo count', () => {
    for (const [w, top] of [[480, 0], [320, 50]] as const) for (const lines of [0, 1, 4]) {
      const bar: Box = { x: top ? 74 : 181, y: top ? 53 : 7, w: 172, h: 9 }, all = [bar, lines ? msgBox(w, top, lines, 130) : bannerBox(w, top), comboBox(w, top, 124)];
      for (const [bw, bh] of [[60, 24], [180, 38], [230, 46]]) for (let y = top + 2; y < top + 200; y += 3) for (let x = 3; x < w - bw; x += 20) {
        const box = { x, y, w: bw, h: bh }, at2 = { ...box, y: dodgeDown(box, all, top + VH - 1) }; for (const o of all) expect(overlaps(at2, o), JSON.stringify([w, lines, box, o])).toBe(false);
      }
    }
  });
});
