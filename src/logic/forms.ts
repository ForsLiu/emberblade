// What the hero is turned into now, and which moves that gives him (BACKLOG 323, SPEC M11 9.): 普攻, 冲锋 and the blow in the air are asked for through heroMoves() (logic/heroClass.ts), 举盾's key through
// `guardKey` (logic/hero.ts). The 夜罚者; a 龙骑士's with 火花 a drill in his hand (BACKLOG 325), or his wings (332); her back under him (333). Nothing else of a form is in this file.
import { W } from './state';
import { nightMoves } from './night';
import { heroShape } from './shapes';
import type { GameData } from './data';

export type Form = 'night' | 'drill' | 'wing' | 'mount';
type Moves = GameData['moves'];
interface Row { /** In the place of the class's own. */ moves: () => Partial<Moves>; /** What 举盾's key does; 'none': nothing; null: 举盾. */ guard: 'nightOpen' | 'none' | null }
const FORMS: Record<Form, Row> = { night: { moves: () => W.D.moves.knight.night, guard: 'nightOpen' }, drill: { moves: () => W.D.moves.knight.drill, guard: null }, wing: { moves: () => W.D.moves.knight.wing, guard: null }, mount: { moves: () => W.D.moves.knight.mount, guard: 'none' } };
/** The form he is in, for the next key he presses; null: himself. */
export const formNow = (): Form | null => { const s = heroShape(); return nightMoves() ? 'night' : s === 'drill' || s === 'wing' || s === 'mount' ? s : null; };
export const formMoves = (): Partial<Moves> | null => { const f = formNow(); return f && FORMS[f].moves(); };
export const guardKey = (): Row['guard'] => { const f = formNow(); return f && FORMS[f].guard; };
