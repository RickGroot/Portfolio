import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/skins';

/**
 * Foil's own layout promises, which the per-skin specs do not see. Positions are read from offset
 * geometry (offsetTop, offsetHeight), not bounding rects: an open card is scaled and may lean.
 */

async function ready(page: Page, width: number) {
	await page.setViewportSize({ width, height: 900 });
	await page.goto('/');
	await page.waitForTimeout(900);
	await expect(page.locator('html')).toHaveAttribute('data-skin', 'foil');
}

async function open(page: Page, selector: string) {
	const slot = page.locator(selector).first();
	await slot.scrollIntoViewIfNeeded();
	await slot.locator('.front .turn').focus();
	await page.keyboard.press('Enter');
	await expect(slot).toHaveClass(/is-flipped/);
	await page.waitForTimeout(600);
	return slot;
}

/** How I work's back, in px from the top of the scrolling box's content. */
function liner(slot: import('@playwright/test').Locator) {
	return slot.evaluate((el) => {
		const bb = el.querySelector<HTMLElement>('.back .bb')!;
		const abs = (n: HTMLElement) => {
			let t = 0;
			for (let e: HTMLElement | null = n; e; e = e.offsetParent as HTMLElement | null)
				t += e.offsetTop + (e === n ? 0 : e.clientTop);
			return t;
		};
		const pad = parseFloat(getComputedStyle(bb).paddingTop);
		const origin = abs(bb) + bb.clientTop + pad;
		const lines: [number, number][] = [];
		for (const n of bb.querySelectorAll<HTMLElement>('h2, h3, p')) {
			const lh = parseFloat(getComputedStyle(n).lineHeight);
			const top = abs(n) - origin;
			for (let i = 0; i < Math.round(n.offsetHeight / lh); i++)
				lines.push([top + i * lh, top + (i + 1) * lh]);
		}
		const items = [...bb.querySelectorAll<HTMLElement>('.principles > li')].map((li) => {
			const last = li.lastElementChild as HTMLElement;
			return {
				top: abs(li),
				pad: abs(li.firstElementChild as HTMLElement) - abs(li),
				bottom: abs(last) + last.offsetHeight,
			};
		});
		return {
			lh: parseFloat(getComputedStyle(bb).lineHeight),
			edge: bb.clientHeight - pad,
			scrollTop: bb.scrollTop,
			lines,
			items,
		};
	});
}

for (const width of [320, 390, 1440]) {
	test(`${width}px: How I work's back ends on a whole line at rest`, async ({ page }) => {
		await ready(page, width);
		const m = await liner(await open(page, '[data-card="how-i-work"]'));
		expect(m.scrollTop).toBe(0);
		const sliced = m.lines.filter(([top, bottom]) => top < m.edge - 1.5 && bottom > m.edge + 1.5);
		expect(sliced, 'a line cut by the bottom edge').toEqual([]);
		const lastWhole = Math.max(...m.lines.filter(([, b]) => b <= m.edge + 1.5).map(([, b]) => b));
		expect(Math.abs(m.edge - lastWhole)).toBeLessThanOrEqual(1.5);
	});

	test(`${width}px: each dotted rule on How I work has the first item's air above and below`, async ({
		page,
	}) => {
		await ready(page, width);
		const { lh, items } = await liner(await open(page, '[data-card="how-i-work"]'));
		expect(items.length).toBeGreaterThan(1);
		const air = items[0]!.pad;
		expect(air).toBeGreaterThanOrEqual(0.5 * lh);
		for (const [i, item] of items.entries()) {
			if (i === 0) continue;
			const above = item.top - items[i - 1]!.bottom;
			const below = item.pad - 1; // the rule is the item's 1px top border
			expect(Math.abs(above - air), `air above rule ${i}`).toBeLessThanOrEqual(1.5);
			expect(Math.abs(below - air), `air below rule ${i}`).toBeLessThanOrEqual(1.5);
		}
	});
}

test('the highlight lists draw one dotted rule between rows and none under them', async ({
	page,
}) => {
	await ready(page, 1440);
	const lists = ['.tracks', '.eps', '.queue', '.points', '.record', '.feats', '.principles'];
	for (const list of lists) {
		const slot = await open(page, `[data-card]:has(.back ${list})`);
		const rules = await slot.evaluate(
			(el, list) =>
				[...el.querySelectorAll(`.back ${list} > li`)].map((li) => {
					const c = getComputedStyle(li);
					return `${c.borderTopStyle} ${c.borderBottomStyle}`;
				}),
			list,
		);
		expect(rules.length, list).toBeGreaterThan(1);
		expect(rules[0], list).toBe('none none');
		for (const r of rules.slice(1)) expect(r, list).toBe('dotted none');
		await page.keyboard.press('Escape');
		await page.waitForTimeout(300);
	}
});

test.describe('forced colours', () => {
	test.use({ forcedColors: 'active' });

	test('the window and the text box keep an edge in the system text colour', async ({ page }) => {
		await ready(page, 1366);
		const slot = page.locator('[data-card]:not(.player, .ticket, .liner)').first();
		const edges = await slot.evaluate((el) => {
			const plate = el.querySelector('.sk-plate')!;
			const pick = (pseudo: string) => {
				const c = getComputedStyle(plate, pseudo);
				return `${c.outlineStyle} ${c.outlineWidth}`;
			};
			return { window: pick('::after'), box: pick('::before') };
		});
		expect(edges).toEqual({ window: 'solid 1px', box: 'solid 1px' });
	});
});

test('without forced colours the window and the text box have no outline', async ({ page }) => {
	await ready(page, 1366);
	const plate = page.locator('[data-card]:not(.player, .ticket, .liner) .sk-plate').first();
	const styles = await plate.evaluate((el) => [
		getComputedStyle(el, '::after').outlineStyle,
		getComputedStyle(el, '::before').outlineStyle,
	]);
	expect(styles).toEqual(['none', 'none']);
});
