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
