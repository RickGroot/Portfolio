import {
	test as base,
	expect,
	type Browser,
	type BrowserContext,
	type BrowserContextOptions,
} from '@playwright/test';
import { loadSkins } from '../../scripts/skins.mjs';

/**
 * Skins in the specs. Everything is discovered from src/skins/* (plus the
 * fixture skin in a test build); no spec names a skin except tests/skins/<name>.spec.ts.
 *
 * How a spec runs once per skin: playwright.config.ts adds a project per
 * non-default skin that runs the files in PER_SKIN with `use: { skin }`. This
 * file's `test` seeds localStorage `skin` before the page's first script, which
 * is exactly what a returning visitor has, so the bootstrap applies the skin.
 */
export type SkinOptions = { skin: string };

/** A deployed preview channel has no fixture skin (it is built by `pnpm build`). */
const REAL_ONLY = !!process.env.PREVIEW_URL;

export const DEFAULT = 'vamp';

export const skins = loadSkins({ fixture: !REAL_ONLY }).map((s) => ({
	name: s.name,
	label: s.label,
	isDefault: s.isDefault,
	fixture: s.fixture,
	paper: s.palette.paper as string,
	pointer: s.pointer,
	drag: s.drag,
	flip: s.flip,
}));

export type SkinInfo = (typeof skins)[number];

/** The first skin that is not the default: what the switch specs drive. */
export const firstOther = skins.find((s) => !s.isDefault);

/** Meta of a skin by name. */
export function skinMeta(name: string): SkinInfo {
	const s = skins.find((x) => x.name === name);
	if (!s) throw new Error(`no skin named ${name}`);
	return s;
}

/** The spec files that run once per discovered skin (read by playwright.config.ts). */
export const PER_SKIN = [
	'a11y/a11y.spec.ts',
	'e2e/backs.spec.ts',
	'e2e/drag.spec.ts',
	'e2e/remote.spec.ts',
	'e2e/scrollbars.spec.ts',
	'e2e/touch.spec.ts',
];

/** Before the first script of every page in the context, as a returning visitor has it. */
export async function chooseSkin(context: BrowserContext, skin: string): Promise<void> {
	if (skin === DEFAULT) return;
	await context.addInitScript((name) => {
		try {
			localStorage.setItem('skin', name);
		} catch {
			// blocked storage: the page stays on the default
		}
	}, skin);
}

/** A context of its own (reduced motion, a viewport) on the skin under test. */
export async function newSkinContext(
	browser: Browser,
	skin: string,
	options: BrowserContextOptions = {},
): Promise<BrowserContext> {
	const context = await browser.newContext(options);
	await chooseSkin(context, skin);
	return context;
}

export const test = base.extend<SkinOptions>({
	skin: [DEFAULT, { option: true }],
	context: async ({ context, skin }, use) => {
		await chooseSkin(context, skin);
		await use(context);
	},
});

export { expect };
