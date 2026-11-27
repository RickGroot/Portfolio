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

/** The widths the whole-line fit was measured at, phone to wide desktop. */
const WIDTHS = [320, 360, 390, 414, 480, 768, 1024, 1280, 1440, 1920];

/** Offsets are whole pixels, so a reading is good to about 0.7px; "within a pixel" is the promise. */
const PX = 1;

for (const width of WIDTHS) {
	test(`${width}px: How I work's back ends on a whole line at rest`, async ({ page }) => {
		await ready(page, width);
		const m = await liner(await open(page, '[data-card="how-i-work"]'));
		expect(m.scrollTop).toBe(0);
		const sliced = m.lines.filter(([top, bottom]) => top < m.edge - PX && bottom > m.edge + PX);
		expect(sliced, 'a line cut by the bottom edge').toEqual([]);
		const lastWhole = Math.max(...m.lines.filter(([, b]) => b <= m.edge + PX).map(([, b]) => b));
		expect(Math.abs(m.edge - lastWhole)).toBeLessThanOrEqual(PX);
	});

	test(`${width}px: each dotted rule on How I work has three quarters of a line above and below`, async ({
		page,
	}) => {
		await ready(page, width);
		const { lh, items } = await liner(await open(page, '[data-card="how-i-work"]'));
		expect(items.length).toBeGreaterThan(1);
		const air = 0.75 * lh;
		expect(Math.abs(items[0]!.pad - air), 'air above the first heading').toBeLessThanOrEqual(1.5);
		for (const [i, item] of items.entries()) {
			if (i === 0) continue;
			// The 1px rule takes no space: paragraph to heading is a line and a half, and the rule's
			// middle sits half a pixel off the centre of it. Each reading is rounded to a whole pixel;
			// the air above rests on three of them (the paragraph's top and height, the item's top).
			const prev = items[i - 1]!.bottom;
			const span = item.top + item.pad - prev;
			const rule = item.top + 0.5;
			expect(Math.abs(span - 2 * air), `paragraph to heading at rule ${i}`).toBeLessThanOrEqual(
				1.5,
			);
			expect(Math.abs(rule - prev - air), `air above rule ${i}`).toBeLessThanOrEqual(2);
			expect(Math.abs(item.top + item.pad - rule - air), `air below rule ${i}`).toBeLessThanOrEqual(
				1.5,
			);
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
		const rows = await slot.evaluate(
			(el, list) =>
				[...el.querySelectorAll<HTMLElement>(`.back ${list} > li`)].map((li) => {
					const rule = getComputedStyle(li, '::after');
					const c = getComputedStyle(li);
					return {
						rule: rule.content === 'none' ? 'none' : rule.borderTopStyle,
						top: c.borderTopStyle === 'none' || c.borderTopColor === 'rgba(0, 0, 0, 0)',
						bottom: c.borderBottomStyle,
						// The rule starts clear of the pip (the left border) rather than on its edge.
						inset: rule.content === 'none' ? 0 : parseFloat(rule.left),
					};
				}),
			list,
		);
		expect(rows.length, list).toBeGreaterThan(1);
		for (const [i, r] of rows.entries()) {
			expect(r.rule, `${list} row ${i}`).toBe(i === 0 ? 'none' : 'dotted');
			expect(r.top, `${list} row ${i}: no visible top border`).toBe(true);
			expect(r.bottom, `${list} row ${i}`).toBe('none');
			if (i > 0) expect(r.inset, `${list} row ${i}`).toBeGreaterThanOrEqual(1);
		}
		await page.keyboard.press('Escape');
		await page.waitForTimeout(300);
	}
});

/** Every card's plate edges: each shown pseudo-element, its box-shadow and its outline. */
function edges(page: Page) {
	return page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>('[data-card]')].flatMap((slot) => {
			const plate = slot.querySelector('.sk-plate');
			if (!plate) return [];
			return ['::before', '::after'].flatMap((pseudo) => {
				const c = getComputedStyle(plate, pseudo);
				if (c.display === 'none' || c.content === 'none') return [];
				return [
					{
						card: `${slot.dataset.card} (${[...slot.classList].find((k) => k !== 'slot')}) ${pseudo}`,
						type: [...slot.classList].find((k) => k !== 'slot')!,
						shadow: c.boxShadow !== 'none',
						outline: `${c.outlineStyle} ${c.outlineWidth}`,
					},
				];
			});
		}),
	);
}

test.describe('forced colours', () => {
	test.use({ forcedColors: 'active' });

	test('every edge of every plate keeps an outline in the system text colour', async ({ page }) => {
		await ready(page, 1366);
		const all = await edges(page);
		// Every card type, including the ones whose plate is the whole frame.
		for (const type of [
			'player',
			'ticket',
			'liner',
			'tape',
			'cast',
			'article',
			'sleeve',
			'polaroid',
			'listing',
			'slide',
		])
			expect(
				all.some((e) => e.type === type),
				type,
			).toBe(true);
		for (const e of all) expect(e.outline, e.card).toBe('solid 1px');
	});
});

test('without forced colours the plate edges are box-shadows, with no outline', async ({
	page,
}) => {
	await ready(page, 1366);
	for (const e of await edges(page)) {
		expect(e.shadow, e.card).toBe(true);
		expect(e.outline.split(' ')[0], e.card).toBe('none');
	}
});
