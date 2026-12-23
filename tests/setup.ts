// The test files share their worker threads (vite.config.ts `isolate: false`, BACKLOG 187: a new worker for each costs more
// than most of them run). Each file still starts clean: its own copy of every game module, no global left stubbed.
import { vi } from 'vitest';
vi.resetModules();
vi.unstubAllGlobals();
vi.restoreAllMocks();
vi.unstubAllEnvs();
vi.useRealTimers();
