// docs/ART.md color rules (BACKLOG 20): starlight gold and white belong to the hero, stardust, drops and boss weak spots;
// enemies and their attacks never wear them.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TIER_COL, WARN_RED } from '../../src/logic/consts';

// every file that draws an enemy or an enemy attack: small monsters, the elite, all five bosses (BACKLOG 39)
const FILES = [
  'src/render/monsterSprites.ts', 'src/render/bandits.ts', 'src/render/clockGolem.ts',
  'src/render/hawk.ts', 'src/render/buck.ts', 'src/render/harold.ts', 'src/render/foreman.ts', 'src/render/baul.ts',
  'src/render/bossFigure.ts',
  'src/render/warnings.ts', 'src/logic/marks.ts', 'src/logic/projectiles.ts', 'src/logic/monsters.ts',
  'src/logic/boss.ts', 'src/logic/bandits.ts', 'src/logic/clockGolem.ts',
  // the 修炼场 posts hit back and the boss-size one has a weak spot (BACKLOG 41)
  'src/render/dojo.ts', 'src/logic/dojo.ts',
  // ailments on enemies (BACKLOG 45)
  'src/render/ailments.ts', 'src/logic/afflict.ts',
  // the 训练场 masters wear none of the hero's starlight (BACKLOG 49, docs/ART.md 三位师父)
  'src/render/train.ts',
  // M4 small monsters, part one (BACKLOG 106)
  'src/render/mobs4.ts', 'src/logic/mobs4.ts',
  // part two (BACKLOG 108)
  'src/render/mobs5.ts', 'src/logic/mobs5.ts',
  // 赛勒斯 and his 倒转 (BACKLOG 109)
  'src/render/cyrus.ts', 'src/logic/rewind.ts',
  // part three (BACKLOG 110)
  'src/render/mobs6.ts', 'src/logic/mobs6.ts',
  // 维克多, his 刑台 and the crypt (BACKLOG 111)
  'src/render/victor.ts', 'src/render/crypt.ts', 'src/logic/victor.ts',
  // the small monsters redrawn (BACKLOG 179)
  'src/render/mobFigure.ts', 'src/render/mobs1.ts', 'src/render/mobs7.ts', 'src/render/beetle.ts',
  // the second chapter's other bosses, redrawn (BACKLOG 178)
  'src/render/reynard.ts', 'src/render/selene.ts', 'src/render/augustine.ts',
];
const BANNED = ['#ffd27a', '#ffd23f'];
const STAR = ['#ffd36b', '#fff6d8'];

/**
 * Lines that break the rules: banned colors anywhere, starlight colors on lines without a `// weak spot` comment (or
 * `// drop` for a pickup drawn in the same file, e.g. 哈罗德's blueprint: docs/ART.md gives starlight to drops too).
 */
function colorViolations(src: string): string[] {
  return src.split('\n').filter((line) => {
    const l = line.toLowerCase();
    if (BANNED.some((c) => l.includes(c))) return true;
    return STAR.some((c) => l.includes(c)) && !/\/\/\s*(weak spot|drop\b)/i.test(line);
  });
}

describe('enemy colors (docs/ART.md)', () => {
  for (const f of FILES) it(`${f} has no starlight or old gold colors outside weak spots`, () => {
    expect(colorViolations(readFileSync(f, 'utf8'))).toEqual([]);
  });

  it('ailments (BACKLOG 45) draw no status-outline colours: no armor red or yellow, no pure white', async () => {
    const { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } = await import('../../src/logic/consts');
    const src = readFileSync('src/render/ailments.ts', 'utf8').toLowerCase();
    for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#fff\'']) expect(src.includes(c.toLowerCase()), c).toBe(false);
    // the colours are the ones docs/ART.md lists for each ailment
    // the table moved to render/numLook.ts next to the damage numbers (BACKLOG 68)
    const look = readFileSync('src/render/numLook.ts', 'utf8').toLowerCase();
    const art = readFileSync('docs/ART.md', 'utf8').toLowerCase(), table = /ail_col[^=]*= \{([^}]*)\}/.exec(look)![1];
    const cols = new Set([...table.matchAll(/'(#[0-9a-f]{6})'/g)].map((m) => m[1]));
    expect(cols.size).toBe(10); // 虚弱, 恐惧 (BACKLOG 322); // 麻痹 (BACKLOG 288); 致盲 (285); // 感电 (BACKLOG 252)
    for (const c of cols) expect(art).toContain('`' + c + '`');
  });

  it('the check catches each kind of violation', () => {
    expect(colorViolations("px(0, 0, 1, 1, '#FFD27A');")).toHaveLength(1);
    expect(colorViolations("eye = '#ffd23f';")).toHaveLength(1);
    expect(colorViolations("flash('#fff6d8');\nglow('#ffd36b');")).toHaveLength(2);
    expect(colorViolations("px(0, 0, 1, 1, '#fff6d8'); // weak spot")).toEqual([]);
    expect(colorViolations("px(0, 0, 1, 1, '#ffd36b'); // drop: a pickup")).toEqual([]);
    expect(colorViolations("px(0, 0, 1, 1, '#ffd36b'); // dropped shadow")).toHaveLength(1);
  });

  it('tier colors and the warning red match the palette', () => {
    const art = readFileSync('docs/ART.md', 'utf8');
    const tiers = art.match(/品级色：.*$/m)?.[0] ?? '';
    expect([...tiers.matchAll(/`(#[0-9a-f]{6})`/gi)].map((m) => m[1].toLowerCase())).toEqual(TIER_COL);
    expect(art).toMatch(new RegExp('预警红 \\| `' + WARN_RED + '`'));
  });
});
