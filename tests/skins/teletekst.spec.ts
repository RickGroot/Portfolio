import { test, expect } from '../helpers/skins';
import type { Locator, Page } from '@playwright/test';

/**
 * Teletekst's own layout promises, at a desktop table (cards about 280px wide) and a phone.
 * The front is laid out in container units, so these hold at every width the floors leave alone.
 */
async function ready(page: Page) {
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-skin', 'teletekst');
	await page.evaluate(() => document.fonts.ready);
	// A card on screen plays its entrance, a transform that skews every box it holds; measure once
	// the finite animations are done (the cursor blinks forever, so it is left out, and the touch
	// screen's picture swap follows the scroll, not the clock, so it never finishes).
	await page.evaluate(() =>
		Promise.all(
			document
				.getAnimations()
				.filter(
					(a) =>
						a.timeline === document.timeline &&
						a.effect?.getComputedTiming().iterations !== Infinity,
				)
				.map((a) => a.finished.catch(() => undefined)),
		),
	);
}

/**
 * Each clipping summary's box and line, where its text ends (the cover follows it), and whether
 * the mark and the cover are there: a mark at the foot of the box, and a cover that takes no
 * width in the line, so it lands right after the last word.
 */
function measure(summaries: Locator) {
	return summaries.evaluateAll((els) =>
		els.map((el) => {
			const s = el as HTMLElement;
			const box = s.getBoundingClientRect();
			const before = getComputedStyle(s, '::before');
			const after = getComputedStyle(s, '::after');
			const keys = s.closest('.sk-plate')!.querySelector('.sk-siblings')!;
			const text = s.firstChild as Text;
			const end = document.createRange();
			end.setStart(text, text.length - 1);
			end.setEnd(text, text.length);
			const rects = end.getClientRects();
			return {
				line: parseFloat(getComputedStyle(s).lineHeight),
				height: s.clientHeight,
				textEnd: rects[rects.length - 1]!.bottom - box.top,
				overKeys: box.bottom - keys.getBoundingClientRect().top,
				mark: before.content !== 'none' && before.backgroundImage !== 'none',
				markBottom: parseFloat(before.bottom),
				cover:
					after.content !== 'none' &&
					after.display === 'inline-block' &&
					parseFloat(after.marginRight) === -parseFloat(after.width) &&
					after.backgroundColor === before.backgroundColor &&
					Number(after.zIndex) > 0,
			};
		}),
	);
}

for (const viewport of [
	{ width: 1440, height: 900 },
	{ width: 390, height: 844 },
]) {
	test.describe(`${viewport.width}px`, () => {
		test.use({ viewport });

		test('a clipping summary stops on a whole line above the keys, and a cut one shows the mark', async ({
			page,
		}) => {
			await ready(page);
			const summaries = page.locator('.slot[data-format="article"] .sk-summary');
			expect(await summaries.count()).toBeGreaterThan(0);

			// One summary made too long for any page, one made a single line: both cases, whatever
			// the content says.
			await summaries.nth(0).evaluate((el) => {
				el.textContent = `${el.textContent} `.repeat(6);
			});
			if ((await summaries.count()) > 1) {
				await summaries.nth(1).evaluate((el) => {
					el.textContent = 'A short summary.';
				});
			}

			const all = await measure(summaries);
			for (const m of all) {
				expect(m.overKeys, 'the summary runs into the keys').toBeLessThanOrEqual(0.5);
				const lines = m.height / m.line;
				expect(Math.abs(lines - Math.round(lines)), 'the summary ends mid-line').toBeLessThan(0.05);
				expect(m.mark, 'the continuation mark is missing').toBe(true);
				expect(m.markBottom).toBe(0);
				expect(m.cover, 'the cover that hides the mark on a whole text is missing').toBe(true);
				// The text either ends on the box's last line (the cover hides the mark) or runs on
				// below it (the cover goes with it and the mark shows); never ends higher up, where
				// the mark would show under a finished text.
				// A glyph's box can stop a little above its line's foot, so half a line is the margin.
				const endsInBox = m.textEnd <= m.height + 1;
				if (endsInBox) expect(m.textEnd).toBeGreaterThan(m.height - m.line / 2);
			}
			expect(all[0]!.textEnd, 'the long summary was not cut').toBeGreaterThan(all[0]!.height + 1);
			if (all.length > 1)
				expect(all[1]!.height, 'the short summary is not one line').toBeCloseTo(all[1]!.line, 0);
		});

		test('no key label is set under 10px, one screen pixel per dot', async ({ page }) => {
			await ready(page);
			const sizes = await page
				.locator('.sk-siblings li')
				.evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
			expect(sizes.length).toBeGreaterThan(0);
			for (const size of sizes) expect(size).toBeGreaterThanOrEqual(10);
		});

		test('How I work names its principles no smaller than their text', async ({ page }) => {
			await ready(page);
			const pairs = await page
				.locator('.back .principles li')
				.evaluateAll((els) =>
					els.map((li) => [
						parseFloat(getComputedStyle(li.querySelector('h3')!).fontSize),
						parseFloat(getComputedStyle(li.querySelector('p')!).fontSize),
					]),
				);
			expect(pairs.length).toBeGreaterThan(0);
			for (const [h3, p] of pairs) expect(h3).toBeGreaterThanOrEqual(p!);
		});

		test('How I work leaves no word alone on a front row', async ({ page }) => {
			await ready(page);
			const lastLines = await page
				.locator('.slot[data-format="liner"] .card.front > ol li')
				.evaluateAll((els) =>
					els.map((li) => {
						// The top of each word's box; the last line's words share the last word's top.
						const tops: number[] = [];
						const walk = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
						for (let n = walk.nextNode(); n; n = walk.nextNode()) {
							for (const m of n.textContent!.matchAll(/\S+/g)) {
								const r = document.createRange();
								r.setStart(n, m.index);
								r.setEnd(n, m.index + m[0].length);
								tops.push(r.getClientRects()[0]!.top);
							}
						}
						const last = tops.at(-1)!;
						return {
							text: li.textContent.trim(),
							words: tops.length,
							onLast: tops.filter((t) => Math.abs(t - last) < 2).length,
						};
					}),
				);
			expect(lastLines.length).toBeGreaterThan(0);
			for (const l of lastLines) {
				if (l.words > 1 && l.onLast < l.words) {
					expect(l.onLast, `"${l.text}" ends with one word on its line`).toBeGreaterThan(1);
				}
			}
		});

		test('the pictures are square-cornered, like the rest of the page', async ({ page }) => {
			await ready(page);
			const radii = await page
				.locator('.card.front :is(.pic, .screen, .frame, .art, .winw, .photo, .sender)')
				.evaluateAll((els) => els.map((el) => getComputedStyle(el).borderRadius));
			expect(radii.length).toBeGreaterThan(0);
			for (const r of radii) expect(r).toBe('0px');
		});

		test('without round(), the fallback keeps every summary on whole lines above the keys', async ({
			page,
		}) => {
			await ready(page);
			// Chromium has round(), so the fallback never applies by itself: take the rules out of
			// the skin's @supports not (round()) block, apply them, and lift the round() cap.
			const fallback = await page.evaluate(() => {
				const find = (rules: CSSRuleList): string | null => {
					for (const r of Array.from(rules)) {
						if (
							r instanceof CSSSupportsRule &&
							/^not\b/.test(r.conditionText.trim()) &&
							r.conditionText.includes('round(')
						) {
							return Array.from(r.cssRules, (x) => x.cssText).join('\n');
						}
						if ('cssRules' in r) {
							const inner = find((r as CSSGroupingRule).cssRules);
							if (inner) return inner;
						}
					}
					return null;
				};
				for (const sheet of Array.from(document.styleSheets)) {
					const found = find(sheet.cssRules);
					if (found) return found;
				}
				return null;
			});
			expect(fallback, 'the skin has no fallback for a browser without round()').toContain(
				'sk-summary',
			);
			await page.addStyleTag({
				content: `html[data-skin='teletekst'] .slot[data-format='article'] .sk-summary { max-height: none; }\n${fallback}`,
			});
			const summaries = page.locator('.slot[data-format="article"] .sk-summary');
			await summaries.evaluateAll((els) => {
				for (const el of els) el.textContent = `${el.textContent} `.repeat(6);
			});
			for (const m of await measure(summaries)) {
				expect(m.overKeys, 'the fallback summary runs into the keys').toBeLessThanOrEqual(0.5);
				const lines = m.height / m.line;
				expect(Math.abs(lines - Math.round(lines))).toBeLessThan(0.05);
				expect(m.textEnd, 'the long summary was not cut').toBeGreaterThan(m.height + 1);
			}
		});
	});
}

for (const viewport of [
	{ width: 1440, height: 900 },
	{ width: 390, height: 844 },
]) {
	test.describe(`forced colours, ${viewport.width}px`, () => {
		test.use({ viewport, colorScheme: 'light' });

		test('a cut summary shows its mark, a whole one does not', async ({ page }) => {
			await page.emulateMedia({ forcedColors: 'active' });
			await ready(page);
			const summaries = page.locator('.slot[data-format="article"] .sk-summary');
			const count = await summaries.count();
			expect(count).toBeGreaterThan(1);
			// One summary cut and one whole, whatever the content says; the rest as they are.
			await summaries.nth(0).evaluate((el) => {
				el.textContent = `${el.textContent} `.repeat(6);
			});
			await summaries.nth(1).evaluate((el) => {
				el.textContent = 'A short summary.';
			});
			// A page arrives row by row the first time it comes on screen. Bring each one on screen and
			// let that finish there (a page off screen is paused), so no shot catches one arriving.
			for (let i = 0; i < count; i++) {
				const summary = summaries.nth(i);
				await summary.scrollIntoViewIfNeeded();
				await expect
					.poll(() => summary.evaluate((el) => el.closest('.slot')!.classList.contains('is-seen')))
					.toBe(true);
				await summary.evaluate((el) =>
					Promise.all(
						el
							.closest('.slot')!
							.getAnimations({ subtree: true })
							.filter(
								(a) =>
									a.timeline === document.timeline &&
									a.effect?.getComputedTiming().iterations !== Infinity,
							)
							.map((a) => a.finished.catch(() => undefined)),
					),
				);
			}
			const all = await measure(summaries);

			// What the mark adds to the picture: each summary shot with it, then without it.
			const shots = async () => {
				const out: Buffer[] = [];
				for (let i = 0; i < count; i++) {
					out.push(await summaries.nth(i).screenshot({ animations: 'disabled', caret: 'hide' }));
				}
				return out;
			};
			const withMark = await shots();
			const off = await page.addStyleTag({
				content: `html[data-skin='teletekst'] .sk-summary::before { content: none !important; }`,
			});
			const withoutMark = await shots();
			await off.evaluate((el) => (el as Element).remove());

			let cut = 0;
			for (let i = 0; i < count; i++) {
				const isCut = all[i]!.textEnd > all[i]!.height + 1;
				if (isCut) cut++;
				const shows = !withMark[i]!.equals(withoutMark[i]!);
				expect(
					shows,
					isCut
						? `summary ${i} is cut but shows no mark`
						: `summary ${i} is whole but shows the mark`,
				).toBe(isCut);
			}
			expect(cut, 'no summary was cut').toBeGreaterThan(0);
			expect(cut, 'every summary was cut').toBeLessThan(count);
		});
	});
}

const PICTURE =
	'.card.front :is(.pic, .screen, .frame, .art, .winw, .photo) img, .card.front .sender svg';

/** The filter on each pictured card's front picture, by slot index. */
function pictures(page: Page) {
	return page.locator('.slot').evaluateAll(
		(slots, sel) =>
			slots.flatMap((s, i) => {
				const pic = s.querySelector(sel);
				const r = s.getBoundingClientRect();
				return pic && r.top >= 0 && r.bottom <= innerHeight
					? [{ i, mosaic: getComputedStyle(pic).filter.startsWith('url(') }]
					: [];
			}),
		PICTURE,
	);
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
	test.describe(`the picture under a resting mouse, ${reducedMotion}`, () => {
		test.use({ viewport: { width: 1440, height: 900 }, reducedMotion });

		test('a hovered card shows its picture; the others keep the mosaic', async ({ page }) => {
			await ready(page);
			const before = await pictures(page);
			expect(before.length).toBeGreaterThan(1);
			expect(before.every((p) => p.mosaic)).toBe(true);
			const { i } = before[0]!;
			const slot = page.locator('.slot').nth(i);
			const pic = slot.locator(PICTURE).first();
			const box = (await slot.boundingBox())!;
			const x = box.x + box.width / 2;
			const y = box.y + box.height / 2;
			await page.mouse.move(2, 2);
			await page.mouse.move(x, y);
			if (reducedMotion === 'no-preference') {
				// A mouse passing over does not flicker every picture: the swap waits for it to rest.
				expect(await pic.evaluate((el) => getComputedStyle(el).filter)).toMatch(/^url\(/);
			}
			await expect.poll(() => pic.evaluate((el) => getComputedStyle(el).filter)).toBe('none');
			const after = await pictures(page);
			expect(after.filter((p) => p.i !== i).every((p) => p.mosaic)).toBe(true);
			// Only the picture changes: the turn button still takes the press.
			const hit = await page.evaluate(
				([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('.turn'),
				[x, y],
			);
			expect(hit).toBe(true);
			await page.mouse.move(2, 2);
			expect(await pic.evaluate((el) => getComputedStyle(el).filter)).toMatch(/^url\(/);
		});

		test('keyboard focus on a card shows its picture', async ({ page }) => {
			await ready(page);
			const { i } = (await pictures(page))[0]!;
			const slot = page.locator('.slot').nth(i);
			await page.keyboard.press('Tab');
			await slot.locator('.card.front .turn').focus();
			await expect
				.poll(() =>
					slot
						.locator(PICTURE)
						.first()
						.evaluate((el) => getComputedStyle(el).filter),
				)
				.toBe('none');
		});
	});
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
	test.describe(`the picture on a touch screen, ${reducedMotion}`, () => {
		test.use({
			viewport: { width: 390, height: 844 },
			isMobile: true,
			hasTouch: true,
			reducedMotion,
		});

		test('the card in the middle of the screen shows its picture', async ({ page }) => {
			await ready(page);
			expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true);
			const slot = page
				.locator('.slot')
				.filter({ has: page.locator(PICTURE) })
				// Far enough down the table to scroll to the screen's foot.
				.nth(3);
			const pic = slot.locator(PICTURE).first();
			const filter = () => pic.evaluate((el) => getComputedStyle(el).filter);
			// Put the card's middle on the screen's middle, then just its top edge at the foot.
			const place = (at: number) =>
				slot.evaluate(
					(s, a) => {
						const r = s.getBoundingClientRect();
						scrollBy(0, r.top + r.height * a.card - innerHeight * a.screen);
					},
					at === 0.5 ? { card: 0.5, screen: 0.5 } : { card: 0, screen: at },
				);

			await place(0.5);
			if (reducedMotion === 'reduce') {
				// No scroll-driven swap under reduced motion: the page keeps its mosaic.
				await page.waitForTimeout(200);
				expect(await filter()).toMatch(/^url\(/);
				return;
			}
			await expect.poll(filter).toBe('none');
			// Every other card on screen keeps the mosaic.
			await slot.evaluate((s) => s.setAttribute('data-centred', ''));
			const others = await page.locator('.slot:not([data-centred])').evaluateAll(
				(slots, sel) =>
					slots.flatMap((s) => {
						const p = s.querySelector(sel);
						const r = s.getBoundingClientRect();
						return p && r.bottom > 0 && r.top < innerHeight ? [getComputedStyle(p).filter] : [];
					}),
				PICTURE,
			);
			expect(others.length).toBeGreaterThan(0);
			for (const f of others) expect(f).toMatch(/^url\(/);
			// Only the picture changes: the turn button still takes the tap.
			const box = (await slot.locator('.card.front').boundingBox())!;
			const hit = await page.evaluate(
				([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('.turn'),
				[box.x + box.width / 2, box.y + box.height / 2],
			);
			expect(hit).toBe(true);
			// A card only just coming on screen is still a mosaic.
			await place(0.9);
			expect(await slot.evaluate((s) => s.getBoundingClientRect().top / innerHeight)).toBeCloseTo(
				0.9,
				1,
			);
			await expect.poll(filter).toMatch(/^url\(/);
		});
	});
}

test.describe('the first sight of a page', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

	test('the entrance cuts nothing the face does not already cut', async ({ page }) => {
		await ready(page);
		// The entrance is a mask, which cuts at the face's edge. That is free only on a face that
		// already hides its overflow; anything that reaches past the face (a stub, a focus ring)
		// would be cut off for the length of the entrance.
		const faces = await page.locator('.slot').evaluateAll((slots) =>
			slots.map((s) => {
				s.classList.remove('is-seen');
				s.getBoundingClientRect();
				s.classList.add('is-seen');
				const front = s.querySelector('.card.front')!;
				const entrance = front
					.getAnimations()
					.some((a) => a instanceof CSSAnimation && a.animationName.startsWith('teletekst'));
				return {
					format: s.getAttribute('data-format'),
					entrance,
					overflow: getComputedStyle(front).overflow,
				};
			}),
		);
		expect(faces.filter((f) => f.entrance).length).toBeGreaterThan(0);
		for (const f of faces) {
			if (f.entrance)
				expect(f.overflow, `the ${f.format} front shows past its edge`).toBe('hidden');
		}
	});

	test('a tap while the page paints in turns the card', async ({ page }) => {
		await ready(page);
		const slot = page.locator('.slot:has(.card.front .turn)').first();
		await slot.scrollIntoViewIfNeeded();
		// The shared table marks a card .is-seen the first time it is on screen; do that here and
		// hold the entrance a fifth of the way in, inside the window where a tap used to be lost.
		const held = await slot.evaluate((s) => {
			s.classList.remove('is-seen');
			// Read layout so the class change restarts the animation.
			s.getBoundingClientRect();
			s.classList.add('is-seen');
			const front = s.querySelector('.card.front')!;
			const entrance = front
				.getAnimations()
				.find((a) => a instanceof CSSAnimation && a.animationName.startsWith('teletekst'));
			if (!entrance) return false;
			entrance.pause();
			entrance.currentTime = 100;
			return true;
		});
		expect(held, 'the front has no entrance to tap through').toBe(true);
		const box = (await slot.locator('.card.front').boundingBox())!;
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;
		const hit = await page.evaluate(
			([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('.turn'),
			[x, y],
		);
		expect(hit, 'the turn button is out of hit testing during the entrance').toBe(true);
		await page.touchscreen.tap(x, y);
		await expect(slot).toHaveClass(/\bis-flipped\b/);
	});
});
