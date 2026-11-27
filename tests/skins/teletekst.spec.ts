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
	// the finite animations are done (the cursor blinks forever, so it is left out).
	await page.evaluate(() =>
		Promise.all(
			document
				.getAnimations()
				.filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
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
	});
}
