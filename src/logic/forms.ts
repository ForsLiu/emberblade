// What the hero is turned into now, and which moves that gives him (BACKLOG 323, SPEC M11 9.): 普攻, 冲锋 and the blow in the air are asked for through heroMoves() (logic/heroClass.ts), 举盾's key through
// `guardKey` (logic/hero.ts). The 夜罚者; a 龙骑士's shapes are more lines here (BACKLOG 324, 325, 332, 333). Nothing else of a form is in this file.
import { W } from './state';
import { nightMoves } from './night';
import type { GameData } from './data';

export type Form = 'night';
type Moves = GameData['moves'];
interface Row { /** In the place of the class's own. */ moves: () => Partial<Moves>; /** What 举盾's key does; null: 举盾. */ guard: 'nightOpen' | null }
const FORMS: Record<Form, Row> = { night: { moves: () => W.D.moves.knight.night, guard: 'nightOpen' } };
/** The form he is in, for the next key he presses; null: himself. */
export const formNow = (): Form | null => (nightMoves() ? 'night' : null);
export const formMoves = (): Partial<Moves> | null => { const f = formNow(); return f && FORMS[f].moves(); };
export const guardKey = (): Row['guard'] => { const f = formNow(); return f && FORMS[f].guard; };
