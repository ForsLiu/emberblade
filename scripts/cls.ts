// `--cls swordsman|gunner|…` for `npm run balance` (CLS) and `npm run dojo` (DOJO_CLS) (BACKLOG 201): whose class the
// simulations play (default: the one a new save has) and its branches (data/classes.json).
import { classOf, fixCls } from '../src/logic/classes';
import { DEFAULT_DATA, type BranchId } from '../src/logic/data';

const want = process.env.CLS || process.env.DOJO_CLS || fixCls(undefined);
const made = Object.keys(DEFAULT_DATA.growth.cls);
if (!made.includes(want)) throw new Error(`--cls ${want}: ${made.join(' / ')}`);
/** The class played. */
export const CLS = want;
/** Its branches; empty while none is made yet: the per-branch tables are then skipped, a playthrough runs without a master. */
export const BRANCHES: readonly BranchId[] = classOf(CLS).branches;
