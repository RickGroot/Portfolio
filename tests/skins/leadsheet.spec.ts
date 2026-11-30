import { test, expect } from '../helpers/skins';

/**
 * The lead sheet tilts its photos and their tape over the card's one button. Under the hover
 * tilt a rotated box paints above the button, so without `pointer-events: none` on that
 * decoration a mouse click on the picture lands on the picture and the card never turns.
 */
test.use({ viewport: { width: 1280, height: 900 } });

test('a mouse click on a taped photo turns the card', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-skin', 'leadsheet');
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(900); // the deal

	const ids = await page.$$eval('.slot[data-kind="photo"]', (s) =>
		s.map((e) => (e as HTMLElement).dataset.card!),
	);
	expect(ids.length).toBeGreaterThan(0);

	for (const id of ids) {
		const slot = page.locator(`.slot[data-card="${id}"]`);
		const pic = slot.locator('.front :is(.photo, .winw)').first();
		await pic.scrollIntoViewIfNeeded();
		await page.waitForTimeout(150);
		const box = (await pic.boundingBox())!;
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;

		// Come in over the card as a mouse does: the hover tilt is what lifts the picture.
		await page.mouse.move(x - 20, y - 10);
		await page.mouse.move(x, y, { steps: 5 });
		await page.waitForTimeout(400);

		// What a mouse at the picture's centre hits must belong to the card's turn button.
		const onTurn = await page.evaluate(
			([px, py]) => !!document.elementFromPoint(px, py)?.closest('.turn'),
			[x, y] as const,
		);
		expect(onTurn, `${id}: the picture's centre is not on the turn button`).toBe(true);

		await page.mouse.click(x, y);
		await expect(slot, `${id} did not turn`).toHaveClass(/is-flipped/);
		await page.keyboard.press('Escape');
		await expect(slot).not.toHaveClass(/is-flipped/);
	}
});

/**
 * The How I work liner scrolls, but at rest its visible page must end between two lines, not
 * through one: the skin sizes a spacer so the bottom edge falls on the line grid.
 */
for (const width of [340, 390, 1024, 1440]) {
	test(`the liner ends on a whole line at rest, ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto('/');
		await expect(page.locator('html')).toHaveAttribute('data-skin', 'leadsheet');
		await page.evaluate(() => document.fonts.ready);
		// Layout boxes, not the tilted screen boxes.
		await page.addStyleTag({
			content:
				'*,*::before,*::after{transform:none!important;rotate:none!important;translate:none!important;scale:none!important;animation:none!important;transition:none!important}',
		});
		const sliced = await page.evaluate(() => {
			const s = document.querySelector<HTMLElement>('.back .bb.scroll')!;
			const bottom = s.getBoundingClientRect().top + parseFloat(getComputedStyle(s).height);
			const cut: string[] = [];
			for (const el of s.querySelectorAll('h2, h3, p')) {
				const range = document.createRange();
				range.selectNodeContents(el);
				for (const r of range.getClientRects()) {
					// 1px of tolerance: the top of a line's content area is above its ink.
					if (r.top < bottom - 1 && r.bottom > bottom + 1) cut.push(el.textContent.slice(0, 30));
				}
			}
			return { cut, hidden: s.scrollHeight - s.clientHeight };
		});
		expect(sliced.cut, 'a line is sliced by the bottom edge').toEqual([]);
		expect(sliced.hidden, 'the liner still scrolls').toBeGreaterThan(0);
	});
}

/**
 * On the narrowest phone the short labels hold one line: the tape's Side A and Side B headings,
 * and every front's period (a long role wraps beside it instead).
 */
test('the side headings and the periods hold one line at 320px', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 900 });
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-skin', 'leadsheet');
	await page.evaluate(() => document.fonts.ready);
	await page.addStyleTag({
		content:
			'*,*::before,*::after{transform:none!important;rotate:none!important;translate:none!important;scale:none!important;animation:none!important;transition:none!important}',
	});
	const wrapped = await page.evaluate(() => {
		const els = [...document.querySelectorAll('.back .jcard .sides h3, .sk-period')];
		const out: string[] = [];
		for (const el of els) {
			const range = document.createRange();
			range.selectNodeContents(el);
			const tops = new Set(
				[...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)),
			);
			if (tops.size > 1)
				out.push(`${el.closest('.slot')?.getAttribute('data-card')}: ${el.textContent.trim()}`);
		}
		return { checked: els.length, out };
	});
	expect(wrapped.checked, 'no headings or periods found').toBeGreaterThan(2);
	expect(wrapped.out, 'these wrap at 320px').toEqual([]);
});

/**
 * An article's chord chart ends inside the blank lower half of its last row. A row is slashes in
 * its top half (3.4cqw) and blank below; a bottom edge in the slashes, or within a pixel of the
 * next row's start, shows a sliver of a row (at 2x, a fraction of a CSS pixel is enough).
 * A card's own height can land the foot in the blank half by luck, so each front is also
 * stretched through one whole row in eight steps: some step puts an uncapped foot in the slashes.
 */
test.describe('at 2x', () => {
	test.use({ deviceScaleFactor: 2 });
	for (const width of [320, 390, 768, 1024, 1440]) {
		test(`an article's chord chart shows whole rows only, ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto('/');
			await expect(page.locator('html')).toHaveAttribute('data-skin', 'leadsheet');
			await page.evaluate(() => document.fonts.ready);
			await page.addStyleTag({
				content:
					'*,*::before,*::after{transform:none!important;rotate:none!important;translate:none!important;scale:none!important;animation:none!important;transition:none!important}',
			});
			const charts = await page.evaluate(() =>
				[...document.querySelectorAll<HTMLElement>('.slot[data-kind="article"] .sk-fx')].flatMap(
					(fx) => {
						// The row pitch, resolved against the same container as the chart.
						const probe = document.createElement('i');
						probe.style.cssText = 'position:absolute;height:6.8cqw';
						fx.parentElement!.append(probe);
						const pitch = parseFloat(getComputedStyle(probe).height);
						probe.remove();
						const front = fx.closest<HTMLElement>('.front')!;
						const base = front.getBoundingClientRect().height;
						const card = fx.closest<HTMLElement>('.slot')!.dataset.card;
						const out = [];
						for (let step = 0; step < 8; step++) {
							const grow = (step * pitch) / 8;
							if (step) front.style.setProperty('height', `${base + grow}px`, 'important');
							const height = fx.getBoundingClientRect().height;
							out.push({ card: `${card} +${grow.toFixed(1)}px`, pitch, rest: height % pitch });
						}
						front.style.removeProperty('height');
						return out;
					},
				),
			);
			expect(charts.length, 'no article charts found').toBeGreaterThan(0);
			for (const c of charts) {
				expect(c.rest, `${c.card}: the chart's foot cuts into the slashes`).toBeGreaterThanOrEqual(
					c.pitch / 2 + 1,
				);
				expect(c.rest, `${c.card}: the chart's foot reaches the next row`).toBeLessThanOrEqual(
					c.pitch - 1,
				);
			}
		});
	}
});
