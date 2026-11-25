#!/usr/bin/env node
/*
 * The test build: the site plus the fixture skin (tests/fixtures/skins/), into
 * dist-test/. `pnpm build` never contains the fixture; tests/e2e/skins.spec.ts
 * asserts that. The Playwright web server serves this folder.
 */
import { spawnSync } from 'node:child_process';

const r = spawnSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'], {
	stdio: 'inherit',
	env: { ...process.env, SKIN_FIXTURE: '1' },
});
process.exit(r.status ?? 1);
