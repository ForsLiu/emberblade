// 对话头像 (BACKLOG 182, docs/ART.md): the twelve people who can be lit, and 玛格, 皮普 and 奥娜. Each has the three points of its row.
import { px } from './gfx';
import { bitmap, limb, type Ramp } from './figure';
import { abc, BRASS, brows, bust, DARK, eyes, INK_LINE, nose, PALE, RED, scarf, SKIN, skull, WARM, WHITE } from './faceKit';

const GREY: Ramp = ['#c4c2cc', '#94929e', '#5e5c6a'], WOOD: Ramp = ['#a87c4c', '#6b4a2f', '#46301f'], IRON: Ramp = ['#a4a8b2', '#6e727e', '#42454f'], FLAME = '#ff9a3a', FLAME_L = '#ffd9a0';
const BLUE: Ramp = ['#5a6aa8', '#3a4a8a', '#252f52'], WHITE_HAIR: Ramp = ['#e4e0d8', '#b4afae', '#7d7a84'], PAPER = '#efe3c8';

/** 玛格: a thick grey braid over the shoulder, a hard frown, the red scarf and the lamp pole's hook. */
function mag(): void {
  limb(22, 22, 21, 5, 2, 2, WOOD);
  bust(['#7a6448', '#5a4a3a', '#3a2e24']); skull(WARM, 'broad');
  bitmap(5, 2, ['....aaaaaa...', '..aaaabbbbb..', '.aaabbbbbbbb.', '.aabbbbbbbbbc', '.abb......bbc', '.ab........bc', '.bb..........', '.bc..........'], abc(GREY));
  brows(9, GREY[2], 1); px(12, 8, 1, 2, WARM[2]); eyes(10, DARK, 1); nose(11, WARM[1]); px(11, 14, 4, 1, WARM[2]); px(10, 15, 1, 1, WARM[2]); px(8, 12, 1, 1, WARM[1]);
  scarf(RED); bitmap(3, 9, ['.ab..', '.aab.', 'aabc.', '.abbc', 'aabbc', 'abbc.', '.abbc', 'aabbc', 'aabc.', '.abbc', '.abc.', '.rrr.', '.abc.', '..b..'], { ...abc(GREY), r: RED[1] });
  bitmap(17, 1, ['.aaab', 'ab.bb', 'b...b', 'kkk..', 'lLl..', 'LLl..', 'lll..', 'kkk..'], { ...abc(IRON), k: '#3a3030', l: FLAME, L: FLAME_L });
}

/** 皮普: round glasses catching the light, hair he slept on, a quill behind the ear. */
function pip(): void {
  bust(['#7a6a56', '#5c4e40', '#3a3028']); skull(SKIN); scarf(['#7a88b8', '#5a6898', '#3a4468']);
  bitmap(5, 2, ['..a...a..b...', '.aab.aabbb.b.', '..aabaabbbbb.', '.aaabbbbbbbbb', 'aabbbbbbbbbbc', '.abbabbabbcc.', '.ab..b..b.bc.', '.b........c..'], { a: '#8a5c38', b: '#5a3a22', c: '#38221a' });
  for (const x of [8, 13]) { px(x, 9, 4, 1, BRASS[0]); px(x, 12, 4, 1, BRASS[1]); px(x - 1, 10, 1, 2, BRASS[0]); px(x + 4, 10, 1, 2, BRASS[1]); px(x, 10, 4, 2, '#b8cce0'); px(x, 10, 2, 1, '#f2f8ff'); px(x + 2, 10, 1, 2, DARK); }
  nose(13, SKIN[1]); px(12, 15, 2, 1, SKIN[2]);
  limb(6, 13, 2, 2, 3, 1, [PAPER, '#d0c09a', '#9a8a6a']); px(7, 13, 1, 2, INK_LINE);
}

/** 老霍克: the hat brim low over a stoop, a big grizzled beard, the chin lit by the lamp on his chest. */
function hock(): void {
  bust(['#5c5474', '#3f3954', '#29243a'], 15); skull(WARM, 'broad', 6);
  px(9, 11, 2, 1, DARK); px(14, 11, 2, 1, DARK); nose(11, WARM[2]); px(13, 13, 2, 1, WARM[0]);
  bitmap(5, 11, ['ab.........bc', 'aab..aaa..bbc', 'aabaaaaabbbbc', '.aaabbbbabbc.', '.aabaaaababc.', '..aabaababb..', '...ooboooo...', '....oooo.....'], { ...abc(WHITE_HAIR), o: '#ffc890' });
  bitmap(3, 3, ['....aaabbbbc....', '...aabbbbbbbcc..', '...aabbbbbbbcc..', '..aabbbbbbbbccc.', 'aaaaabbbbbbbccccc', '.ccccccccccccccc'], abc(['#6e6688', '#3f3954', '#29243a']));
  bitmap(8, 18, ['..iii...', '.iiiiii.', '.ilLLli.', '.lLLLLl.', '.ilLLli.'], { i: '#3a3030', l: FLAME, L: FLAME_L });
}

/** 布鲁诺: bald, bearded, soot on his brow and his cheek. */
function bruno(): void {
  bust(['#8a5c3a', '#65432a', '#42291c']); skull(WARM, 'broad', 3); px(9, 4, 4, 1, '#f2c8a0'); px(8, 5, 2, 1, '#f2c8a0');
  brows(8, '#4a2c1c', -1, 0); eyes(9); nose(10, WARM[1]); px(5, 9, 2, 3, WARM[1]);
  bitmap(6, 10, ['ab........bc', 'aab.....bbbc', 'aabbabbabbbc', '.aabwwwwwbbc', '.aabbbbbbbc.', '..abbabbbcc.', '..aabbbbcc..', '...abbbcc...', '....bbc.....'], { a: '#8a4e2c', b: '#633520', c: '#3e2018', w: WHITE });
  bitmap(8, 4, ['.kkk', 'kkkk', 'kk..'], { k: '#33262a' }); bitmap(7, 11, ['kkk', '.kk'], { k: '#33262a' }); // wiped off with the back of a hand: on the lit brow and cheek, where it is not a shadow
}

/** 蒂莉: a grin with a tooth missing, two short plaits, a striped bag of sweets, twisted shut, held up by her shoulder. */
function tilly(): void {
  bust(['#b85c44', '#8a3c34', '#582428'], 19); skull(SKIN, 'round', 6);
  bitmap(5, 5, ['...aaaaaabb..', '..aaabaabbbb.', '.aaabbabbbbbc', '.aabb.bb..bbc', '.ab.........c'], { a: '#c87a3a', b: '#94502a', c: '#5e301e' });
  for (const [x, f] of [[2, 1], [18, 0]] as const) bitmap(x, 10, f ? ['.aab', 'aabb', '.rr.', 'aab.', 'ab..'] : ['aab.', 'aabb', '.rr.', '.abb', '..bc'], { a: '#c87a3a', b: '#94502a', c: '#5e301e', r: RED[1] });
  eyes(10, '#3a2018'); px(8, 13, 2, 1, '#e8947a'); px(15, 13, 1, 1, '#d07a64'); nose(11, SKIN[1]);
  px(9, 13, 7, 2, '#ffffff'); px(11, 13, 2, 2, DARK); px(8, 12, 1, 1, SKIN[2]); px(16, 12, 1, 1, SKIN[2]); px(10, 15, 5, 1, '#a83c40');
  bitmap(14, 15, ['.rr...rr', '..rrrrr.', '..abbb..', '.awawab.', 'aawawabb', 'aawawabb', 'aawawabb', 'aawawabb'], { a: '#e88aa0', b: '#a84a68', w: '#fbe6dc', r: '#ffd9a0' });
}

/** 哈罗德: brass goggles pushed up, hollow cheeks, the torn star-tower collar. */
function harold(): void {
  bust(BLUE); skull(SKIN, 'long', 5);
  bitmap(6, 2, ['..aa.aabb.b.', '.aaaaabbbbb.', 'aaabbbbbbbbc', 'aab......bbc', '.a........c.'], abc(['#d8d2c8', '#a8a29c', '#62646f']));
  px(6, 6, 12, 1, '#46301f'); for (const x of [7, 13]) { px(x, 5, 4, 3, BRASS[0]); px(x, 7, 4, 1, BRASS[2]); px(x + 1, 5, 2, 2, '#5a8a98'); px(x + 1, 5, 1, 1, '#cfe6ea'); }
  brows(9, '#7d7a80', 0); eyes(10, DARK, 1); px(9, 11, 2, 1, SKIN[2]); px(14, 11, 2, 1, SKIN[2]); nose(11, SKIN[1]);
  for (const [x, y] of [[8, 13], [9, 14], [9, 15], [15, 13], [15, 14], [14, 15]]) px(x, y, 1, 1, SKIN[2]); px(11, 15, 3, 1, SKIN[2]);
  bitmap(3, 15, ['ta...........at', 'tba.........bbt', '.tbba.....abbt.', '.tbbba...abbbt.', '..tb.bb.bb.bt..', '...t..b.b..t...'], { a: '#7c8cc8', b: '#5a6aa8', t: BRASS[1] });
}

/** 芬恩: a pointed hat with a feather, eyes narrowed laughing, the head of his lute. */
function finn(): void {
  bust(['#b84a44', '#8a3034', '#541c26']); px(12, 19, 9, 4, '#2a7a5a'); skull(SKIN, 'round', 6);
  for (const x of [9, 14]) { px(x, 11, 1, 1, DARK); px(x + 1, 10, 1, 1, DARK); px(x + 2, 11, 1, 1, DARK); } nose(11, SKIN[1]); px(8, 13, 1, 1, '#e08a70');
  px(10, 14, 5, 1, DARK); px(11, 14, 3, 1, WHITE); px(11, 15, 3, 1, SKIN[2]);
  bitmap(5, 9, ['ab', 'ab', 'ab', 'b.'], { a: '#c89a4a', b: '#8a6228' });
  bitmap(2, 1, ['.......aab......', '......aabbb.....', '.....aabbbbb....', '....aabbbbbbb...', '...yyyyyyyyyyy..', '.aaaabbbbbbbbccc', '...cccccccccc...'], { a: '#a8489a', b: '#7a2a6a', c: '#4a1844', y: '#e0c070' });
  bitmap(14, 1, ['....aa', '..aaab', '.aaab.', 'aaab..', 'ab....'], { a: '#8ad0a0', b: '#3f9468' });
  limb(17, 22, 19, 15, 3, 3, WOOD); bitmap(17, 11, ['wbbbw', '.bab.', 'wbbbw', '.bbb.'], { a: WOOD[0], b: WOOD[2], w: PAPER });
}

/** 莉拉: short hair, one brow up, her hand drum held up: a round skin, brass jingles in the rim, her fingers on it. */
function lyra(): void {
  bust(['#5a8ad0', '#3a6ab0', '#264678']); skull(SKIN);
  bitmap(5, 2, ['...aaaaaabb..', '..aaabbbbbbb.', '.aaabbbbbbbbc', '.aabbbabbbbbc', 'aabbb....bbbc', 'aabb......bbc', 'aab........bc', 'aab........c.', 'aab.......cc.', '.ab.......c..', '..b..........'], { a: '#c84a50', b: '#8a2a3a', c: '#561a2a' });
  px(9, 9, 3, 1, '#561a2a'); px(14, 7, 3, 1, '#561a2a'); px(13, 8, 1, 1, '#561a2a'); eyes(10, '#2a4a3a'); nose(11, SKIN[1]); px(11, 14, 4, 1, '#a83c40'); px(15, 13, 1, 1, '#a83c40');
  bitmap(12, 13, ['...yyyyyy..', '.yyaaaaaayy', '.yaaaaaaaab', 'ggaaarraagg', '.yaarrrraab', 'sssarrrraab', 'ssaaarraagg', '.yaaaaaaaab', '.ybaaaaaabb', '...bbbbbb..'], { y: '#c87a3a', a: PAPER, b: '#8a4a2a', g: '#ecca80', r: '#c84a50', s: SKIN[0] });
}

/** 格林: goggles up on his forehead, grease all over his face, a wide grin. */
function grin(): void {
  bust(['#a08c60', '#75643e', '#4a3e28']); skull(WARM, 'broad');
  bitmap(5, 2, ['...ab.ab.b...', '..aabbbbbbb..', '.aabbbbbbbbc.', '.abb.....bbc.', '.ab........c.'], { a: '#6a5240', b: '#443226', c: '#2a1e1a' });
  px(6, 7, 12, 1, '#2e2018'); for (const x of [7, 13]) { px(x, 5, 4, 4, BRASS[0]); px(x, 8, 4, 1, BRASS[2]); px(x + 1, 6, 2, 2, '#8ab0c0'); px(x + 1, 6, 1, 1, '#f2f8ff'); }
  eyes(10, DARK, 1); px(9, 9, 2, 1, WARM[2]); px(14, 9, 2, 1, WARM[2]); nose(10, WARM[2]);
  px(9, 13, 7, 3, DARK); px(9, 13, 7, 2, '#ffffff'); for (const x of [11, 13]) px(x, 13, 1, 2, '#b8b0a8'); px(8, 12, 1, 1, WARM[2]); px(16, 12, 1, 1, WARM[2]);
  bitmap(6, 10, ['.kk', 'kkk', '.k.'], { k: '#3a2c28' }); bitmap(15, 10, ['kk', '.k'], { k: '#3a2c28' }); px(11, 16, 3, 1, '#3a2c28');
}

/** 托比: the bucket on his head, two big eyes under its rim, a drumstick. */
function toby(): void {
  bust(['#8a6450', '#6a4a3a', '#42291f'], 19); skull(SKIN, 'round', 7);
  bitmap(6, 1, ['.aaaaabbbbc.', '.aabbbbbbbc.', '.aabbbbbbcc.', '.dddddddddd.', 'aabbbbbbbbcc', 'aabbbbbbbbcc', 'aabbbbbbbccc', 'aabbbbbbbccc'], { ...abc(IRON), d: IRON[2] });
  bitmap(5, 9, ['aaaaabbbbbbbcc', 'cccccccccccccc'], abc(IRON)); px(5, 3, 1, 7, IRON[0]); px(4, 9, 2, 2, IRON[2]); px(18, 3, 1, 7, IRON[1]); px(18, 9, 2, 2, IRON[2]); for (const x of [8, 12, 16]) px(x, 6, 1, 1, '#ffffff'); // its handle hangs down both sides
  for (const x of [8, 13]) { px(x, 11, 4, 3, '#ffffff'); px(x + 2, 11, 2, 3, DARK); px(x + 2, 11, 1, 1, '#ffffff'); } nose(14, SKIN[1]); px(12, 16, 2, 1, SKIN[2]);
  limb(20, 21, 18, 13, 2, 2, ['#d8b078', '#b08850', '#6b4a2f']); bitmap(16, 9, ['.aa.', 'aaab', 'aabb', '.bb.'], { a: '#f0d8a8', b: '#c09a60' }); scarf(RED, 18);
}

/** 艾米: the apprentice's cap askew, a drop of ink on her nose, the spines of the books she hugs. */
function amy(): void {
  bust(['#7a5c94', '#563e70', '#36264a']); skull(SKIN, 'round', 6);
  bitmap(5, 6, ['..aaabbbbbb..', '.aabb.bbbbbc.', 'aabb....b.bbc', 'aab........bc', 'aab........bc', 'aab........bc', 'aab.......bbc', 'aab.......bc.', '.ab.......bc.', '.aab.....bb..', '..b..........'], { a: '#a8683c', b: '#744024', c: '#48261a' });
  eyes(10, '#2a2a4a'); px(8, 13, 1, 1, '#e08a70'); px(12, 12, 1, 1, SKIN[1]); px(12, 13, 2, 1, '#1c2a5a'); px(13, 12, 1, 1, '#1c2a5a'); px(11, 15, 3, 1, '#a83c44');
  bitmap(3, 1, ['...........aab..', '.........aabbbb.', '.......aabbbbbbb', '.....aabbbbbbbcc', '...aabbbbbbcc...', '.yyybbbbcc......', '..yyyyy.........'], { ...abc(BLUE), y: BRASS[0] }); px(2, 7, 1, 3, BRASS[0]);
  for (const [x, y, c, d] of [[3, 17, '#a83c44', '#6a2430'], [8, 16, '#3f8a68', '#25553f'], [13, 17, BRASS[0], '#744024'], [17, 16, BLUE[0], BLUE[2]]] as const) { px(x, y, 4, 23 - y, c); px(x + 3, y, 1, 23 - y, d); px(x, y + 1, 4, 1, PAPER); px(x + 1, y + 4, 2, 1, PAPER); }
}

/** 奥德里克国王: the crown askew, sunken eyes, a long grey beard. */
function king(): void {
  bust(['#96303e', '#6e1a2a', '#42101c']); skull(PALE, 'long', 5);
  bitmap(5, 6, ['ab.........bc', 'aab.......bbc', 'aab........bc', 'aab........bc', 'aab........bc', 'aab........bc', 'aab.......bbc', 'aabbaaabbabbc', 'aaabbbbbbbbbc', '.aabaabaabbc.', '.aabaabaabbc.', '..aabaababc..', '..aabaababc..', '...aabaabc...', '...aabaab....', '....aabb.....', '.....ab......'], abc(WHITE_HAIR));
  brows(9, WHITE_HAIR[0], -1, -1); for (const x of [8, 13]) { px(x, 10, 4, 3, PALE[2]); px(x + 1, 11, 2, 1, '#b8a890'); px(x + 2, 11, 1, 1, DARK); } nose(11, PALE[1]); px(11, 14, 3, 1, '#7a5850');
  bitmap(4, 1, ['....a....a...a', '.a.aba..aba.ab', '.abbbbbabbbabb', '.aabrbbbbrbbbc', '..aabbbbbbbbc.'], { ...abc(['#d0aa58', '#a07a34', '#624a20']), r: '#a83c44' }); px(5, 6, 8, 1, '#624a20'); px(3, 4, 3, 2, '#a07a34');
}

/** 赛琳娜: the horned helm pushed back, an old scar down her face, a collar of red scales. */
function selene(): void {
  bust(['#7e8492', '#4c515e', '#30333f']);
  bitmap(2, 1, ['h..............h....', 'hh............hh....', '.hh..aaabbbb..hh....', '.hhhaaabbbbbbhhh....', '..haabbbbbbbbch.....', '...aabbbbbbbbcc.....', '..aabbbbbbbbbbcc....', '..aabbbbbbbbbbcc....', '..aabb......bbcc....', '..aab........bcc....'], { ...abc(['#b4bac6', '#7e8492', '#4c515e']), h: '#d8c8a4' });
  skull(SKIN, 'long', 5); bitmap(6, 5, ['..aaaabbbb..', '.aaabbabbbb.', '.aab...bbbbc', 'aab......bbc', 'aab.......bc', 'ab........bc', 'ab........bc', 'ab........c.', 'ab........c.', 'b...........'], { a: '#d06a3c', b: '#8a3c24', c: '#54221a' });
  brows(9, '#54221a', 1); eyes(10, '#2a3a2a'); nose(11, SKIN[1]); px(11, 15, 3, 1, '#8a3c34');
  for (const [x, y] of [[14, 8], [14, 9], [15, 10], [15, 11], [15, 12], [16, 13], [16, 14]]) px(x, y, 1, 1, '#a83440');
  bitmap(4, 16, ['..ab..........ab.', '.abcab....ab.abc.', 'abcabcabcabcabcab', '.bcabcabcabcabcab', 'abcabcabcabcabcab', '..cabcabcabcabc..'], abc(['#e05048', '#a82830', '#5e1420']));
}

/** 奥娜: the cloth over her eyes, white hair, the lens on top of her staff. */
function ona(): void {
  bust(['#6a6c9c', '#46466e', '#2a2a46']); skull(PALE, 'long', 5);
  bitmap(5, 2, ['...aaaaaabb..', '..aaabaabbbb.', '.aaabaabbbbbc', '.aabaa..bbbbc', 'aabb......bbc', 'aab........bc', 'aab........bc', 'aab........bc', 'aab........bc', 'aab.......bbc', 'aabb......bbc', '.aab......bc.', '.aabb....bbc.', '..aab....bc..', '..ab......c..'], abc(['#f0ece2', '#c0bab6', '#86818c']));
  bitmap(6, 9, ['.aaaaaabbbb.', 'aabbbbbbbbcc', 'abbbbcbbbccc', '.bbccccccc..'], abc(['#8a84a0', '#5a5470', '#3c3850'])); px(4, 11, 2, 1, '#5a5470'); px(3, 12, 2, 3, '#5a5470');
  nose(13, PALE[1]); px(11, 16, 3, 1, PALE[2]); px(9, 14, 1, 1, PALE[1]); px(15, 14, 1, 1, PALE[2]);
  limb(20, 22, 19, 9, 2, 2, BRASS); bitmap(15, 2, ['..bbbb..', '.baaaab.', 'baWaaaab', 'baaaaaab', 'baaaaaab', '.baaaab.', '..bbbb..'], { a: '#d8c49a', b: BRASS[1], W: '#f6ecd0' });
}

export const TOWN_FACES: Record<string, () => void> = { mag, pip, hock, bruno, tilly, harold, finn, lyra, grin, toby, amy, king, selene, ona };
