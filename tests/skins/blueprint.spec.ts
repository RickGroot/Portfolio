import { test, expect } from '../helpers/skins';
import type { Locator, Page } from '@playwright/test';

/**
 * Blueprint: every card is a drawing sheet with a title block, and the player
 * card carries the drawing index. These check the furniture is there, reads
 * from the card's own fields, and stays inside the sheet's frame (the inner
 * rule, --fi in from the edge), not merely inside the card.
 *
 * Cards lie on the table at a slight angle (`rotate` on the slot), which
 * would inflate every bounding box. Rotation does not touch layout, so the
 * specs square the cards up before they measure.
 */
async function ready(page: Page) {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	await page.addStyleTag({ content: '[data-card] { rotate: none !important; }' });
	await page.waitForTimeout(900);
	await expect(page.locator('html')).toHaveAttribute('data-skin', 'blueprint');
}

type Box = { left: number; right: number; top: number; bottom: number };

/** The inner frame of a face: its box, --fi in from each edge. */
function frameOf(face: Locator): Promise<Box> {
	return face.evaluate((el) => {
		const probe = document.createElement('i');
		probe.style.cssText = 'position:absolute;width:var(--fi)';
		el.append(probe);
		const fi = probe.getBoundingClientRect().width;
		probe.remove();
		const r = el.getBoundingClientRect();
		return { left: r.left + fi, right: r.right - fi, top: r.top + fi, bottom: r.bottom - fi };
	});
}

function boxOf(el: Locator): Promise<Box> {
	return el.evaluate((e) => {
		const r = e.getBoundingClientRect();
		return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
	});
}

function expectInside(inner: Box, outer: Box, what: string) {
	expect(inner.left, `${what}: left`).toBeGreaterThanOrEqual(outer.left - 0.5);
	expect(inner.right, `${what}: right`).toBeLessThanOrEqual(outer.right + 0.5);
	expect(inner.top, `${what}: top`).toBeGreaterThanOrEqual(outer.top - 0.5);
	expect(inner.bottom, `${what}: bottom`).toBeLessThanOrEqual(outer.bottom + 0.5);
}

for (const width of [1366, 820, 390, 320]) {
	test.describe(`at ${width} wide`, () => {
		test.use({ viewport: { width, height: 900 } });

		test('every sheet but the ticket has a title block inside its frame', async ({ page }) => {
			await ready(page);
			const slots = page.locator('[data-card]');
			const count = await slots.count();
			expect(count).toBeGreaterThan(0);
			const clipped: string[] = [];
			for (let i = 0; i < count; i++) {
				const slot = slots.nth(i);
				const plate = slot.locator('.card.front .sk-plate');
				const isTicket = (await slot.getAttribute('data-format')) === 'ticket';
				if (isTicket) {
					await expect(plate).toBeHidden();
					continue;
				}
				await expect(plate).toBeVisible();
				await expect(plate.locator('.sk-no')).toHaveText(
					(await slot.getAttribute('data-no')) ?? '',
				);
				const id = await slot.getAttribute('data-card');
				const frame = await frameOf(slot.locator('.card.front'));
				expectInside(await boxOf(plate), frame, `${id} title block`);
				// Every cell shows its label and value whole.
				clipped.push(
					...(await plate.evaluate(
						(pl, card) =>
							[...pl.children]
								.filter((c) => getComputedStyle(c).display !== 'none')
								.filter((c) => c.scrollWidth > c.clientWidth || c.scrollHeight > c.clientHeight)
								.map(
									(c) =>
										`${card} ${c.className} ${c.scrollWidth}x${c.scrollHeight} in ${c.clientWidth}x${c.clientHeight}`,
								),
						id,
					)),
				);
			}
			expect(clipped, 'title block cells cut short').toEqual([]);
		});

		test('no picture on a front crosses the frame', async ({ page }) => {
			await ready(page);
			const fronts = page.locator('[data-card] .card.front');
			for (let i = 0; i < (await fronts.count()); i++) {
				const face = fronts.nth(i);
				const frame = await frameOf(face);
				const pics = face.locator('img, .screen, .player .frame');
				for (let j = 0; j < (await pics.count()); j++) {
					expectInside(await boxOf(pics.nth(j)), frame, `front ${i} picture ${j}`);
				}
			}
		});

		test('a TV back stands clear of the frame', async ({ page }) => {
			await ready(page);
			const backs = page.locator('[data-card] .card.back:has(.tv .stand)');
			expect(await backs.count()).toBeGreaterThan(0);
			for (let i = 0; i < (await backs.count()); i++) {
				const back = backs.nth(i);
				const frame = await frameOf(back);
				const stand = await boxOf(back.locator('.tv .stand'));
				// The rule is 1.5px deep; the stand keeps a few pixels of sheet above it.
				expect(
					frame.bottom - 1.5 - stand.bottom,
					`back ${i}: stand above the rule`,
				).toBeGreaterThan(4);
			}
		});

		test('the player card is the general arrangement, with the drawing index', async ({ page }) => {
			await ready(page);
			const player = page.locator('[data-card][data-format="player"]');
			const index = player.locator('.sk-index');
			await expect(index).toBeVisible();
			await expect(index.locator('li[data-current]')).toHaveCount(1);
			const frame = await frameOf(player.locator('.card.front'));
			const box = await boxOf(index);
			expectInside(box, frame, 'drawing index');
			// The index stops at the frame on a whole row: every row is either
			// all there or not drawn at all, never sliced through its letters.
			// Enough show to read as an index, and the current sheet is one.
			const rows = await index.locator('li').evaluateAll(
				(lis, b) =>
					lis.map((li) => {
						const r = li.getBoundingClientRect();
						const shown = Math.max(0, Math.min(r.bottom, b.bottom) - r.top);
						return {
							text: li.textContent?.trim() ?? '',
							whole: r.height > 1 && r.bottom <= b.bottom + 0.5,
							sliced: shown > 0.5 && r.bottom > b.bottom + 0.5,
							current: li.hasAttribute('data-current'),
						};
					}),
				box,
			);
			expect(
				rows.filter((r) => r.sliced).map((r) => r.text),
				'rows cut by the frame',
			).toEqual([]);
			expect(rows.filter((r) => r.whole).length).toBeGreaterThanOrEqual(8);
			expect(
				rows.some((r) => r.current && r.whole),
				'the current sheet is in view',
			).toBe(true);
		});

		test('a photo back carries its A-D marks down both sides of the frame', async ({ page }) => {
			await ready(page);
			const backs = page.locator('[data-card] .card.back');
			for (let i = 0; i < (await backs.count()); i++) {
				const face = backs.nth(i);
				// Whatever draws the side marks must hang them off the card itself,
				// in the band between the two rules. A positioned carrier (the photo's
				// pinned header) would put them in a corner, over the 1-4 marks.
				const report = await face.evaluate((card) => {
					const probe = document.createElement('i');
					card.append(probe);
					probe.style.cssText = 'position:absolute;width:var(--fo)';
					const fo = probe.getBoundingClientRect().width;
					probe.style.width = 'var(--fi)';
					const fi = probe.getBoundingClientRect().width;
					probe.remove();
					const out: string[] = [];
					let carriers = 0;
					for (const el of card.querySelectorAll('*')) {
						for (const ps of ['::before', '::after'] as const) {
							const s = getComputedStyle(el, ps);
							if (!/A.*D|D.*A/.test(s.content) || !s.content.includes('B')) continue;
							carriers++;
							const tag = `${el.className} ${ps}`;
							if (
								(el as HTMLElement).offsetParent !== card ||
								getComputedStyle(el).position !== 'static'
							)
								out.push(`${tag} is not hung off the card`);
							if (Math.abs(parseFloat(s.top) - fi) > 0.5)
								out.push(`${tag} top ${s.top}, frame ${fi}`);
							if (Math.abs(parseFloat(s.bottom) - fi) > 0.5) out.push(`${tag} bottom ${s.bottom}`);
							const side = ps === '::before' ? s.left : s.right;
							if (Math.abs(parseFloat(side) - fo) > 0.5)
								out.push(`${tag} side ${side}, band ${fo}`);
						}
					}
					if (carriers !== 2) out.push(`${carriers} side marks, not 2`);
					return out;
				});
				expect(report, `back ${i}`).toEqual([]);
			}
		});

		test('the torn stub fits, and so does the copied note', async ({ page, context }) => {
			await context.grantPermissions(['clipboard-read', 'clipboard-write']);
			await ready(page);
			const ticket = page.locator('.slot.ticket');
			await ticket.locator('.tear').click();
			await expect(ticket).toHaveClass(/is-torn/);
			const bk = ticket.locator('.stub.bk');
			const fit = await bk.evaluate((e) => ({ sh: e.scrollHeight, ch: e.clientHeight }));
			expect(fit.sh, 'the stub back scrolls').toBeLessThanOrEqual(fit.ch + 1);
			const stub = await boxOf(bk);
			expectInside(await boxOf(ticket.locator('.put-back')), stub, 'put it back');
			await ticket.locator('.copy').click();
			const note = ticket.locator('.copied');
			await expect(note).toContainText('Copied');
			expectInside(await boxOf(note), stub, 'copied note');
		});
	});
}

/**
 * Every piece of text on every card, fronts and backs, with its own and its
 * ::before/::after sizes, keyed by card and DOM path so two skins line up.
 */
function textSizes(page: Page) {
	return page.evaluate(() => {
		const out: Record<string, { px: number; what: string }> = {};
		const path = (el: Element, card: Element) => {
			const parts: number[] = [];
			for (let e: Element | null = el; e && e !== card; e = e.parentElement)
				parts.unshift(e.parentElement ? [...e.parentElement.children].indexOf(e) : 0);
			return parts.join('.');
		};
		// Zone references along the frame are drawing marks, not reading text.
		const zone = /^["']?[\s1-4A-D\\a]*["']?$/;
		for (const card of document.querySelectorAll('[data-card]')) {
			const id = (card as HTMLElement).dataset.card;
			for (const el of [card, ...card.querySelectorAll('*')]) {
				if (!el.getClientRects().length) continue;
				const key = `${id} ${path(el, card)}`;
				const what = `${id} ${el.tagName.toLowerCase()}.${String(el.className).split(' ').join('.')}`;
				const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
				if (own) out[key] = { px: parseFloat(getComputedStyle(el).fontSize), what };
				for (const ps of ['::before', '::after']) {
					const s = getComputedStyle(el, ps);
					if (!/^["'].*\S.*["']$/.test(s.content) || zone.test(s.content)) continue;
					out[`${key}${ps}`] = { px: parseFloat(s.fontSize), what: `${what}${ps}` };
				}
			}
		}
		return out;
	});
}

for (const width of [320, 1366]) {
	test(`at ${width} wide the skin sets no text under 10px`, async ({ page, browser }) => {
		await page.setViewportSize({ width, height: 900 });
		await ready(page);
		const mine = await textSizes(page);
		// The same page in the default skin: what the base already sets small
		// (shared labels at 9px) is the base's call, not this skin's.
		const plain = await browser.newContext({ viewport: { width, height: 900 } });
		const basePage = await plain.newPage();
		await basePage.goto('/');
		await basePage.waitForTimeout(900);
		const base = await textSizes(basePage);
		await plain.close();
		const small = Object.entries(mine)
			.filter(([key, { px }]) => px < 9.95 && !((base[key]?.px ?? Infinity) <= px + 0.05))
			.map(([, { px, what }]) => `${what} ${px}px`);
		expect(small).toEqual([]);
	});
}

test("each sheet's title block is in its own second ink, readable on the blue", async ({
	page,
}) => {
	await ready(page);
	const rows = await page.locator('[data-card]').evaluateAll((slots) => {
		// Computed colours come back as rgb() or, from color-mix, color(srgb …).
		const rgb = (s: string) => {
			const n = (s.match(/[\d.]+/g) ?? []).map(Number);
			return s.startsWith('color(') ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3);
		};
		const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
		const lum = (c: number[]) => {
			const [r = 0, g = 0, b = 0] = c.map((v) => {
				const x = v / 255;
				return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
			});
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const ratio = (a: number[], b: number[]) => {
			const [la, lb] = [lum(a), lum(b)];
			return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
		};
		return slots.flatMap((slot) => {
			const plate = slot.querySelector('.card.front .sk-plate');
			const label = slot.querySelector('.card.front .sk-plate .sk-no');
			const card = slot.querySelector('.card.front');
			if (!plate || !label || !card || getComputedStyle(plate).display === 'none') return [];
			const sheet = rgb(getComputedStyle(card).backgroundColor);
			const ink = rgb(getComputedStyle(plate).color);
			const dim = rgb(getComputedStyle(label, '::before').color);
			const pigment = hex(getComputedStyle(slot).getPropertyValue('--field').trim());
			return [
				{
					card: slot.getAttribute('data-card'),
					pigment: slot.getAttribute('data-pigment'),
					ink: ink.map(Math.round).join(),
					isPigment: ink.every((v, i) => Math.abs(v - (pigment[i] ?? -9)) < 1.5),
					inkRatio: ratio(ink, sheet),
					dimRatio: ratio(dim, sheet),
				},
			];
		});
	});
	expect(rows.length).toBeGreaterThan(0);
	const wrong = rows
		.filter((r) => !r.isPigment || r.inkRatio < 4.5 || r.dimRatio < 4.5)
		.map(
			(r) =>
				`${r.card} (${r.pigment}): ink ${r.inkRatio.toFixed(2)}, label ${r.dimRatio.toFixed(2)}`,
		);
	expect(wrong).toEqual([]);
	// One ink per pigment: kinds that differ read differently.
	const inks = new Map(rows.map((r) => [r.pigment, r.ink]));
	expect(new Set(inks.values()).size).toBe(inks.size);
});

test('under forced colours the frame is still drawn', async ({ page }) => {
	await page.emulateMedia({ forcedColors: 'active' });
	await ready(page);
	// The shadows that draw both rules are gone; the inner rule comes back as
	// an outline laid on the frame, --fi in from the edge.
	const s = await page
		.locator('[data-card] .card.front')
		.first()
		.evaluate((e) => {
			const probe = document.createElement('i');
			probe.style.cssText = 'position:absolute;width:var(--fi)';
			e.append(probe);
			const fi = parseFloat(getComputedStyle(probe).width);
			probe.remove();
			const c = getComputedStyle(e);
			return {
				outline: c.outlineStyle,
				width: parseFloat(c.outlineWidth),
				inset: -parseFloat(c.outlineOffset) - parseFloat(c.outlineWidth),
				fi,
			};
		});
	expect(s.outline).toBe('solid');
	expect(s.width).toBeGreaterThanOrEqual(1);
	expect(Math.abs(s.inset - s.fi), 'the outline sits on the inner frame').toBeLessThan(0.5);
	// The current row in the drawing index keeps its mark: a border, not a shadow.
	const mark = await page
		.locator('[data-card][data-format="player"] .sk-index li[data-current]')
		.evaluate((li) => {
			const c = getComputedStyle(li);
			return { style: c.borderLeftStyle, width: parseFloat(c.borderLeftWidth) };
		});
	expect(mark.style, 'the current row is marked').toBe('solid');
	expect(mark.width).toBeGreaterThanOrEqual(1);
});

test('the mono face is the self-hosted B612 subset', async ({ page }) => {
	await ready(page);
	const loaded = await page.evaluate(async () => {
		await document.fonts.ready;
		return document.fonts.check('700 12px blueprint-mono');
	});
	expect(loaded).toBe(true);
	const family = await page
		.locator('.sk-plate')
		.first()
		.evaluate((el) => getComputedStyle(el).fontFamily);
	expect(family.startsWith('blueprint-mono')).toBe(true);
});

/**
 * The thread through a set: brass pins at each sheet of a family and a thread
 * from pin to pin, drawn by .sk-pin and the four pseudo-element boxes of each
 * .sk-link (index.astro). Nothing at rest; the set of a hovered or focused
 * sheet comes up; only on the wide table.
 */
type Thread = {
	pins: {
		pin: string;
		fam: string;
		display: string;
		opacity: number;
		x: number;
		y: number;
		dur: string;
	}[];
	links: { fam: string; display: string; drawn: number; opacity: number[]; dur: string[] }[];
};

function threadOf(page: Page): Promise<Thread> {
	return page.evaluate(() => {
		const pins = [...document.querySelectorAll<HTMLElement>('.sk-pin')].map((e) => {
			const s = getComputedStyle(e);
			const r = e.getBoundingClientRect();
			return {
				pin: e.dataset['pin'] ?? '',
				fam: e.dataset['fam'] ?? '',
				display: s.display,
				opacity: Number(s.opacity),
				x: r.x + r.width / 2,
				y: r.y + r.height / 2,
				dur: s.transitionDuration,
			};
		});
		const links = [...document.querySelectorAll<HTMLElement>('.sk-link')].map((l) => {
			const b = l.querySelector('b')!;
			const boxes = [l, b].flatMap((el) =>
				(['::before', '::after'] as const).map((ps) => getComputedStyle(el, ps)),
			);
			const drawn = boxes.filter(
				(s) => s.content !== 'none' && parseFloat(s.width) > 0 && parseFloat(s.height) > 0,
			);
			return {
				fam: l.dataset['fam'] ?? '',
				display: getComputedStyle(l).display,
				drawn: drawn.length,
				opacity: drawn.map((s) => Number(s.opacity)),
				dur: drawn.map((s) => s.transitionDuration),
			};
		});
		return { pins, links };
	});
}

/** The sheet of the first pinned card: a card in a set. */
async function aSetCard(page: Page) {
	const code = await page.locator('.sk-pin').first().getAttribute('data-pin');
	const slot = page.locator(`.slot[data-family="${code}"]`);
	return { slot, fam: (await slot.getAttribute('data-fam')) ?? '' };
}

function expectOnly(t: Thread, fam: string | null) {
	expect(t.pins.length).toBeGreaterThan(0);
	expect(t.links.length).toBeGreaterThan(0);
	for (const p of t.pins) {
		expect(p.display, `pin ${p.pin}`).not.toBe('none');
		expect(p.opacity, `pin ${p.pin}`).toBe(p.fam === fam ? 1 : 0);
	}
	for (const l of t.links) {
		// One box of the four draws each link: the one pointing from pin to pin.
		expect(l.drawn, `a link in set ${l.fam}`).toBe(1);
		expect(l.opacity, `a link in set ${l.fam}`).toEqual([l.fam === fam ? 1 : 0]);
	}
}

test.describe('the thread through a set, on the wide table', () => {
	test.use({ viewport: { width: 1366, height: 900 } });

	test('at rest no pin or thread shows', async ({ page }) => {
		await ready(page);
		expectOnly(await threadOf(page), null);
	});

	test('hovering a sheet brings up its set, pinned at each sheet', async ({ page }) => {
		await ready(page);
		const { slot, fam } = await aSetCard(page);
		await slot.hover();
		const t = await threadOf(page);
		expectOnly(t, fam);
		// Each pin sits at the top centre of its own sheet.
		for (const p of t.pins.filter((x) => x.fam === fam)) {
			const r = await boxOf(page.locator(`.slot[data-family="${p.pin}"]`));
			expect(Math.abs(p.x - (r.left + r.right) / 2), `pin ${p.pin} x`).toBeLessThan(1.5);
			expect(Math.abs(p.y - (r.top + 15)), `pin ${p.pin} y`).toBeLessThan(1.5);
		}
	});

	test('keyboard focus on a sheet brings up its set', async ({ page }) => {
		await ready(page);
		let fam = '';
		for (let i = 0; i < 60 && !fam; i++) {
			await page.keyboard.press('Tab');
			fam = await page.evaluate(() => {
				const a = document.activeElement;
				const slot = a?.matches('.turn') ? a.closest<HTMLElement>('.slot') : null;
				const code = slot?.dataset['family'];
				return code && document.querySelector(`.sk-pin[data-pin="${code}"]`)
					? (slot.dataset['fam'] ?? '')
					: '';
			});
		}
		expect(fam, 'Tab reaches the turn button of a card in a set').not.toBe('');
		expectOnly(await threadOf(page), fam);
	});

	test('the pins and the thread take no clicks', async ({ page }) => {
		await ready(page);
		const { slot } = await aSetCard(page);
		await slot.hover();
		const t = await threadOf(page);
		const code = await slot.getAttribute('data-family');
		const pin = t.pins.find((p) => p.pin === code)!;
		// Whatever is under a pin or halfway along a thread is the sheet, not the drawing on it.
		const hits = await page.evaluate(
			(pts) =>
				pts.map(([x, y]) => {
					const el = document.elementFromPoint(x!, y!);
					return el?.closest('.sk-pin, .sk-link')
						? 'thread'
						: el?.closest('.slot')
							? 'sheet'
							: 'table';
				}),
			t.pins.map((p) => [p.x, p.y]),
		);
		expect(hits.filter((h) => h === 'thread')).toEqual([]);
		// A click on the pin turns the sheet under it.
		await page.mouse.click(pin.x, pin.y);
		await expect(slot).toHaveClass(/is-flipped/);
	});

	test('a dragged sheet takes its pin and thread along', async ({ page }) => {
		await ready(page);
		const { slot } = await aSetCard(page);
		const code = await slot.getAttribute('data-family');
		const box = await boxOf(slot);
		const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
		await page.mouse.move(x, y);
		const before = (await threadOf(page)).pins.find((p) => p.pin === code)!;
		await page.mouse.down();
		for (let i = 1; i <= 8; i++) await page.mouse.move(x + 15 * i, y + 10 * i);
		await page.mouse.up();
		await page.waitForTimeout(200);
		const after = (await threadOf(page)).pins.find((p) => p.pin === code)!;
		expect(after.opacity).toBe(1);
		expect(Math.abs(after.x - before.x - 120), 'pin x follows').toBeLessThan(3);
		expect(Math.abs(after.y - before.y - 80), 'pin y follows').toBeLessThan(3);
	});

	test('the set comes up at once under reduced motion, and eases in otherwise', async ({
		page,
	}) => {
		await ready(page);
		const { slot } = await aSetCard(page);
		await slot.hover();
		const durations = (t: Thread) => [
			...t.pins.map((p) => p.dur),
			...t.links.flatMap((l) => l.dur),
		];
		expect(new Set(durations(await threadOf(page)))).toEqual(new Set(['0s']));
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		expect(new Set(durations(await threadOf(page)))).toEqual(new Set(['0.18s']));
		// A paused table is as still as reduced motion.
		await page.locator('.still-toggle').click();
		expect(new Set(durations(await threadOf(page)))).toEqual(new Set(['0s']));
	});

	test('switching to another look and back leaves no thread behind', async ({ page }) => {
		await ready(page);
		const choose = async (name: string) => {
			await page.locator('.look-toggle').click();
			await page.locator(`[data-skin-choice="${name}"]`).click();
			await expect(page.locator('html')).toHaveAttribute('data-skin', name);
		};
		const other = await page
			.locator('[data-skin-choice]:not([data-skin-choice="blueprint"])')
			.first()
			.getAttribute('data-skin-choice');
		await choose(other!);
		const gone = await page.evaluate(() => ({
			shown: [...document.querySelectorAll('.sk-pin, .sk-link')].filter(
				(e) => getComputedStyle(e).display !== 'none',
			).length,
			anchors: [...document.querySelectorAll('.slot')].filter(
				(e) => getComputedStyle(e).anchorName !== 'none' && getComputedStyle(e).anchorName !== '',
			).length,
		}));
		expect(gone).toEqual({ shown: 0, anchors: 0 });
		await choose('blueprint');
		await page.mouse.move(2, 890);
		expectOnly(await threadOf(page), null);
		const { slot, fam } = await aSetCard(page);
		await slot.hover();
		expectOnly(await threadOf(page), fam);
	});
});

for (const width of [820, 390]) {
	test(`at ${width} wide (one column) there are no pins and no thread, focused or not`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await ready(page);
		const none = (t: Thread) =>
			[...t.pins.filter((p) => p.display !== 'none'), ...t.links.filter((l) => l.drawn > 0)].length;
		expect(none(await threadOf(page))).toBe(0);
		const { slot } = await aSetCard(page);
		await slot.locator('.turn').focus();
		expect(none(await threadOf(page))).toBe(0);
	});
}
