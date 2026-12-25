// BACKLOG 197, 198 (SPEC M7 验收“商店素材”): store/ holds what its list says, in the sizes the shop wants, and nothing that gives the end away.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_DATA } from '../../src/logic/data';
// @ts-expect-error a plain script, without types
import * as R from '../../scripts/store/rules.mjs';
import { cell, TITLE_H, TITLE_W, XING, ZHUI } from '../../scripts/store/paint/words';

interface File { file: string; what: string; w: number; h: number; secs?: number }
const read = (f: string): Buffer => fs.readFileSync(`store/${f}`), list = JSON.parse(read('清单.json').toString()) as File[], FILES = R.FILES as File[];

describe('store/', () => {
  it('the list is what the script makes: 10 screenshots, 3 clips, K1 to K8, no K9, the seven banners; nothing else lies there', () => {
    expect(list.map(({ secs: _, ...f }) => f)).toEqual(FILES);
    expect(list.filter((f) => f.file.startsWith('shots/'))).toHaveLength(10); expect(list.filter((f) => f.file.startsWith('clips/'))).toHaveLength(3);
    expect(list.filter((f) => f.file.startsWith('art/')).map((f) => f.file)).toEqual(['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8'].map((k) => `art/${k}.png`));
    expect(Object.fromEntries(list.filter((f) => f.file.startsWith('banners/')).map((f) => [f.what, [f.w, f.h]]))).toEqual({ 小横幅: [462, 174], '头图、库头图': [920, 430], 主横幅: [1232, 706], 竖横幅: [748, 896], 库封面: [600, 900], 库背景: [3840, 1240], 库标志: [1280, 720] });
    const there = (fs.readdirSync('store', { recursive: true, withFileTypes: true })).filter((d) => d.isFile()).map((d) => `${d.parentPath}/${d.name}`.replace(/\\/g, '/').replace(/^store\//, ''));
    expect(there.sort()).toEqual([...list.map((f) => f.file), '介绍.md', '清单.json'].sort());
  });
  it('every file has its size, the clips 5 to 8 seconds; 15 MB in all at most', () => {
    let all = 0; for (const f of list) { const b = read(f.file); all += b.length; expect(R.flaw(f, b), f.file).toBe(''); if (f.secs !== undefined) expect(f.secs).toBeCloseTo(R.webmSize(b).secs, 0); }
    expect(all).toBeLessThanOrEqual(15 * 1024 * 1024);
  });
  it('a wrong size or length is found', () => {
    const png = list[0], clip = list.find((f) => f.file.endsWith('.webm'))!;
    expect(R.flaw({ ...png, w: 1280 }, read(png.file))).toContain('not 1280'); expect(R.flaw({ ...clip, h: 1 }, read(clip.file))).toContain('810, not 1440×1');
  });
  it('介绍.md is docs/STORY.md’s 商店页 word for word with v1.1’s changes, without 月', () => {
    const text = read('介绍.md').toString(), story = fs.readFileSync('docs/STORY.md', 'utf8');
    expect(text).toBe(R.intro(story));
    // every line stands in STORY as it is, but for the features, each of which does
    for (const l of text.split('\n').slice(1)) if (!l.includes('**特点**')) expect(story, l).toContain(l.replace(/^ *- /, '').replace('十六套套装，二十把史诗', '十套套装，十把史诗').trim()); /* (the numbers its v1.1 section changes) */ else for (const p of l.split('）：')[1].split('／')) expect(story, p).toContain(p);
    for (const now of ['**另一个职业，另一种活法。**', '两个职业，六个分支', '十六套改变技能形态的套装，二十把改变打法的史诗', '十六套套装，二十把史诗。']) expect(text).toContain(now); for (const was of ['三个分支', '，十把改变', '／十套改变']) expect(text).not.toContain(was);
    expect(() => R.intro(story.replace('“三个分支，各有', '“四个分支，各有'))).toThrow('has no one');
    for (const k of ['一句话', '短介绍', '长介绍', '特点', '要求', '标签']) expect(text).toContain(`**${k}**`);
    expect(text + JSON.stringify(list)).not.toContain('月');
  });
});

describe('the title in dots (docs/ART.md 商店页的图)', () => {
  it('two words of 32×32 cells, ivory above and dark gold below, a wine-red edge to the lower right', () => {
    for (const w of [ZHUI, XING]) { expect(w).toHaveLength(32); for (const row of w) expect(row).toMatch(/^[#.]{32}$/); }
    const first = (ys: number[]): string => { for (const y of ys) for (let x = 0; x < TITLE_W; x++) if (cell(x, y) && !/^#(6e1a2a|3e0e1a)$/.test(cell(x, y))) return cell(x, y); return ''; }, rows = [...Array(TITLE_H).keys()];
    expect(first(rows)).toBe('#f8f0de'); expect(first(rows.reverse())).toBe('#b08d57');
    let edge = 0; for (let y = 1; y < TITLE_H; y++) for (let x = 1; x < TITLE_W; x++) if (cell(x, y) === '#6e1a2a') { edge++; expect(cell(x - 1, y) || cell(x, y - 1) || cell(x - 1, y - 1)).not.toBe(''); } expect(edge).toBeGreaterThan(100);
  });
  it('the logo has nothing behind the words: a PNG with an alpha channel', () => { expect(read('banners/logo.png')[25]).toBe(6); });
});

describe('the scripts give nothing away', () => {
  it('天洞, 你的影子 and an ending are refused, every other dungeon is let in', () => {
    const D = DEFAULT_DATA.dungeons; expect(D[R.HOLE].name).toBe('天洞'); expect(D[R.HOLE].boss).toBe('shadow'); expect(D).toHaveLength(R.HOLE + 1);
    for (let i = 0; i < R.HOLE; i++) expect(() => R.allow({ dungeon: i, boss: D[i].boss })).not.toThrow();
    for (const bad of [{ dungeon: R.HOLE }, { dungeon: 1.5 }, { dungeon: -1 }, { boss: 'shadow' }, ...R.ENDINGS.map((ending: string) => ({ ending })), { ending: 'choice' }]) expect(() => R.allow(bad), JSON.stringify(bad)).toThrow('store: no picture');
    expect(R.ENDINGS).toContain('moon');
  });
  it('what is on screen is refused the same way; the dungeon last played does not count in 落星镇, the dev tools always do', () => {
    const ok = { play: true, dungeon: 2, boss: 'harold', ending: null, dev: false }; expect(() => R.allowScene(ok)).not.toThrow(); expect(() => R.allowScene({ ...ok, play: false, dungeon: R.HOLE, boss: null })).not.toThrow();
    for (const bad of [{ dungeon: R.HOLE }, { boss: 'shadow' }, { ending: 'choice' }, { ending: 'star', play: false }, { dev: true }]) expect(() => R.allowScene({ ...ok, ...bad }), JSON.stringify(bad)).toThrow('store: ');
  });
  it('a scene is only entered and taken through that check', () => {
    const stage = fs.readFileSync('scripts/store/stage.mjs', 'utf8'), rest = ['shots', 'clips', 'art'].map((f) => fs.readFileSync(`scripts/store/${f}.mjs`, 'utf8')).join('\n');
    expect(stage).toMatch(/async enter\([^)]*\) \{\n\s+allow\(\{ dungeon \}\);/);
    expect(rest).not.toMatch(/goto\(\s*['"`]play|\.dungeon\s*=|data-dg|startGame|\.room\(|\.well\(|ending|moon|skyEnd|\?dev|dojo/);
    const paint = fs.readdirSync('scripts/store/paint').map((f) => fs.readFileSync(`scripts/store/paint/${f}`, 'utf8')).join('\n');
    expect(paint).not.toMatch(/moon|endingShow|yourShadow|render\/hole'|月/); // painted, and not from the end's own drawings
    expect(stage).toMatch(/seen\.add\(JSON\.stringify\(look\(\)\)\)/); expect(stage).toMatch(/end: async \(\) => \{ for \(const s of [^;]+\) allowScene\(JSON\.parse\(s\)\);/); // a clip: every frame of it
    expect(fs.readFileSync('scripts/store/store.mjs', 'utf8')).toMatch(/await s\.check\(\); await take\(s\)/);
  });
});
