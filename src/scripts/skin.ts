/*
 * Skins, in the browser: the switcher, and what the script needs to know
 * about the skin that is on. It is part of the one bundle (table.ts imports
 * it), so it costs no request.
 *
 * What is on the page: <html data-skin> names the skin; the default (vamp) is
 * the base cascade, any other is a stylesheet fetched on demand. The head has
 * one `<link rel="x-skin" data-skin href ...>` per other skin (an unknown rel,
 * so the browser fetches nothing). The bootstrap in BaseLayout applies a
 * stored choice before first paint; this file applies a choice made on the
 * page. No skin is named here: everything is read from those links.
 */
const root = document.documentElement;

/** What the active skin asks of the script. Refreshed by readSkin(). */
export const skinState = {
	/** Degrees of lean toward the mouse: the skin's `--tilt` (vamp 14). */
	tilt: 14,
	/** The skin's meta `pointer`: set --px/--py on the hovered card. */
	pointer: false,
	/** The skin's meta `drag`: cards can be moved about the table. */
	drag: true,
};

const entry = (name: string): HTMLLinkElement | null =>
	document.querySelector<HTMLLinkElement>(`link[rel=x-skin][data-skin="${CSS.escape(name)}"]`);

/** Reads the active skin's meta and its tilt token. */
export function readSkin(): void {
	const name = root.dataset['skin'] ?? 'vamp';
	const e = name === 'vamp' ? null : entry(name);
	skinState.pointer = Boolean(e?.dataset['pointer']);
	skinState.drag = name === 'vamp' || Boolean(e?.dataset['drag']);
	const t = parseFloat(getComputedStyle(root).getPropertyValue('--tilt'));
	skinState.tilt = Number.isFinite(t) ? t : 14;
}

const SHEET_TIMEOUT = 3000;
const loading = new Map<string, Promise<boolean>>();

/** Fetches a skin's sheet once and leaves it in the document. False when it fails. */
function load(e: HTMLLinkElement): Promise<boolean> {
	const href = e.href;
	const known = loading.get(href);
	if (known) return known;
	const present = [...document.querySelectorAll<HTMLLinkElement>('link[data-skin-sheet]')].find(
		(l) => l.href === href,
	);
	if (present?.sheet) {
		present.disabled = false;
		return Promise.resolve(true);
	}
	present?.remove();
	const p = new Promise<boolean>((resolve) => {
		const sheet = document.createElement('link');
		const done = (ok: boolean): void => {
			clearTimeout(timer);
			if (!ok) {
				sheet.remove();
				loading.delete(href);
			}
			resolve(ok);
		};
		const timer = setTimeout(() => done(false), SHEET_TIMEOUT);
		sheet.rel = 'stylesheet';
		sheet.setAttribute('data-skin-sheet', '');
		sheet.onload = () => done(true);
		sheet.onerror = () => done(false);
		sheet.href = href;
		document.head.appendChild(sheet);
	});
	loading.set(href, p);
	return p;
}

/**
 * Only the active skin's sheet is on. Its rules are all scoped to its own
 * data-skin, so an earlier sheet could not paint anything anyway; switching it
 * off also drops its @font-face and keyframes, so a switch and back leaves the
 * page exactly as a fresh visit to it.
 */
function only(href: string | null): void {
	for (const l of document.querySelectorAll<HTMLLinkElement>('link[data-skin-sheet]'))
		l.disabled = l.href !== href;
}

/** The pointer hook is per card and per skin: nothing outlives a switch. */
export function clearPointer(slot?: HTMLElement): void {
	const slots = slot ? [slot] : document.querySelectorAll<HTMLElement>('.slot');
	for (const s of slots) {
		s.style.removeProperty('--px');
		s.style.removeProperty('--py');
	}
}

/**
 * The switcher: a small button that opens a radio group, one chip per skin.
 * Open, all chips are tab stops (the arrow keys already move focus between
 * controls, as the remote); Enter and Space choose. Choosing stores the choice, loads the sheet, sets
 * data-skin, waits for the skin's fonts, then fits the backs again, because
 * a skin changes the size of every back's text.
 */
export function initSkins(fitAll: () => void, toFronts: () => void): void {
	readSkin();
	const group = document.querySelector<HTMLElement>('.skins');
	const look = group?.closest<HTMLElement>('.look');
	const button = look?.querySelector<HTMLButtonElement>('.look-toggle');
	const label = look?.querySelector<HTMLElement>('.look-now');
	const chips = group ? [...group.querySelectorAll<HTMLButtonElement>('[data-skin-choice]')] : [];
	const show = (): void => {
		const now = root.dataset['skin'] ?? 'vamp';
		for (const c of chips) {
			const on = c.dataset['skinChoice'] === now;
			c.setAttribute('aria-checked', String(on));
			if (on && label) label.textContent = c.textContent;
		}
	};
	show();
	// Collapsed on every load; a choice, Escape and a press or Tab outside close it.
	const close = (): void => {
		if (!group || !button || group.hidden) return;
		// Focus held inside would drop to <body> once the group is hidden.
		if (group.contains(document.activeElement)) button.focus({ preventScroll: true });
		group.hidden = true;
		button.setAttribute('aria-expanded', 'false');
	};
	button?.addEventListener('click', () => {
		if (!group) return;
		if (!group.hidden) return close();
		group.hidden = false;
		button.setAttribute('aria-expanded', 'true');
	});
	document.addEventListener('pointerdown', (ev) => {
		if (!look?.contains(ev.target as Node)) close();
	});
	document.addEventListener('keydown', (ev) => {
		if (ev.key === 'Escape') close();
	});
	look?.addEventListener('focusout', (ev) => {
		const to = ev.relatedTarget as Node | null;
		if (to && !look.contains(to)) close();
	});
	let turn = 0;
	group?.addEventListener('click', (ev) => {
		const chip = (ev.target as Element).closest<HTMLButtonElement>('[data-skin-choice]');
		const name = chip?.dataset['skinChoice'];
		if (!name) return;
		close();
		if (name === root.dataset['skin']) return;
		const mine = ++turn;
		void (async () => {
			const e = name === 'vamp' ? null : entry(name);
			if (name !== 'vamp' && !e) return;
			if (e && !(await load(e))) return; // the sheet failed: stay on the current skin
			if (mine !== turn) return; // a later choice took over while this one loaded
			root.setAttribute('data-skin', name);
			// A new look starts from the fronts. Focus held on a face that is about to
			// be turned away goes to the button first: an inert element drops it to <body>.
			if (document.activeElement?.closest('.slot')) button?.focus({ preventScroll: true });
			toFronts();
			only(e ? e.href : null);
			clearPointer();
			readSkin();
			show();
			try {
				if (name === 'vamp') localStorage.removeItem('skin');
				else localStorage.setItem('skin', name);
			} catch {
				// Storage blocked: the choice lasts this visit.
			}
			void root.offsetHeight; // style and layout now, so the skin's fonts start loading
			await document.fonts.ready;
			if (mine === turn) fitAll();
		})();
	});
}
