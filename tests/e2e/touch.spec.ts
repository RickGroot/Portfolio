import type { Locator, Page } from '@playwright/test';
import { test, expect, newSkinContext, skins } from '../helpers/skins';

/**
 * Touch: a phone has no hover, so the table gives it two things of its own.
 * A card is marked `is-seen` once, the first time it is on screen (a skin's
 * entrance hangs on it), and a card leans toward a finger that rests on it
 * (`is-pressed`, with the same properties a mouse sets). A scroll that starts
 * on a card must not rock it, and nothing moves under reduced motion.
 * See src/scripts/table.ts and docs/card-system.md, "Motion".
 */
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true };
test.use(PHONE);

type At = { x: number; y: number };

/** A pointer event of the given kind, as the browser would send it. */
async function send(turn: Locator, type: string, at: At, pointerType = 'touch'): Promise<void> {
	await turn.evaluate(
		(el, { type, at, pointerType }) => {
			el.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					composed: true,
					pointerId: 7,
					pointerType,
					isPrimary: true,
					clientX: at.x,
					clientY: at.y,
				}),
			);
		},
		{ type, at, pointerType },
	);
}

const prop = (slot: Locator, name: string): Promise<string> =>
	slot.evaluate((el, n) => (el as HTMLElement).style.getPropertyValue(n), name);

/** The lean the look asks for: its `--tilt`, read as src/scripts/skin.ts reads it. */
const tiltOf = (page: Page): Promise<number> =>
	page.evaluate(() => {
		const t = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tilt'));
		return Number.isFinite(t) ? t : 14;
	});

/** Which way a card leans about its upright axis: 1 to the right, -1 to the left, 0 level. */
const leanOf = async (slot: Locator): Promise<number> =>
	Math.sign(parseFloat(await prop(slot, '--ry')) || 0) || 0;

async function firstCard(page: Page) {
	await page.goto('/');
	await page.waitForTimeout(900); // the deal
	const slot = page.locator('[data-card]').first();
	const turn = slot.locator('.turn');
	const box = await turn.boundingBox();
	if (!box) throw new Error('the first card has no .turn on screen');
	const y = box.y + box.height / 2;
	return {
		slot,
		turn,
		left: { x: box.x + box.width * 0.15, y },
		right: { x: box.x + box.width * 0.85, y },
	};
}

test('a card is marked seen once: when it first comes into view, and for good', async ({
	page,
}) => {
	await page.goto('/');
	await page.waitForTimeout(900); // the deal
	const first = page.locator('[data-card]').first();
	const last = page.locator('[data-card]').last();
	await expect(first).toHaveClass(/is-seen/);
	await expect(last).not.toHaveClass(/is-seen/);

	await last.scrollIntoViewIfNeeded();
	await expect(last).toHaveClass(/is-seen/);
	await page.evaluate(() => scrollTo(0, 0));
	await expect(last).toHaveClass(/is-off/);
	await expect(last).toHaveClass(/is-seen/);
});

test('a card that is dealt is marked seen when it lands, not in the air', async ({ page }) => {
	await page.goto('/');
	// The moment the mark is there, the deal on that card is over.
	const state = await page.waitForFunction(() => {
		const slot = document.querySelector('[data-card]');
		if (!slot?.classList.contains('is-seen')) return false;
		return slot.getAnimations().some((a) => a.playState === 'running') ? 'in the air' : 'landed';
	});
	expect(await state.jsonValue()).toBe('landed');
});

test('a finger that rests on a card leans it, a rub moves the lean, letting go levels it', async ({
	page,
}) => {
	const { slot, turn, left, right } = await firstCard(page);
	// Toward the finger, as far as the look asks. A look may ask for none
	// (`--tilt: 0`): its card is pressed and its gloss follows, but it stays level.
	const tilt = await tiltOf(page);
	const [toRight, toLeft] = tilt > 0 ? [1, -1] : tilt < 0 ? [-1, 1] : [0, 0];

	// Not at once: a scroll that starts here would rock the card. Read in the
	// same task as the press, so the hold cannot run out in between.
	const atOnce = await turn.evaluate((el, at) => {
		el.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				composed: true,
				pointerId: 7,
				pointerType: 'touch',
				isPrimary: true,
				clientX: at.x,
				clientY: at.y,
			}),
		);
		return el.closest('.slot')?.classList.contains('is-pressed');
	}, right);
	expect(atOnce).toBe(false);
	await expect(slot).toHaveClass(/is-pressed/);
	expect(await leanOf(slot)).toBe(toRight);
	expect(parseFloat(await prop(slot, '--mx'))).toBeGreaterThan(60);

	await send(turn, 'pointermove', left);
	expect(await leanOf(slot)).toBe(toLeft);
	expect(parseFloat(await prop(slot, '--mx'))).toBeLessThan(40);

	await send(turn, 'pointerup', left);
	await expect(slot).not.toHaveClass(/is-pressed/);
	expect(await prop(slot, '--ry')).toBe('');
	expect(await prop(slot, '--rx')).toBe('');
	await expect(slot).not.toHaveClass(/is-flipped/);
});

test('a look that asks for no lean stays level under a finger, and still takes the press', async ({
	page,
}) => {
	// `--tilt: 0` is a look's to set (docs/card-system.md, "Tokens a skin may set").
	// Set on the root, where it beats any sheet, so every look runs this path.
	// An init script runs before the parser has made <html>: wait for it.
	await page.addInitScript(() => {
		const level = (): boolean => {
			const root = document.documentElement as HTMLElement | null;
			root?.style.setProperty('--tilt', '0');
			return !!root;
		};
		if (level()) return;
		const seen = new MutationObserver(() => {
			if (level()) seen.disconnect();
		});
		seen.observe(document, { childList: true });
	});
	const { slot, turn, left, right } = await firstCard(page);
	expect(await tiltOf(page)).toBe(0);

	await send(turn, 'pointerdown', right);
	await expect(slot).toHaveClass(/is-pressed/);
	expect(parseFloat(await prop(slot, '--ry'))).toBe(0);
	expect(parseFloat(await prop(slot, '--rx'))).toBe(0);
	expect(parseFloat(await prop(slot, '--mx'))).toBeGreaterThan(60);

	await send(turn, 'pointermove', left);
	expect(parseFloat(await prop(slot, '--ry'))).toBe(0);
	expect(parseFloat(await prop(slot, '--mx'))).toBeLessThan(40);

	await send(turn, 'pointerup', left);
	await expect(slot).not.toHaveClass(/is-pressed/);
	expect(await prop(slot, '--ry')).toBe('');
	await expect(slot).not.toHaveClass(/is-flipped/);
});

test('a touch the browser takes for a scroll never leans the card', async ({ page }) => {
	const { slot, turn, right } = await firstCard(page);
	await send(turn, 'pointerdown', right);
	await send(turn, 'pointercancel', right);
	await page.waitForTimeout(200);
	await expect(slot).not.toHaveClass(/is-pressed/);
	expect(await prop(slot, '--ry')).toBe('');

	// And one that is taken after the card leaned levels it again.
	await send(turn, 'pointerdown', right);
	await expect(slot).toHaveClass(/is-pressed/);
	await send(turn, 'pointercancel', right);
	await expect(slot).not.toHaveClass(/is-pressed/);
	expect(await prop(slot, '--ry')).toBe('');
});

test('the page still scrolls and zooms from a card: only a sideways rub is the card’s own', async ({
	page,
}) => {
	const { turn } = await firstCard(page);
	await expect(turn).toHaveCSS('touch-action', 'pan-y pinch-zoom');
});

test('a tap still turns the card, and leaves nothing pressed', async ({ page }) => {
	const { slot, right } = await firstCard(page);
	await page.touchscreen.tap(right.x, right.y);
	await expect(slot).toHaveClass(/is-flipped/);
	await page.waitForTimeout(200);
	await expect(slot).not.toHaveClass(/is-pressed/);
	expect(await prop(slot, '--ry')).toBe('');
});

test('a real finger: a rest leans the card, a scroll levels it and moves the page', async ({
	page,
}) => {
	const { slot, right } = await firstCard(page);
	const cdp = await page.context().newCDPSession(page);
	const touch = (type: string, points: At[]): Promise<unknown> =>
		cdp.send('Input.dispatchTouchEvent', {
			type: type as 'touchStart',
			touchPoints: points.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })),
		});

	await touch('touchStart', [right]);
	await expect(slot).toHaveClass(/is-pressed/);
	// Up the page, as a thumb scrolls: the browser takes the gesture.
	for (let step = 1; step <= 8; step++) {
		await touch('touchMove', [{ x: right.x, y: right.y - step * 15 }]);
	}
	await expect(slot).not.toHaveClass(/is-pressed/);
	await touch('touchEnd', []);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
	await expect(slot).not.toHaveClass(/is-flipped/);
});

test('a mouse press does not lean a card: a mouse hovers', async ({ page }) => {
	const { slot, turn, right } = await firstCard(page);
	await send(turn, 'pointerdown', right, 'mouse');
	await page.waitForTimeout(200);
	await expect(slot).not.toHaveClass(/is-pressed/);
});

test('reduced motion: a finger does not lean a card, and neither does a paused table', async ({
	browser,
	skin,
}) => {
	const context = await newSkinContext(browser, skin, { ...PHONE, reducedMotion: 'reduce' });
	const page = await context.newPage();
	const { slot, turn, right } = await firstCard(page);
	await send(turn, 'pointerdown', right);
	await page.waitForTimeout(200);
	await expect(slot).not.toHaveClass(/is-pressed/);
	expect(await prop(slot, '--ry')).toBe('');
	// Seen all the same: the mark is not motion, and a skin's entrance is off by CSS.
	await expect(slot).toHaveClass(/is-seen/);
	await context.close();

	const paused = await newSkinContext(browser, skin, PHONE);
	await paused.addInitScript(() => localStorage.setItem('still', '1'));
	const still = await paused.newPage();
	const again = await firstCard(still);
	await expect(still.locator('html')).toHaveClass(/still/);
	await send(again.turn, 'pointerdown', again.right);
	await still.waitForTimeout(200);
	await expect(again.slot).not.toHaveClass(/is-pressed/);
	await paused.close();
});

test('a skin’s pointer hook follows the finger too, and is cleared on letting go', async ({
	browser,
}) => {
	const pointer = skins.find((s) => s.pointer);
	test.skip(!pointer, 'no skin in this build asks for the pointer hook');
	const context = await newSkinContext(browser, pointer!.name, PHONE);
	const page = await context.newPage();
	const { slot, turn, left, right } = await firstCard(page);

	await send(turn, 'pointerdown', right);
	await expect(slot).toHaveClass(/is-pressed/);
	expect(parseFloat(await prop(slot, '--px'))).toBeGreaterThan(60);
	await send(turn, 'pointermove', left);
	expect(parseFloat(await prop(slot, '--px'))).toBeLessThan(40);
	await send(turn, 'pointerup', left);
	expect(await prop(slot, '--px')).toBe('');
	expect(await prop(slot, '--py')).toBe('');
	await context.close();
});
