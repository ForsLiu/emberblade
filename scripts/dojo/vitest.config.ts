import { defineConfig } from 'vitest/config';

// `npm run dojo`: the headless 修炼场 sequence bot (BACKLOG 42). Not part of `npm run check`.
export default defineConfig({ test: { include: ['scripts/dojo/*.sim.ts'], testTimeout: 600_000 } });
