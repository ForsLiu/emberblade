// 火花's pictures, letter for letter as docs/ART.md 火花落地（324） has them: her head shut and open, her body; her face from the front on the shield's top; the horned helmet, standing and in a 前滚翻; her five outlines and the
// egg of one not learned yet (龙的小像). Letters: a light, b middle, c dark; h, i horn; k ink (from the front: the eyes' starlight); w starlight; e, E the throat; y the chin.
import type { ShapeId } from '../logic/data';

export const SHUT = ['.........hh..', '..h.....hhi..', '.hh.....hi...', '.ihaaaahhi...', '..aabbbbaa...', '.aabbwkbbbaa.', '.abbbkkbbbbkb', '.cbbbbbbbbbbb', '..cebbccccccc', '...EEbyyyyy..', '....ccyyy....'];
export const OPEN = ['.........hh..', '..h.....hhi..', '.hh.....hi...', '.ihaaaahhi...', '..aabbbbaaa..', '.aabbwkbbbbab', '.abbbkkbbbbbb', '.cbbbbbkccccc', '..cebkkkEEe..', '..EEEkEEEe...', '...cbkyyyy...', '....cbyyyy...'];
export const BODY = ['..aaaaa....', '.aabbbbaa..', 'aabbbbbbbe.', 'abbbbbbbEEe', 'cbbbyyyyEe.', '.ccyyyyyc..', '..cb..cb...', '..cc..cc...'];
export const FRONT = ['............h', '...........ih', 'hi..aaaaa.ih.', 'hhiaaabbbaih.', '..aakbbbkab..', '..aabbbbbbc..', '..abcccccbc..', '....wcccw....'];
export const HELM = ['h.......h', 'hi.....hi', '.hi...hi.', '..aaaaa..', '.aaabbbc.', 'aaabbbbcc', 'akkkbkkkc', '.abbbbcc.', '..bb.cc..'];
export const HELM_BALL = ['.hh......hh..', '..hh....hh...', '...hi...ih...', '....hi.hi....', '....aaaaa....', '...aabbbbc...', '...abbbbbc...'];
export const GLYPHS: Record<ShapeId, readonly string[]> = {
  free: ['.............', '.......aa....', '.a....aaa....', 'aa....aa.....', 'aaaaaaaa.....', '.aaaaaaaaa...', 'aaaaa.aaaaaa.', 'aaaaaaaaaaaaa', 'aaaaaaaaaaaa.', '.aaaaa.......', '..aaaaaaaaa..', '...aaaaaaa...', '.............'],
  ward: ['...........a.', 'a.........aa.', 'aa.aaaaa.aa..', '.aaa.a.aaa...', '..aaaaaaa....', '.............', 'aaaaaaaaaaa..', 'aa.aa.aa.aa..', 'aaaaaaaaaaa..', '.aa.aa.aaa...', '..aaaaaaa....', '...aaaaa.....', '.....a.......'],
  drill: ['...........a.', '..........aa.', '.........aaa.', '.......a.aa..', '......aaa.a..', '....a.aaaa...', '...aaa.aa....', '..aaaaa.a....', '...aaaa......', '.aa.aa.a.....', '..aa..aa.....', '.aaaaa.......', 'aa..a........'],
  wing: ['..a..........', '..aa.........', '..aaaa.......', '..aaaaaa.....', '..a.aaaaaa...', '..a.aa.aaaa..', '.aa.aa.aa.aa.', '.a..aa..aa.a.', '.a..a...aa.aa', '.a..a...a...a', 'aa..a...a....', 'a............', '.............'],
  mount: ['.............', '..a..........', '.aaa......aa.', '.aaaa...aaaa.', '..aaaaaaaaa..', '..aaaaaaaaa..', '...aaaaaaa...', '.....aa......', '.....aa......', '.....aa......', '....aaaa.....', '....a..a.....', '....aaaa.....'],
};
export const EGG = ['.....aaa.....', '....aabbb....', '...aabbbbb...', '...abbbcbb...', '..aabbbcbbb..', '..abbbccbbc..', '..abbbcbbbc..', '..abbbbbbbc..', '..abbbbbbbc..', '..bbbbbbbcc..', '...bbbbbcc...', '....bcccc....', '.............'];
