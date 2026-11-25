import { test, expect } from '../helpers/skins';

/**
 * The fixture skin exists to run the paths a real skin may take: the pointer
 * hook, a tilt of its own, no drag, the swap flip, a radius and a token. A
 * real skin's spec (tests/skins/<name>.spec.ts) is this file's pattern: it runs
 * in the project for that skin, with the skin already chosen.
 */
test.use({ viewport: { width: 1366, height: 900 } });

async function ready(page: import('@playwright/test').Page) {
	await page.goto('/');
	await page.waitForTimeout(900);
	await expect(page.locator('html')).toHaveAttribute('data-skin', 'fixture');
}

test('the skin sheet carries its tokens', async ({ page }) => {
	await ready(page);
	const card = page.locator('[data-card]').first().locator('.card.front');
	expect(await card.evaluate((el) => getComputedStyle(el).borderRadius)).toBe('10px');
	expect(
		await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--tilt'),
		),
	).toBe('6');
});

test('the pointer hook sets --px/--py on the hovered card only, and removes them on leave', async ({
	page,
}) => {
	await ready(page);
	const slots = page.locator('[data-card]');
	const first = slots.nth(0);
	const second = slots.nth(1);
	await first.scrollIntoViewIfNeeded();
	const box = (await first.locator('.turn').boundingBox())!;
	await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.75, { steps: 4 });
	const px = await first.evaluate((el) => el.style.getPropertyValue('--px'));
	const py = await first.evaluate((el) => el.style.getPropertyValue('--py'));
	expect(parseFloat(px)).toBeGreaterThan(15);
	expect(parseFloat(px)).toBeLessThan(35);
	expect(parseFloat(py)).toBeGreaterThan(65);
	expect(await second.evaluate((el) => el.style.getPropertyValue('--px'))).toBe('');
	await page.mouse.move(2, 2);
	expect(await first.evaluate((el) => el.style.getPropertyValue('--px'))).toBe('');
	expect(await first.evaluate((el) => el.style.getPropertyValue('--py'))).toBe('');
});

test('the tilt follows the skin: its --tilt of 6 leans at most 3 degrees each way', async ({
	page,
}) => {
	await ready(page);
	const first = page.locator('[data-card]').first();
	await first.scrollIntoViewIfNeeded();
	const box = (await first.locator('.turn').boundingBox())!;
	await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 4 });
	const ry = parseFloat(await first.evaluate((el) => el.style.getPropertyValue('--ry')));
	expect(Math.abs(ry)).toBeGreaterThan(2);
	expect(Math.abs(ry)).toBeLessThanOrEqual(3.01); // vamp's 14 would give 7
});

test('it swaps: no turn, the wrong face is hidden, and nothing drags', async ({ page }) => {
	await ready(page);
	const slot = page.locator('[data-card]').first();
	await slot.scrollIntoViewIfNeeded();
	const turn = slot.locator('.turn');
	await expect(slot.locator('.card.back')).toHaveCSS('visibility', 'hidden');
	await turn.click();
	await expect(slot).toHaveClass(/is-flipped/);
	await expect(slot.locator('.card.front')).toHaveCSS('visibility', 'hidden');
	await expect(slot.locator('.card.back')).toHaveCSS('visibility', 'visible');
	expect(await slot.locator('.flip').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
	await expect(turn).toHaveCSS('cursor', 'pointer');
});
