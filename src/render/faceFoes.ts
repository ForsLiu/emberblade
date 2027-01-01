// 对话头像 (BACKLOG 182, docs/ART.md): the bosses who speak, 你的影子 and the three masters. Each has the three points of its row.
import { px } from './gfx';
import { bitmap, limb, type Ramp } from './figure';
import { abc, BRASS, brows, bust, DARK, eyes, nose, PALE, SKIN, skull, WARM, WHITE } from './faceKit';

const IRON: Ramp = ['#a4a8b2', '#6e727e', '#42454f'], IVORY: Ramp = ['#ece4d0', '#bfb498', '#7d7364'], CYAN = '#5fd0e0', CYAN_L = '#a8eef6';

/** “火桶”巴克: a barrel of a helmet with two slits, a red scarf round it, a fuse spitting sparks. */
function buck(): void {
  bust(['#b87c48', '#8a5630', '#54321e']);
  bitmap(5, 3, ['..aaaaabbbbc..', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbbcc.', '.aabbbbbbbccc.', '.aabbbbbbbccc.', '.aabbbbbbbccc.', '..abbbbbbccc..'], abc(IRON));
  for (const y of [4, 13]) { px(6, y, 12, 1, IRON[2]); px(7, y, 1, 1, '#d8dce4'); }
  px(8, 10, 3, 2, '#140a0e'); px(13, 10, 4, 2, '#140a0e'); px(9, 10, 1, 1, '#ff9a3a'); px(14, 10, 1, 1, '#ff9a3a'); for (const x of [9, 11, 13, 15]) px(x, 15, 1, 2, '#140a0e');
  bitmap(3, 5, ['...aaaaabbbbbc..', '..aaabbbbbbbbcc.', '..bbbbccbbbbccc.', 'aab.............', 'abbb............', 'ab.bc...........', '.b..b...........'], abc(['#ff5a48', '#d92b2b', '#7c1a22']));
  limb(16, 4, 19, 3, 1, 1, ['#c8b48a', '#c8b48a', '#8a7a58']); bitmap(18, 1, ['.o.y.', 'oywyo', '.ywwy', 'oywy.', '..o.o'], { o: '#ff7a2a', y: '#ffb347', w: '#fff0d0' });
}

/** “黄铜亲王”鲍尔: a monocle, one brass tooth in a wide smile, the gilt collar. */
function baul(): void {
  const S: Ramp = ['#ecbc96', '#cc9270', '#8e5a48'], G: Ramp = ['#ecca80', '#c9a24a', '#7a5a26'];
  bust(['#8e5aa0', '#5e2e70', '#38184a']); skull(S, 'broad'); px(6, 14, 11, 3, S[1]); px(7, 14, 7, 2, S[0]); px(8, 17, 8, 1, S[2]);
  bitmap(6, 2, ['...aaaabb...', '.aaabbbbbbb.', 'aabbbbbbbbbc', 'ab.......bbc', 'b.........bc'], abc(['#8a6a3a', '#553e1c', '#33240f']));
  brows(8, '#553e1c', 0, -1); eyes(10, DARK, 1); px(8, 12, 2, 1, S[1]); nose(11, S[1]);
  bitmap(12, 8, ['.yyyy.', 'ygggLy', 'yggdLy', 'yLgdgy', '.yyyy.'], { y: G[0], g: '#a8c0c8', L: '#f2f8ff', d: DARK }); for (const [x, y] of [[17, 13], [18, 15], [18, 17]]) px(x, y, 1, 1, G[0]);
  px(8, 14, 8, 1, '#553e1c'); px(8, 15, 8, 2, '#2a0f14'); px(9, 15, 6, 1, WHITE); px(11, 15, 2, 2, '#f0b030'); px(11, 15, 1, 1, '#ffe08a');
  bitmap(3, 17, ['ab.............ab', 'abb..........aabb', '.abbb......aabbc.', '..abbbb..aabbbc..', '...abbbaabbbcc...', '.....bbbbbcc.....'], abc(G)); for (const x of [5, 9, 14, 18]) px(x, 19 + (x % 2), 1, 1, '#a83c44');
}

/** 雷纳德: short golden hair, level brows, an ivory gorget. */
function reynard(): void {
  bust(IVORY, 17); skull(SKIN, 'broad', 4);
  bitmap(6, 1, ['...aa.aab...', '..aaaaaabbb.', '.aaabaabbbb.', 'aaabbabbbbbc', 'aabb.bb.bbbc', 'aab.......bc', '.b........c.', '.b........c.'], abc(['#ecca70', '#b88c3c', '#7a5426']));
  px(8, 8, 4, 1, '#7a5426'); px(13, 8, 4, 1, '#7a5426'); eyes(9, '#3a5a8a'); nose(10, SKIN[1]); px(11, 14, 4, 1, SKIN[2]);
  bitmap(4, 14, ['.a...........bc.', '.aab.......bbbc.', '.aabbbbbbbbbbbc.', 'gggggggggggggggg', 'aabbbbbbgbbbbbcc', 'abbbbbbgggbbbbbc', 'bbbbbbbbgbbbbbcc'], { ...abc(IVORY), g: '#a8823a' });
}

/** 赛勒斯: face and beard white on one side and black on the other, a collar of star charts, a corner of the hourglass behind. */
function cyrus(): void {
  bitmap(15, 1, ['bbbbbbb', '.aGGGGG', '.aGGGGG', '..aGssG', '...asss', '...aGss', '..aGGsG', '.aGGsss', '.aGssss', 'bbbbbbb'], { b: '#b89a5a', a: '#8a7040', G: '#3a4470', s: '#c4b080' });
  bust(['#4a5390', '#2e3668', '#1c2146']); skull(['#d8c4b4', '#ab9486', '#7c5140'], 'long'); px(12, 5, 5, 11, '#e0b08a'); px(15, 7, 2, 8, '#b88462');
  bitmap(5, 2, ['...aaaakkk...', '..aaaaakkkkk.', '.aaabaakkkkkk', '.aab...kkkKkk', 'aab.......KKk', 'aab.......KKk', 'aab.......KKk', 'aab.......KKk', 'aab.......KKk', 'aabaaaakkkkKk', '.aabbaakKkkKk', '.aababakkKkK.', '..aabaakKkk..', '..aabaakkKk..', '...aabakKk...', '...aaaakk....', '....aaak.....'], { a: '#f0ece0', b: '#b4afa6', k: '#32262c', K: '#54444a' });
  px(8, 9, 3, 1, '#b4afa6'); px(13, 9, 3, 1, '#1c1519'); eyes(10, '#4a3a7a', 1); nose(11, '#ab9486'); px(11, 14, 1, 1, '#7c5140'); px(12, 14, 2, 1, '#5e3a30');
  bitmap(2, 17, ['.ab..............ba.', 'abbb............bbba', 'abbybb........bbybba', '.bbbbyb......bybbbb.', '..ybbbbb....bbbbyb..', '...bbybbb..bbybbb...'], { a: '#8d9ad8', b: '#424c86', y: '#f0ece0' });
}

/** 维克多: a scarred bald head, chains over the collar, cold light leaking from the box on his back. */
function victor(): void {
  const S: Ramp = ['#c8a48c', '#a07c68', '#6e5044'];
  bitmap(1, 3, ['.bbbbbb..........bbbb.', 'baaabbb..........bbbcb', 'baabCCC..........CCbcb', 'babCLLC..........LLCcb', 'babCLLC..........LLCcb', 'baabCCC..........CCbcb', 'baabbCL..........LCbcb', 'baabbCL..........LCbcb', 'baabbbC..........Cbbcb', 'babbbbC..........Cbbcb', 'babbbbb..........bbbcb', 'babbbbb..........bbbcb', 'babbbbb..........bbbcb', 'babbbbb..........bbbcb', 'babbbbb..........bbbcb'], { a: '#5a5e6a', b: '#363944', c: '#1e2028', C: CYAN, L: CYAN_L });
  bust(['#5a5e6a', '#363944', '#1e2028']); skull(S, 'broad', 3); px(9, 4, 4, 1, '#e0c0a8'); px(5, 9, 2, 3, S[1]);
  for (const [x, y] of [[14, 3], [13, 4], [13, 5], [12, 6], [12, 7], [11, 8]]) px(x, y, 1, 1, '#7a2e30'); for (const [x, y] of [[12, 4], [14, 5], [11, 6], [13, 7]]) px(x, y, 1, 1, '#9a5450');
  brows(8, '#4a3028', 1); eyes(9, DARK, 1); px(9, 10, 2, 1, S[1]); px(14, 10, 2, 1, S[2]); nose(10, S[2]); px(10, 13, 5, 1, '#4a3028'); px(9, 14, 1, 1, S[2]);
  for (let i = 0; i < 5; i++) { px(3 + i * 4, 16 + (i % 2), 3, 1, '#b8bcc4'); px(3 + i * 4, 18 + (i % 2), 3, 1, '#6a6e78'); px(3 + i * 4, 17 + (i % 2), 1, 1, '#b8bcc4'); px(5 + i * 4, 17 + (i % 2), 1, 1, '#6a6e78'); }
  for (let i = 0; i < 6; i++) { px(4 + i * 2, 20 + (i >> 1), 2, 1, '#a4a8b0'); px(18 - i * 2, 20 + (i >> 1), 2, 1, '#8a8e98'); }
}

/** 奥古斯丁: snow white hair and beard, a level mouth, a plain white collar. */
function augustine(): void {
  const W: Ramp = ['#f4f2ec', '#cac6c0', '#8c8890'], S: Ramp = ['#e0b898', '#b48a70', '#7a5848'];
  bust(['#dcd5c7', '#b7afa0', '#7b736a']); skull(S, 'long', 5);
  bitmap(5, 2, ['...aaaaaabb..', '..aaaaaabbbb.', '.aaabaaabbbbc', '.aab.....bbbc', 'aab.......bbc', 'aab........bc', 'aab........bc', 'aab........bc', 'aab........bc', 'aab........bc', '.aa.......bb.', '.aaa.....bbc.', '..aaaaabbbb..', '..aaabaabbc..', '...aaaabbc...'], abc(W));
  px(8, 9, 4, 1, W[0]); px(13, 9, 4, 1, W[1]); eyes(10, '#4a5a6a', 1); px(9, 11, 2, 1, S[1]); px(14, 11, 2, 1, S[1]); nose(11, S[1]); px(10, 14, 5, 1, '#6a4038');
  bitmap(5, 17, ['aab........bc.', 'aaabb....bbbc.', '.aaabbbbbbbc..', '..aaabbbbbc...'], abc(['#fffaf0', '#dcd5c7', '#9a9288']));
}

/** 乌尔夫: a wolf's head for a hood, blood-red tattoos all over his face, two plaits of white beard. */
function ulf(): void {
  const F: Ramp = ['#8f8da0', '#5f5d6b', '#3a3a52'];
  bust(F, 17); skull(WARM, 'broad', 6);
  bitmap(3, 1, ['..a...........c...', '..aa.........bc...', '.aapa.......bpcc..', '.aappaaaabbbbpbc..', '.aaayyabbbbyybbcc.', 'aaabbbbkkkkbbbbbcc', 'aabbwbwbbbwbwbbbcc', 'aab............bcc', 'aab............bcc', 'aab............bcc', 'aab............bcc', 'aabb...........bcc', '.aab..........bcc.', '.aab..........bcc.', '..ab..........bc..'], { ...abc(F), p: '#a8706a', y: '#d8a040', k: DARK, w: '#f0e8d8' });
  const R = '#c8202c'; px(12, 8, 1, 3, R); px(8, 9, 3, 1, R); px(14, 9, 3, 1, R); eyes(10, DARK, 1); px(8, 11, 1, 3, R); px(10, 11, 1, 2, R); px(14, 11, 1, 2, R); px(16, 11, 1, 3, R);
  nose(11, WARM[2]); bitmap(7, 14, ['..aaaabbb..', '.aabmmmbbbc', 'aab.....bbc', '.ab.....bb.', 'aab.....abb', '.ab.....bb.', '.rr.....rr.', '.ab.....ab.', '.b.......b.'], { ...abc(['#ece8de', '#bdb7b0', '#85808c']), r: '#b3202a', m: '#6e3a34' });
}

/** 莫甘: the hood pulled low, a pale chin, the ghost-blue light of the soul lantern. */
function morgan(): void {
  const H: Ramp = ['#7c7888', '#55525e', '#36343f'];
  bust(H, 16); px(7, 7, 10, 10, '#15121c'); bitmap(8, 12, ['.aaaaab.', 'aaaaaabb', 'aaaaaabb', '.aaaabb.', '..aabb..'], abc(PALE)); px(11, 14, 4, 1, '#6e4c52'); px(13, 12, 1, 1, PALE[1]);
  bitmap(4, 1, ['.....aaabb......', '...aaabbbbbb....', '..aaabbbbbbbbc..', '.aaabbbbbbbbbcc.', '.aabbbbbbbbbbcc.', 'aaabbbbbbbbbbbcc', 'aabbbbbbbbbbbbcc', 'aabbbbbbbbbbbbcc', 'aabbccccccccbbcc', 'aabc........cbcc', 'aab..........bcc', 'aab..........bcc', 'aab..........bcc', 'aabb........bbcc', '.aabb......bbcc.', '.aaabb....bbccc.'], abc(H));
  px(20, 9, 1, 3, '#7a4a2a'); bitmap(16, 11, ['.kkkkk.', 'kkkkkkk', 'kGLLLGk', 'kLWWWLk', 'kLWWWLk', 'kLWWLGk', 'kGLLLGk', 'kkkkkkk', '.kkkkk.'], { k: '#2e2c38', G: '#7a9ce0', L: '#bcd7ff', W: '#f2f8ff' }); px(15, 13, 1, 5, '#7a9ce0'); px(13, 16, 2, 1, '#bcd7ff');
}

/** 凯瑟琳: silver hair in a high bun, a critical eye, the white crown on her shoulder. */
function katherine(): void {
  const H: Ramp = ['#e4e4ec', '#b0b0bc', '#747484'];
  bust(['#ece4d0', '#c4baa4', '#847a70']); px(10, 18, 5, 5, '#4a6ad0'); px(14, 18, 1, 5, '#2c3c7c'); skull(SKIN, 'long', 6);
  bitmap(6, 1, ['...aaabb....', '..aaabbbc...', '..aabbbcc...', '...ccccc....', '..aaaabbbb..', '.aaabaabbbb.', 'aaabaabbbbbc', 'aabb.....bbc', 'aab.......bc', 'ab........bc', 'b..........c', 'b...........'], abc(H)); px(5, 2, 2, 1, BRASS[0]); px(14, 2, 3, 1, BRASS[0]);
  px(8, 10, 2, 1, H[2]); px(10, 9, 2, 1, H[2]); px(13, 8, 3, 1, H[2]); px(16, 9, 1, 1, H[2]);
  px(9, 11, 1, 1, WHITE); px(10, 11, 1, 1, '#2c4a8a'); px(8, 11, 1, 1, DARK); px(14, 11, 1, 1, WHITE); px(15, 11, 1, 1, '#2c4a8a'); px(16, 10, 1, 1, DARK); px(13, 10, 3, 1, SKIN[1]); nose(12, SKIN[1]); px(11, 15, 3, 1, '#a84a48'); px(14, 16, 1, 1, SKIN[2]);
  bitmap(2, 15, ['.......', 'w..w..w', 'ww.w.ww', 'wwwwwww', 'gwwwwwg', 'ggggggg'], { w: '#fffaf0', g: '#a8823a' }); px(2, 21, 7, 2, '#34489a');
}

/** 奥托 (BACKLOG 207): a face black with soot but for the rings round his eyes, cotton in his ears, a pipe in the corner of his grin. */
function otto(): void {
  const I: Ramp = ['#8f8da0', '#5f5d6b', '#3a3a52'], S: Ramp = ['#4a3c38', '#33262a', '#1f171c'];
  bust(I, 18); px(6, 18, 12, 2, '#6b4a2f'); skull(S, 'broad', 5);
  bitmap(5, 2, ['...aabbbbb...', '..aabbbbbbbc.', '.aabbbbbbbbcc', '.abb.....bbcc', '.ab........bc'], abc(['#8a6a54', '#5c4234', '#38281f'])); // cropped hair, singed at the front
  for (const x of [8, 13]) { px(x, 9, 4, 3, SKIN[0]); px(x, 11, 4, 1, SKIN[1]); } eyes(10, DARK, 1); px(8, 8, 4, 1, S[1]); px(13, 8, 4, 1, S[1]);
  for (const [x, y, w] of [[8, 13, 2], [15, 13, 2], [11, 7, 2], [10, 16, 3]]) px(x, y, w, 1, SKIN[1]); // skin where it has rubbed off
  nose(11, SKIN[1]); px(10, 14, 6, 1, WHITE); px(9, 13, 1, 1, S[2]); px(10, 15, 6, 1, S[2]); // a wide grin
  bitmap(4, 10, ['.w', 'ww', 'w.'], { w: '#f0ece0' }); bitmap(18, 10, ['w.', 'ww', '.w'], { w: '#f0ece0' });
  px(15, 15, 3, 2, '#8a6440'); bitmap(16, 14, ['kkkkkk', 'aaaaab', 'aaaaab', '.aaab.', '..ab..'], { a: '#8a6440', b: '#6b4a2f', k: '#46301f' }); px(17, 13, 4, 1, '#ff8a2a'); px(18, 13, 2, 1, '#ffb347'); px(19, 10, 2, 2, '#8a8a9c'); px(20, 7, 2, 2, '#5f5d6b'); // the pipe, lit, its smoke
}

/** 吉莉 (BACKLOG 208): goggles so big they hide half her face, grey curls burst out all round, a little brass flier sitting on them. */
function gilly(): void {
  const H: Ramp = ['#c8c4cc', '#96929e', '#5e5a6a'];
  bust(['#ece4d0', '#c4baa4', '#847a70'], 18); px(5, 19, 2, 4, '#3a4a7c'); px(17, 19, 2, 4, '#2c3860'); skull(SKIN, 'round', 7);
  bitmap(2, 5, ['....ab.aab.ab.....', '..aabbaabbabbab...', '.aabbabbbabbabbc..', 'aabbabbabbabbabbc.', 'abbabbbcbbcbbbabc.', '.abbbc.......bbbbc', 'aabbc........cabbc', 'abbbc.........abc.', '.abbc........babbc', 'aabbc........cabc.', '.abc..........bbc.', '..c............c..'], abc(H));
  bitmap(6, 9, ['.BBBBBBBBBBB.', 'BGGwwBBGGwwBB', 'BGwwgBBGwwgBb', 'BwwggBBwwggBb', 'BwggiBBwggiBb', '.BBBBB.BBBBB.'], { B: '#c9a24a', b: '#7a5c34', G: '#f4f0e0', w: '#9cb4c4', g: '#5a7890', i: DARK });
  px(12, 15, 2, 1, SKIN[1]); px(11, 16, 4, 1, '#a84a48'); px(15, 15, 1, 1, SKIN[2]);
  const spin = 5; px(12 - spin, 1, spin * 2 + 1, 1, '#e0c088'); px(12, 1, 1, 2, '#7a5c34'); px(10, 3, 5, 2, '#c9a24a'); px(10, 3, 3, 1, '#e0c088'); px(14, 3, 1, 1, DARK); px(9, 5, 1, 1, '#7a5c34'); px(15, 5, 1, 1, '#7a5c34'); // the flier, its rotor going
}

/** 杰西 (BACKLOG 209): a wide hat gone pale with sand down over one eye, a week's beard, a straw in the corner of the mouth, a duster's collar. */
function jesse(): void {
  const H: Ramp = ['#c8a878', '#94744c', '#5e4630'], D: Ramp = ['#b49a78', '#84694c', '#523e2e'];
  bust(D, 17); px(9, 19, 6, 4, '#7c2238'); px(9, 19, 4, 1, '#c8455a'); skull(WARM, 'long', 6);
  for (const x of [5, 17]) px(x, 9, 2, 6, '#7a4a2a'); px(5, 9, 1, 5, '#a06a3e');
  eyes(11, DARK, 1); px(8, 10, 4, 1, WARM[2]); px(13, 10, 4, 1, '#5a3420'); px(9, 12, 2, 1, WARM[1]); px(14, 12, 2, 1, WARM[1]); nose(12, WARM[2]);
  bitmap(7, 14, ['b........b', 'bb.bbbb.bb', '.b......b.', '.bbb.bbbb.', '..bbbbbb..'], { b: '#8a5a40' }); px(11, 16, 4, 1, '#5e2e2a');
  px(15, 16, 3, 1, '#d9c45c'); px(18, 15, 3, 1, '#d9c45c'); px(21, 14, 1, 1, '#f0e08a'); px(20, 13, 2, 1, '#f0e08a'); // the straw
  bitmap(1, 1, ['......aaa..aaab.......', '.....aabbaabbbbc......', '.....abbbbbbbbbc......', '.....abbbbbbbbcc......', '.....kkkkkkkkkkk......', 'a....kkRkkkkkkkk....ab', 'aaaaabbbbbbbbbbbbbbbbb', '.cbbbbbbbbbbbbbbbbbbc.', '...cccccccccccccccc...'], { ...abc(H), k: '#3a2418', R: '#c9a24a' });
}

/** 温蒂 (BACKLOG 248): a wide hat whose point has fallen in, one eyebrow and a scorch where the other was, a vial's cork in the corner of the mouth and its wisp of smoke. */
function wendy(): void {
  const H: Ramp = ['#7684b0', '#4a5680', '#2c3452'], S: Ramp = ['#a07c54', '#76583a', '#4a3626'];
  bust(['#6a78a4', '#4a5680', '#313a5a'], 18); px(4, 20, 4, 3, S[1]); px(15, 20, 4, 3, S[1]); px(5, 18, 2, 2, '#7c4450'); px(16, 18, 2, 2, '#4f7a5c'); skull(SKIN, 'round', 6);
  bitmap(3, 8, ['.ab..........ab', 'aab..........bb', 'ab...........ab', 'abb.........abb', '.ab..........b.', 'aab.........abb', 'ab..........ab.', '.b...........b.'], abc(S)); // hair like straw
  px(8, 9, 4, 2, S[2]); px(13, 8, 4, 2, SKIN[0]); px(13, 9, 1, 1, '#c86a50'); px(14, 9, 1, 1, '#c86a50'); px(16, 9, 1, 1, '#c86a50'); // the one brow; the burnt one
  eyes(11, DARK, 1); px(14, 10, 2, 1, SKIN[1]); px(9, 12, 2, 1, '#a07868'); px(14, 12, 2, 1, '#a07868'); nose(12, SKIN[1]); // heavy lids, shadows under them
  px(10, 15, 5, 1, '#8a4a40'); px(15, 14, 2, 2, '#b08a5c'); px(18, 12, 2, 1, '#a9b86a'); px(19, 10, 1, 2, '#8d8f99'); px(20, 8, 2, 2, '#8d8f99'); px(20, 6, 1, 1, '#8d8f99');
  bitmap(1, 1, ['......aab..............', '....aaabbbbb...........', '..aabccbbbbbbb.........', '.aabc..abbbbbbc........', '.abc..aabbbbbbcc.......', '.bc...kkkkkkkkkk.......', '.aaaaaabbbbbbbbbbbbbb..', '..ccccccccccccc..cccc..'], { ...abc(H), k: '#76583a' });
}

/** 伊莎贝拉 (BACKLOG 252): long hair parted right down the middle, red on one side, ice blue on the other, two winds blowing it apart; brows up; the tower's copper badge bent. */
function isabella(): void {
  const R: Ramp = ['#d8465a', '#a02a40', '#5e1a2c'], I: Ramp = ['#dcebff', '#9cbcf0', '#5f7fbe'];
  bust(['#46508a', '#2d3560', '#1c2140'], 18); skull(SKIN, 'long', 5);
  bitmap(1, 1, ['......aaaaa', '....aabbbba', '...abbabbab', '..abbabbabb', '.aabbabbab.', 'aabbabbab..', 'abbabbab...', 'ab.abba....', 'a..abbb....', '..aabbc....', '.aabbbc....', 'aabbbc.....', 'abbabc.....', 'ab.abc.....', 'a..abc.....', '..aabc.....', '.aabc......', 'aabc.......', 'ab.c.......'], abc(R));
  bitmap(12, 1, ['aaaaa......', 'abbbbaa....', 'babbabba...', 'bbabbabba..', '.babbabbaa.', '..babbabbaa', '...babbabba', '....abba.ba', '....bbba..a', '....cbbaa..', '....cbbbaa.', '.....cbbbaa', '.....cbabba', '.....cba.ba', '.....cba..a', '.....cbaa..', '......cbaa.', '.......cbaa', '.......c.ba'], abc(I));
  px(8, 8, 3, 1, R[2]); px(10, 7, 1, 1, R[2]); px(13, 7, 1, 1, I[2]); px(14, 8, 3, 1, I[2]); eyes(10); nose(12, SKIN[1]); px(10, 15, 4, 1, '#a84a48'); px(14, 14, 1, 1, '#a84a48');
  bitmap(10, 18, ['.BBb..', 'BgBBb.', '.BBkBb', '..bBBb'], { B: BRASS[0], b: BRASS[2], g: '#e0c088', k: DARK }); // the badge, folded over by hand
}

/** 卢恩 (BACKLOG 253): a long thin face held to one side, listening; the light 精灵 on the shoulder; a beard in one thin plait, a small tuning fork at its end. */
function luen(): void {
  const M: Ramp = ['#7f9a78', '#56704f', '#34482f'], H: Ramp = ['#d8d2c0', '#a8a08c', '#6e6858'], L = '#3fcf6e';
  bust(M, 19); for (const [x, y] of [[6, 21], [8, 20], [17, 21]]) px(x, y, 1, 2, M[2]); // scratches
  px(9, 16, 5, 4, SKIN[2]); bitmap(8, 4, ['...aaaaa...', '..aaaaaab..', '..aaaaaabb.', '..aaaaaabb.', '.aaaaaaabb.', '.aaaaaabbb.', '.baaaaabbb.', '..aaaaabb..', '..baaaabb..', '..baaabbc..', '...baabbc..', '...babbc...', '....bbc....'], abc(SKIN)); // bent toward the shoulder
  bitmap(6, 2, ['.....aaaab...', '...aaaaabbb..', '..aaabbbbbbc.', '.aab.....bbc.', '.ab.......bc.', 'aab.......bc.', 'ab.........c.', 'ab.........c.', '.b.........c.'], abc(H));
  px(11, 9, 1, 1, H[2]); px(10, 8, 2, 1, H[1]); px(15, 8, 3, 1, H[1]); px(10, 10, 3, 1, DARK); px(15, 10, 2, 1, DARK); nose(11, SKIN[1]); px(12, 14, 3, 1, '#8a5a48'); // the eyes nearly shut
  for (let i = 0; i < 4; i++) { px(12 - (i % 2), 16 + i, 2, 1, H[0]); px(13 - (i % 2), 16 + i, 1, 1, H[1]); } px(11, 20, 1, 3, BRASS[0]); px(13, 20, 1, 3, BRASS[0]); px(11, 20, 3, 1, BRASS[0]);
  bitmap(1, 11, ['.w...w.', 'wWw.wWw', '.wWWWw.', '..WYW..', '.WYkYW.', '..WWW..', '...W...'], { w: '#d8d0b8', W: '#efe3c8', Y: '#fffaf0', k: DARK }); px(3, 19, 4, 1, L);
}

/** 独眼凯 (BACKLOG 283): a leather patch with an old copper coin nailed to it, one corner of the mouth up, the big coat's collar standing round the ears. */
function kai(): void {
  const C: Ramp = ['#8f6a46', '#664830', '#3e2a1c'], H: Ramp = ['#5a5048', '#3a322e', '#221c1c'];
  bust(C, 18); px(9, 18, 7, 4, '#7c2238'); px(9, 18, 2, 4, '#a03a4c'); skull(WARM, 'long', 5);
  bitmap(6, 3, ['...aaaabb...', '..aabbbbbbb.', '.aabbbbbbbbc', '.abbbbbbbbbc', '.abbbbbbbbbc', '.abc......bc', '.bc.........', '.bc.........', '.c..........'], abc(H)); // greased back
  limb(6, 12, 17, 6, 1, 1, ['#2a1810', '#2a1810', '#2a1810']); bitmap(7, 8, ['.kkkkk.', 'kkbbbkk', 'kbCcbbk', 'kbcDbbk', '.kbbbk.', '..kkk..'], { k: '#2a1810', b: '#4a2c1c', c: '#c07a48', C: '#eab07c', D: '#8a4e2a' }); // the strap across, the patch, a coin nailed to it
  px(15, 8, 3, 1, H[1]); px(15, 9, 1, 1, WARM[2]); px(14, 10, 1, 1, WHITE); px(15, 10, 1, 1, DARK); px(15, 12, 2, 1, WARM[1]); nose(11, WARM[2]); // one eye, narrowed
  px(10, 15, 4, 1, '#6e2e2a'); px(14, 14, 2, 1, '#6e2e2a'); px(16, 13, 1, 1, '#6e2e2a'); px(14, 15, 1, 1, '#d9b45c'); px(10, 17, 4, 1, WARM[2]); for (const [x, y] of [[9, 16], [11, 17], [13, 16], [15, 16]]) px(x, y, 1, 1, '#7a5442'); // the grin, a gold tooth, stubble
  bitmap(2, 11, ['..a....', '.aab...', '.abbb..', '.abbbc.', 'aabbbc.', 'aabbbbc', 'abbbbbc', 'abbbbbc'], abc(C)); bitmap(16, 11, ['....a..', '...abb.', '..abbc.', '..abbc.', '.abbbcc', '.abbbbc', 'abbbbbc', 'abbbbbc'], abc(C));
}

/** 戈德温 (BACKLOG 317, docs/ART.md): a great white beard over the gorget, an ear turned to you, dull silver-grey shoulders. */
function roland(): void { // (BACKLOG 324, docs/ART.md 对话头像): white hair combed back, one side of it singed; the collar of red bronze scales; over the shoulder one eye of old 古斯塔夫
  const S: Ramp = ['#d8a888', '#b07c60', '#7a5040'], HAIR: Ramp = ['#f0ead8', '#cdc6b6', '#96907f'], BR: Ramp = ['#d39a74', '#a4563c', '#4a3020'];
  bitmap(15, 1, ['..cccccc', '.cbbbbbb', 'cbbabbab', 'cbbbbbbb', 'cbkkkkkk', 'ckyyyyyk', 'cbkykyyk', 'cbbkkkkb', 'cbabbbbb', '.cbbbbab', '..cbbbbb', '...cbbbb', '....cccc'], { a: '#8a6a5c', b: '#5c423c', c: '#33241f', k: '#1c1210', y: '#e8a03a' });
  bust(BR); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { px(3 + i * 3 + r, 19 + r * 2, 2, 1, BR[0]); px(3 + i * 3 + r, 20 + r * 2, 2, 1, BR[2]); } skull(S, 'round', 6);
  bitmap(4, 2, ['....aaaaaaaa...', '..aaabaaabaaa..', '.aabaaabaaabaa.', 'aabaabaaabaabaa', 'abaabbbaabbbbac', 'abab.......bbc.', 'aab.........c..', 'akb............', 'kkb............', 'kk.............', '.k.............'], { a: HAIR[0], b: HAIR[1], c: HAIR[2], k: '#4a3c36' }); px(4, 7, 2, 3, '#4a3c36'); px(5, 10, 2, 2, '#6a5448');
  eyes(11, '#3a2a24', 2); brows(10, HAIR[1], 1); nose(12, S[2]); px(11, 16, 4, 1, S[2]); px(17, 9, 1, 4, S[2]); // he looks past you, at his dragon
  bitmap(6, 17, ['.abababab.', 'babababab.', '.cccccccc.'], { a: BR[0], b: BR[1], c: BR[2] });
}
function godwin(): void {
  const P: Ramp = ['#9a9ca6', '#6c6e7a', '#444652'], B: Ramp = ['#f0ead8', '#d4ccb6', '#a49a84'], S: Ramp = ['#dcae8a', '#b4826a', '#7e5646'];
  bust(P, 18); skull(S, 'long', 4);
  bitmap(6, 2, ['...aaaab....', '..aaaaabb...', '.aabbaaabb..', '.ab....abbb.', '.b.......bb.', '.b........b.'], abc(B)); // thin, cropped
  bitmap(4, 9, ['.ss.', 'sSSs', 'sSds', 'sSds', '.sSs', '..s.'], { s: S[1], S: S[0], d: S[2] }); // the ear he hears with, turned to you
  px(10, 8, 4, 1, B[0]); px(15, 8, 3, 1, B[0]); px(9, 9, 2, 1, B[1]); eyes(10, DARK); nose(11, S[1]); // brows like snow
  bitmap(2, 16, ['..aabbbbbbbbbbbbcc.', '.aabbbbbbbbbbbbbbcc', '.abccccccccccccccbc', 'aabbbbbbbbbbbbbbbcc', 'aabbbbbbbbbbbbbbbcc', 'abbbbbbbbbbbbbbbbcc'], abc(P)); // the gorget
  bitmap(7, 12, ['.aaaa.aaab.', 'aaaaaaaaabb', 'aaab...aabb', 'aaaabbaaabb', 'aaaaaabaabb', '.aabaaabab.', '.aabaaabbb.', '..aabaabb..', '..aabaabb..', '...aaabb...'], abc(B)); px(11, 14, 3, 1, '#8a5a4a');
  for (const [x, w] of [[1, 5], [18, 4]] as const) { px(x, 17, w, 1, P[0]); px(x, 20, w, 1, P[2]); }
}

/** 渡鸦夫人 (BACKLOG 287, docs/ART.md): half a raven's mask down to the nose, a dark mouth under it, a collar of black feathers higher than her head, a crow at its edge. */
function corva(): void {
  const F: Ramp = ['#4a4468', '#2b2844', '#1a1830'], P = '#8a4f7c', M: Ramp = ['#5c5a78', '#35334e', '#201e36'];
  bitmap(1, 1, ['...a..........b.....', '..aab.a......abb..b..', '.aabb.aab....abbc.bb.', '.abbbaabb....bbbcabbc', 'aabbbabbb....bbbbabbc', 'abbbaabbb....bbbbbbbc', 'abbbabbb......bbbbbbc', 'abbbabbb......bbbbbbc', 'abbbbbbb......bbbbbbc', 'abbbbbbb......bbbbbbc', 'abbbbbbb......bbbbbbc', '.bbbbbbb......bbbbbc.', '.abbbbbbb....bbbbbbc.', '.abbbbbbbb..bbbbbbbc.', 'aabbbbbbbbbbbbbbbbbcc', 'abbbbbbbbbbbbbbbbbbcc', 'abbbbbbbbbbbbbbbbbbcc', 'abbbbbbbbbbbbbbbbbbcc', 'abbbbbbbbbbbbbbbbbbcc', 'abbbbbbbbbbbbbbbbbbcc', 'abbbbbbbbbbbbbbbbbbcc', 'abbbbbbbbbbbbbbbbbbcc'], abc(F));
  for (const [x, y, h] of [[3, 5, 6], [5, 9, 7], [2, 13, 6], [18, 6, 7], [20, 9, 8], [17, 14, 5], [7, 17, 4], [14, 18, 4]]) px(x, y, 1, h, P); // the plum of the feathers
  skull(PALE, 'long', 5); bitmap(7, 4, ['..aaaab..', '.aabbbbb.', 'aabbbbbbc', 'aabbbbbbc'], abc(['#3a3650', '#262238', '#181428']));
  bitmap(6, 8, ['..aaaaaaab...', '.aabbbbbbbb..', '.abWkbbWkbbb.', '.abbbbbbbbbbb', '..bbbbbbbcbbc', '...cbbcc..bbc', '...........bc'], { ...abc(M), W: '#efe3c8', k: '#0e0c1a' }); // the half mask, its beak out past the nose
  px(11, 15, 5, 1, '#5a1626'); px(12, 16, 3, 1, '#7c2238'); px(12, 14, 2, 1, PALE[2]);
  bitmap(16, 1, ['.kk...', 'kWkk..', 'kkkkkb', '.kkkk.', '..kk..'], { k: '#0e0c1a', W: '#efe3c8', b: '#8a8f9c' }); // the crow
}

/** 多萝西 (BACKLOG 288, docs/ART.md): a leather mask with a bird's beak, small round glasses sitting on it, herbs sticking out at its end; a length of green snake comes into the picture. */
function dorothy(): void {
  const L: Ramp = ['#a47c54', '#76583a', '#4a3626'], C: Ramp = ['#8b8a80', '#5f6058', '#383b3a'], G: Ramp = ['#b6e04a', '#7fa334', '#4c6420'];
  bust(C, 18); bitmap(4, 2, ['...aaaaaa....', '..aabbbbbb...', '.aabbbbbbbb..', '.abbbbbbbbbc.', 'aabbbbbbbbbc.', 'abbbbbbbbbbc.', 'abbbbbbbbbbc.', 'abbbbbbbbbbc.', 'abbbbbbbbbcc.', '.bbbbbbbbbc..', '.bbbbbbbbcc..', '.cbbbbbbbcc..', '..cbbbbbcc...', '...cccccc....'], abc(C)); // a hood of faded cloth
  bitmap(8, 5, ['..aaaaaa......', '.aabbbbbb.....', '.abbbbbbbb....', '.abbbbbbbba...', '.abbbbbbbbbba.', '.abbbbbbbbbbbb', '..bbbbbbbbbbbc', '..cbbbbbbccccc', '...cbbbcc.....', '....ccc.......'], abc(L)); // the mask, its beak out to the right and down
  for (const x of [10, 15]) { bitmap(x, 7, ['.BBB.', 'BgggB', 'BgWgB', 'BgggB', '.BBB.'], { B: BRASS[0], g: '#24343c', W: '#d8eef0' }); } px(14, 9, 1, 1, BRASS[1]);
  for (const [x, y] of [[20, 13], [21, 14], [19, 13]]) px(x, y, 1, 2, '#8a9a58'); // herbs
  for (const y of [7, 9, 11, 13]) px(8, y, 1, 1, L[2]); // stitches
  bitmap(11, 15, ['......aab...', '....aabbbb..', '...aabkbbbc.', '..aabbbbbbR.', '.aabbbcccc..', 'aabbbc......', 'abbbc.......', 'abbbc.......'], { ...abc(G), k: DARK, R: '#c8303c' }); for (const [x, y] of [[13, 19], [12, 21], [16, 16]]) px(x, y, 1, 1, G[2]); // the snake
}

/** 艾薇 (BACKLOG 289, docs/ART.md): two bars of mud across the face, a bow taller than anybody behind the shoulder with rabbit skins drying on its string, grey fur round the neck, a hood of 猎绿. */
function ivy(): void {
  const L: Ramp = ['#86a35c', '#4a6b3a', '#2c4228'], F: Ramp = ['#e6e0d4', '#b0a89e', '#746e6a'], M: Ramp = ['#7a5a3c', '#5a4028', '#3c2a1a'], B: Ramp = ['#c79a64', '#9a7044', '#5a3a22'];
  bust(L); for (let y = 1; y < 22; y++) { const u = Math.round(4 - 3 * Math.sin((y / 22) * Math.PI)); px(u, y, 2, 1, y % 2 ? B[0] : B[1]); px(5, y, 1, 1, '#cfc8cc'); } bitmap(4, 5, ['.aab', 'aabb', 'aabb', '.abc', '.abc', '..b.'], abc(F)); bitmap(3, 13, ['.aab', 'aabb', '.abb', '..bc'], abc(F)); // the bow, the skins on its string
  skull(WARM, 'long', 5); bitmap(6, 3, ['...aaaaab...', '..aabbbbbb..', '.aabbbbbbbb.', 'aabb....bbb.', 'abb......bbc', 'abb.......bc', 'ab........bc', 'ab........bc', 'bb........cc', '.b........c.'], abc(L)); // the hood
  brows(8, '#4a3020', 1); eyes(10, '#2c4228', 1); nose(11, WARM[1]); bitmap(8, 9, ['aabbbabbb', '.........', '.........', 'abbbbbbb.'], abc(M)); px(9, 10, 1, 1, WHITE); px(14, 10, 1, 1, WHITE); px(11, 15, 3, 1, WARM[2]);
  bitmap(4, 17, ['.aab.aab.aab.aa.', 'aabbaabbabbaabbb', 'abbcabbcbbcabbcb', '.bc..bc.bc..bc..'], abc(F)); bitmap(15, 20, ['i.i.i', 'iiiii', '.i.i.'], { i: '#b9c0cc' }); // fur; the teeth of a trap at the shoulder strap
}

export const FOE_FACES: Record<string, () => void> = { buck, baul, reynard, cyrus, victor, augustine, ulf, morgan, katherine, otto, gilly, jesse, wendy, isabella, luen, kai, godwin, roland, corva, dorothy, ivy };
