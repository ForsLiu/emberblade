import base from './playwright.config';

// `npm run whole` (BACKLOG 199): the whole story in one go, from a new game and from an M1 save. About ten minutes a run: a check
// before a release, not one of `npm run e2e`'s (its parts are fullrun, fullrun2 and fullrun6 there).
export default { ...base, testDir: 'tests/whole', workers: 2, use: { ...base.use, actionTimeout: 30_000, screenshot: 'only-on-failure' as const } };
