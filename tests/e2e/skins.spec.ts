import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { test as plain, expect as plainExpect } from '@playwright/test';
import {
	test,
	expect,
	firstOther,
	skins,
	chooseSkin,
	newSkinContext,
	DEFAULT,
	skinMeta,
} from '../helpers/skins';

/**
 * The switch: what happens around the skins, not what any one of them looks
 * like. Everything is discovered; "the other skin" is the first one that is not
 * the default (the fixture, in a test build, until a real skin sorts before it).
 * Vamp's paper is the one colour the default look cannot be mistaken for.
 */
const VAMP_PAPER = 'rgb(242, 238, 227)';
const rgb = (hex: string) =>
	`rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const other = firstOther;
const skinRequests = (urls: string[]) => urls.filter((u) => /\/skins\/[^/]+\.css/.test(u));

test.describe('skins', () => {
	test.skip(!other, 'only one skin is discovered');

	test('the default is vamp, and no skin file is requested for it', async ({ page }) => {
		const urls: string[] = [];
		page.on('request', (r) => urls.push(r.url()));
		await page.goto('/');
		await page.waitForTimeout(600);
		await expect(page.locator('html')).toHaveAttribute('data-skin', DEFAULT);
		await expect(page.locator('html')).not.toHaveClass(/skin-pending/);
		expect(skinRequests(urls)).toEqual([]);
		expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
			VAMP_PAPER,
		);
	});

	test('a stored value that is not a skin falls back to vamp', async ({ page }) => {
		const urls: string[] = [];
		page.on('request', (r) => urls.push(r.url()));
		for (const value of ['no-such-skin', '"]x', DEFAULT + 'x', '']) {
			await page.addInitScript((v) => localStorage.setItem('skin', v), value);
			await page.goto('/');
			await expect(page.locator('html')).toHaveAttribute('data-skin', DEFAULT);
			await expect(page.locator('html')).not.toHaveClass(/skin-pending/);
		}
		expect(skinRequests(urls)).toEqual([]);
	});

	test('a chip switches the skin, stores it, and switches back', async ({ page }) => {
		const o = other!;
		const urls: string[] = [];
		page.on('request', (r) => urls.push(r.url()));
		await page.goto('/');
		await page.waitForTimeout(900);
		const group = page.getByRole('radiogroup', { name: 'Skin' });
		await expect(group.getByRole('radio')).toHaveCount(skins.length);
		await expect(group.getByRole('radio', { name: skinMeta(DEFAULT).label })).toBeChecked();

		const chip = group.getByRole('radio', { name: o.label });
		await chip.click();
		await expect(page.locator('html')).toHaveAttribute('data-skin', o.name);
		await expect(chip).toBeChecked();
		expect(await page.evaluate(() => localStorage.getItem('skin'))).toBe(o.name);
		expect(skinRequests(urls)).toHaveLength(1);
		expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
			rgb(o.paper),
		);

		await group.getByRole('radio', { name: skinMeta(DEFAULT).label }).click();
		await expect(page.locator('html')).toHaveAttribute('data-skin', DEFAULT);
		expect(await page.evaluate(() => localStorage.getItem('skin'))).toBeNull();
		expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
			VAMP_PAPER,
		);
	});

	test('a chosen skin survives a reload with no flash of vamp', async ({ page }) => {
		const o = other!;
		// Every animation frame, from the first: a frame that shows vamp's paper on
		// the page, or on the root while the body is let through, is a flash.
		await page.addInitScript((paper) => {
			const seen: string[] = [];
			(window as unknown as { __frames: string[] }).__frames = seen;
			const tick = () => {
				const html = document.documentElement;
				const body = document.body;
				if (body) {
					const shown = getComputedStyle(body).visibility !== 'hidden';
					const root = getComputedStyle(html).backgroundColor;
					const page = getComputedStyle(body).backgroundColor;
					if (shown && (page === paper || root === paper))
						seen.push(`${html.dataset['skin']} ${root} ${page}`);
				}
				requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
		}, VAMP_PAPER);
		await page.goto('/');
		await page.waitForTimeout(500);
		await page.locator(`[data-skin-choice="${o.name}"]`).click();
		await expect(page.locator('html')).toHaveAttribute('data-skin', o.name);
		await page.reload();
		await page.waitForTimeout(1200);
		await expect(page.locator('html')).toHaveAttribute('data-skin', o.name);
		await expect(page.locator('html')).not.toHaveClass(/skin-pending/);
		const frames = await page.evaluate(
			() => (window as unknown as { __frames: string[] }).__frames,
		);
		// The first page load before the click showed vamp; only the reload counts.
		const afterReload = frames.filter((f) => !f.startsWith(`${DEFAULT} `));
		expect(afterReload, 'frames showing vamp paper under the chosen skin').toEqual([]);
		expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
			rgb(o.paper),
		);
	});

	test('the switcher works from the keyboard and is big enough to touch', async ({ page }) => {
		const o = other!;
		await page.goto('/');
		await page.waitForTimeout(900);
		// The chips are drawn small (28px); what a thumb hits is 44px: the chip's
		// width, and 22px above and below its middle, land on the chip itself.
		const chips = page.locator('.skins [role=radio]');
		const reach = await chips.evaluateAll((els) =>
			els.map((e) => {
				const r = e.getBoundingClientRect();
				const x = r.left + r.width / 2;
				const y = r.top + r.height / 2;
				const hit = (dy: number): boolean => document.elementFromPoint(x, y + dy) === e;
				return { width: r.width, height: r.height, above: hit(-21), below: hit(21) };
			}),
		);
		expect(reach.length).toBeGreaterThan(1);
		for (const r of reach) {
			expect(r.width).toBeGreaterThanOrEqual(44);
			expect(r.height).toBeLessThanOrEqual(32);
			expect(r.above && r.below, 'a 44px tall touch area').toBe(true);
		}
		const chip = page.locator(`[data-skin-choice="${o.name}"]`);
		await page.keyboard.press('Tab'); // out of the page's start, so :focus-visible follows keys
		await chip.focus();
		await page.keyboard.press('Shift+Tab');
		await page.keyboard.press('Tab');
		await expect(chip).toBeFocused();
		// A chip draws its focus ring as corner brackets on ::after (table.css).
		expect(await chip.evaluate((el) => getComputedStyle(el, '::after').borderTopWidth)).toBe('3px');
		await page.keyboard.press('Enter');
		await expect(page.locator('html')).toHaveAttribute('data-skin', o.name);
		await expect(chip).toBeChecked();
		await expect(chip).toBeFocused();
		await page.keyboard.press('Space');
		await expect(chip).toBeChecked();
	});

	test('a switch turns every card to its front and puts the stub back', async ({ page }) => {
		const o = other!;
		await page.goto('/');
		await page.waitForTimeout(900);
		const turns = page.locator('.slot .turn');
		await turns.nth(0).click();
		await turns.nth(2).click();
		await page.locator('.stub.fr').click();
		await expect(page.locator('.slot.is-flipped')).toHaveCount(2);
		await expect(page.locator('.slot.is-torn')).toHaveCount(1);

		const chip = page.locator(`[data-skin-choice="${o.name}"]`);
		await chip.focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('html')).toHaveAttribute('data-skin', o.name);
		await expect(page.locator('.slot.is-flipped')).toHaveCount(0);
		await expect(page.locator('.slot.is-torn')).toHaveCount(0);
		await expect(chip).toBeFocused();
		// The faces are back as a fresh page has them: fronts open, backs shut.
		const faces = await page.evaluate(() => ({
			fronts: [...document.querySelectorAll<HTMLElement>('.slot .front')].filter((f) => f.inert)
				.length,
			backs: [...document.querySelectorAll<HTMLElement>('.slot .back')].filter((b) => !b.inert)
				.length,
			pressed: document.querySelectorAll('.slot .turn[aria-pressed="true"]').length,
			stubShut: document.querySelector<HTMLElement>('.stub.bk')?.inert,
			stubOpen: document.querySelector('.stub.fr')?.getAttribute('aria-expanded'),
		}));
		expect(faces).toEqual({ fronts: 0, backs: 0, pressed: 0, stubShut: true, stubOpen: 'false' });
	});

	// A switch leaves nothing behind: the page after "skin, then vamp" is the page a fresh visit to vamp has.
	test('switching to a skin and back leaves exactly the default page', async ({ browser }) => {
		const o = other!;
		const read = () => {
			const slots = [...document.querySelectorAll<HTMLElement>('.slot')];
			const props = [
				'aspect-ratio',
				'width',
				'border-top-width',
				'border-top-left-radius',
				'transform',
				'font-family',
				'background-color',
				'color',
				'filter',
			];
			const of = (el: Element) => {
				const cs = getComputedStyle(el);
				return props.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';');
			};
			return {
				root: of(document.documentElement) + of(document.body),
				slots: slots.map((el) => {
					const r = el.getBoundingClientRect();
					return `${of(el)}|${of(el.querySelector('.card.front')!)}|${of(el.querySelector('.disp') ?? el)}|${Math.round(r.width)}x${Math.round(r.height)}`;
				}),
				sheets: [...document.styleSheets].filter((x) => !x.disabled && x.href?.includes('/skins/'))
					.length,
				fonts: [...document.fonts].filter(
					(f) => f.status === 'loaded' && !/Archivo|Inter|Mono/i.test(f.family),
				).length,
			};
		};
		const open = async () => {
			const context = await browser.newContext({
				viewport: { width: 1280, height: 900 },
				reducedMotion: 'reduce',
			});
			const page = await context.newPage();
			await page.goto('/');
			await page.waitForFunction(() => !document.documentElement.classList.contains('will-deal'));
			await page.waitForTimeout(400);
			return { context, page };
		};
		const fresh = await open();
		const want = await fresh.page.evaluate(read);
		await fresh.context.close();
		const back = await open();
		const group = back.page.getByRole('radiogroup', { name: 'Skin' });
		await group.getByRole('radio', { name: o.label }).click();
		await expect(back.page.locator('html')).toHaveAttribute('data-skin', o.name);
		await group.getByRole('radio', { name: skinMeta(DEFAULT).label }).click();
		await expect(back.page.locator('html')).toHaveAttribute('data-skin', DEFAULT);
		await back.page.evaluate(() => document.fonts.ready);
		await back.page.waitForTimeout(400);
		const got = await back.page.evaluate(read);
		expect(got.sheets, 'a skin sheet is still on').toBe(0);
		expect(got.root).toBe(want.root);
		expect(got.slots).toEqual(want.slots);
		await back.context.close();
	});

	// A card that turns about its left edge must come to rest where it was, not one width to the left.
	test('a left-hinge card stays inside its footprint when turned', async ({ browser }) => {
		const hinged = skins.filter((s) => s.flip === 'left-hinge');
		test.skip(hinged.length === 0, 'no left-hinge skin discovered');
		for (const h of hinged) {
			const context = await newSkinContext(browser, h.name, {
				viewport: { width: 1280, height: 900 },
				reducedMotion: 'reduce',
			});
			const page = await context.newPage();
			await page.goto('/');
			await page.waitForFunction(() => !document.documentElement.classList.contains('will-deal'));
			const slot = page.locator('[data-card="nlziet"]');
			await slot.scrollIntoViewIfNeeded();
			await slot.locator('.turn').click();
			await expect(slot).toHaveClass(/is-flipped/);
			// The pointer's lean tilts the card a few degrees: measure with it away.
			await page.mouse.move(2, 2);
			await page.waitForTimeout(900);
			const [s, b] = await Promise.all([
				slot.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect),
				slot.locator('.card.back').evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect),
			]);
			for (const d of [b.left - s.left, s.right - b.right, b.top - s.top, s.bottom - b.bottom])
				expect(d, `${h.name}: the back leaves its footprint`).toBeGreaterThanOrEqual(-1);
			await context.close();
		}
	});

	test('a sheet that fails to load leaves vamp, on a reload and on a click', async ({
		page,
		context,
	}) => {
		const o = other!;
		await context.route('**/skins/*.css', (r) => r.abort());
		// A stored choice whose sheet is gone.
		await chooseSkin(context, o.name);
		await page.goto('/');
		await expect(page.locator('html')).toHaveAttribute('data-skin', DEFAULT);
		await expect(page.locator('html')).not.toHaveClass(/skin-pending/);
		await expect(page.locator('body')).toBeVisible();
		expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
			VAMP_PAPER,
		);
		// The same on a click: the chip does not claim a skin that never arrived.
		await page.waitForTimeout(900);
		await page.locator(`[data-skin-choice="${o.name}"]`).click();
		await page.waitForTimeout(400);
		await expect(page.locator('html')).toHaveAttribute('data-skin', DEFAULT);
		await expect(page.locator(`[data-skin-choice="${o.name}"]`)).not.toBeChecked();
	});

	test('a skin sheet is hashed, and served immutable', () => {
		const html = readFileSync('dist-test/index.html', 'utf8');
		const hrefs = [...html.matchAll(/<link[^>]*rel="x-skin"[^>]*href="([^"]+)"/g)].map(
			(m) => m[1]!,
		);
		expect(hrefs.length).toBe(skins.length - 1);
		for (const h of hrefs) expect(h).toMatch(/^\/skins\/[a-z0-9-]+\.[0-9a-f]{8}\.css$/);
		const config = JSON.parse(readFileSync('firebase.json', 'utf8')) as {
			hosting: { headers: { source: string; headers: { key: string; value: string }[] }[] };
		};
		const rule = config.hosting.headers.find((h) => h.source === '/skins/**');
		expect(rule?.headers.find((h) => h.key === 'Cache-Control')?.value).toMatch(/immutable/);
	});

	test('seven entries fit at 320px with no sideways scroll', async ({ browser, skin }) => {
		const context = await browser.newContext({ viewport: { width: 320, height: 800 } });
		await chooseSkin(context, skin);
		const page = await context.newPage();
		await page.goto('/');
		await page.waitForTimeout(900);
		// Seven is the six planned skins and vamp; the build has fewer, so pad with copies of a chip.
		await page.evaluate(() => {
			const group = document.querySelector('.skins')!;
			const chips = [...group.querySelectorAll('[role=radio]')];
			for (let i = chips.length; i < 7; i++) {
				const c = chips[i % chips.length]!.cloneNode(true) as HTMLElement;
				c.removeAttribute('data-skin-choice');
				c.textContent = 'Teletekst'; // the longest label a skin may have is 12 characters
				group.append(c);
			}
		});
		expect(await page.locator('.skins [role=radio]').count()).toBeGreaterThanOrEqual(7);
		const m = await page.evaluate(() => ({
			sw: document.documentElement.scrollWidth,
			cw: document.documentElement.clientWidth,
			bar: document.querySelector('.skins')!.getBoundingClientRect().right,
		}));
		expect(m.sw).toBeLessThanOrEqual(m.cw);
		expect(m.bar).toBeLessThanOrEqual(m.cw);
		await context.close();
	});
});

plain(
	'without JavaScript the page is vamp and there is no switcher',
	async ({ browser, baseURL }) => {
		const context = await browser.newContext({ javaScriptEnabled: false });
		const page = await context.newPage();
		const urls: string[] = [];
		page.on('request', (r) => urls.push(r.url()));
		await page.goto(baseURL!);
		await plainExpect(page.locator('html')).toHaveAttribute('data-skin', 'vamp');
		await plainExpect(page.locator('.skins')).toBeHidden();
		plainExpect(skinRequests(urls)).toEqual([]);
		await context.close();
	},
);

// The real build, which ships whatever is in src/skins and nothing else.
plain('the fixture skin is not in pnpm build', () => {
	plainExpect(existsSync('dist'), 'run pnpm build first').toBe(true);
	const real = existsSync('dist/skins') ? readdirSync('dist/skins') : [];
	plainExpect(real.filter((f) => f.startsWith('fixture'))).toEqual([]);
	plainExpect(readFileSync('dist/index.html', 'utf8')).not.toMatch(/data-skin="fixture/);
	plainExpect(readFileSync('dist/index.html', 'utf8')).not.toMatch(/data-skin-choice="fixture/);
});

// Every skin the real page advertises is a file the real build has, under the hash it names.
plain('every x-skin href in dist exists', () => {
	const html = readFileSync('dist/index.html', 'utf8');
	for (const [, href] of html.matchAll(/<link[^>]*rel="x-skin"[^>]*href="([^"]+)"/g))
		plainExpect(existsSync(`dist${href}`), `dist${href} is missing`).toBe(true);
});

// --fam is the family's rank (0, 1, 2...), not its letter: a skin picks a colour by it.
plain('every card has its own place in a family, numbered from 0', () => {
	const html = readFileSync('dist/index.html', 'utf8');
	const places = [...html.matchAll(/--fam:(\d+);--pos:(\d+)/g)].map(([, f, p]) => [+f!, +p!]);
	plainExpect(places.length).toBeGreaterThan(0);
	plainExpect(new Set(places.map(([f, p]) => `${f}.${p}`)).size).toBe(places.length);
	const fams = [...new Set(places.map(([f]) => f))].sort((a, b) => a! - b!);
	plainExpect(fams).toEqual(fams.map((_, i) => i));
});
