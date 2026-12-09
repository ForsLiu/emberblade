import { defineConfig } from 'vitest/config';

// `npm run balance`: the headless first-playthrough simulation (BACKLOG 15). Not part of `npm run check`.
export default defineConfig({ test: { include: ['scripts/balance/*.sim.ts'], testTimeout: 600_000 } });
