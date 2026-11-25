import { test, expect } from '../helpers/skins';
import { readFileSync } from 'node:fs';
import { AA, checkTokens, contrast, loadSkins, solveAll } from '../../scripts/skins.mjs';
import { skins } from '../helpers/skins';

const PALETTE = loadSkins().find((s) => s.isDefault)!.palette;

// Every skin, found in src/skins (and the fixture, in a test run): the build already
// fails below AA, naming the skin and the pair; this holds the same line in the suite.
for (const skin of skins) {
	test(`${skin.name}: every pigment carries text at AA or better`, () => {
		const found = loadSkins({ fixture: true }).find((s) => s.name === skin.name)!;
		for (const [name, solved] of Object.entries(solveAll(found))) {
			expect(solved.ratio, `${skin.name} ${name}`).toBeGreaterThanOrEqual(AA);
			expect(contrast(solved.on, solved.field)).toBeCloseTo(solved.ratio, 5);
		}
	});
}

// The controls' own colours (focus ring 3:1, chips and bar text 4.5:1) are held per skin too.
for (const skin of skins) {
	test(`${skin.name}: focus, chip and bar colours pass`, () => {
		const found = loadSkins({ fixture: true }).find((s) => s.name === skin.name)!;
		expect(() => checkTokens(found)).not.toThrow();
	});
}

test('a failing focus colour is refused, naming the skin and the pair', () => {
	const base = loadSkins().find((s) => s.isDefault)!;
	const bad = { ...base, name: 'probe', palette: { ...base.palette, focus: '#f0ece0' } };
	expect(() => checkTokens(bad)).toThrow(/skin "probe": focus #f0ece0 on the ground/);
});

test('the manifest is pinned to the palette', () => {
	const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
		background_color: string;
		theme_color: string;
	};
	expect(manifest.background_color.toLowerCase()).toBe(PALETTE.paper);
	expect(manifest.theme_color.toLowerCase()).toBe(PALETTE.paper);
});

test('the rendered cards use the solved colours', async ({ page, skin }) => {
	const found = loadSkins({ fixture: true }).find((s) => s.name === skin)!;
	await page.goto('/');
	await page.waitForTimeout(300);
	const red = solveAll(found)['red']!;
	// The card carries which pigment it is; the skin's rules set the colours.
	await expect(page.locator('[data-card="nlziet"]')).toHaveAttribute('data-pigment', 'red');
	const got = await page.locator('[data-card="nlziet"]').evaluate((el) => {
		const probe = document.createElement('i');
		probe.style.color = getComputedStyle(el).getPropertyValue('--field');
		document.body.append(probe);
		const c = getComputedStyle(probe).color;
		probe.remove();
		return c;
	});
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(red.field.slice(i, i + 2), 16));
	expect(got).toBe(`rgb(${r}, ${g}, ${b})`);
});
