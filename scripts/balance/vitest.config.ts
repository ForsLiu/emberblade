import { defineConfig } from 'vitest/config';

// `npm run balance`: the headless first-playthrough simulation (BACKLOG 15). Not part of `npm run check`.
// BACKLOG 157: an hour per test — `playthrough --branch all` alone took 625 s (BACKLOG 151), `--rogue` plays chapter 2 twice.
export default defineConfig({ test: { include: ['scripts/balance/*.sim.ts'], testTimeout: 3_600_000 } });
