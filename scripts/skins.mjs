/*
 * Skins: discovery, validation and CSS generation, in one Node-only module.
 *
 * A skin is a folder, `src/skins/<name>/`. Everything the site knows about
 * skins is derived from the folders here: the registry, the head entries, the
 * switcher, the order, each skin's custom-property block, the text colour
 * solved for every pigment, and the budgets. Nothing is listed anywhere else.
 *
 * Plain .mjs on purpose: Astro frontmatter, the build scripts and the
 * Playwright specs all import it, and none of them needs a TS loader for it.
 * Types: scripts/skins.d.mts. The contract: docs/card-system.md, "Adding a skin".
 *
 * The fixture skin (tests/fixtures/skins/) is discovered only when asked for
 * (`fixture: true`, or SKIN_FIXTURE=1 in the environment). `pnpm build` never
 * asks, so it can never reach `dist`; `pnpm build:test` does, into `dist-test`.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The repo root. Astro bundles this module into dist/.prerender when it builds the
// skin endpoint, where import.meta.url no longer points into scripts/: fall back to
// the working directory, which is the repo root for every command in package.json.
const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = existsSync(join(here, 'src', 'skins')) ? here : process.cwd();
export const SKINS_DIR = join(ROOT, 'src', 'skins');
export const FIXTURE_DIR = join(ROOT, 'tests', 'fixtures', 'skins');
export const FONTS_DIR = join(ROOT, 'public', 'fonts');

export const DEFAULT_SKIN = 'vamp';
export const PIGMENTS = ['yellow', 'orange', 'red', 'blue', 'green'];
/** Colours every palette must define. Any further lowercase name becomes a custom property too. */
export const REQUIRED_COLOURS = ['paper', 'card', 'ink', ...PIGMENTS];
export const FORMATS = [
	'sleeve',
	'tape',
	'listing',
	'cast',
	'polaroid',
	'ticket',
	'player',
	'slide',
	'liner',
	'article',
];
/** `ticket-static` is the 404's ticket, which has no stub to tear. */
const RATIO_KEYS = [...FORMATS, 'ticket-static'];
export const FLIPS = ['rotate', 'swap', 'left-hinge'];
/** WCAG AA for body text. */
export const AA = 4.5;
/** A label must fit seven chips on a 320px screen. */
export const MAX_LABEL = 12;
const NAME = /^[a-z][a-z0-9-]{1,23}$/;
const HEX = /^#[0-9a-f]{6}$/;
const META_KEYS = ['label', 'order', 'fonts', 'flip', 'pointer', 'drag', 'ar', 'w'];

// ---- contrast ---------------------------------------------------------------

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

export function luminance(hex) {
	const h = hex.replace('#', '');
	if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`expected a 6-digit hex colour, got "${hex}"`);
	const [r, g, b] = [0, 2, 4].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16) / 255));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
	const la = luminance(a);
	const lb = luminance(b);
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Ink or card stock on a pigment, whichever reads better; throws below AA, naming skin and pair. */
export function solvePigment(skin, pigment) {
	const field = skin.palette[pigment];
	const { ink, card } = skin.palette;
	const onInk = contrast(ink, field);
	const onCard = contrast(card, field);
	const [on, ratio] = onInk >= onCard ? [ink, onInk] : [card, onCard];
	if (ratio < AA) {
		throw new Error(
			`skin "${skin.name}": no text colour reaches ${AA}:1 on ${pigment} ${field} ` +
				`(ink ${ink} ${onInk.toFixed(2)}, card ${card} ${onCard.toFixed(2)}). ` +
				`Change the pigment in src/skins/${skin.name}/palette.json.`,
		);
	}
	return { field, on, ratio };
}

/** Every pigment of a skin, solved. Throws on the first that fails. */
export function solveAll(skin) {
	return Object.fromEntries(PIGMENTS.map((p) => [p, solvePigment(skin, p)]));
}

/** Optional palette colours that set a UI token, and the pair each is checked against. */
export const FOCUS_RATIO = 3;
const ground = (skin) => skin.palette.ground ?? skin.palette.paper;

/**
 * The colours a skin may set for the page's own controls, each held to WCAG:
 * body text 4.5:1, the focus ring 3:1 (non-text contrast) on every surface it
 * can sit on. Names the skin and the pair, like the pigments.
 */
export function checkTokens(skin) {
	const p = skin.palette;
	const pairs = [
		['bar-ink', p['bar-ink'] ?? p.ink, 'the ground', ground(skin), AA],
		['chip-ink', p['chip-ink'] ?? p.ink, 'chip-bg', p['chip-bg'] ?? p.card, AA],
		['chip-on-ink', p['chip-on-ink'] ?? p.paper, 'chip-on-bg', p['chip-on-bg'] ?? p.ink, AA],
		['focus', p.focus ?? p.blue, 'the ground', ground(skin), FOCUS_RATIO],
		['focus', p.focus ?? p.blue, 'card', p.card, FOCUS_RATIO],
	];
	for (const [a, ca, b, cb, need] of pairs) {
		const r = contrast(ca, cb);
		if (r < need)
			throw new Error(
				`skin "${skin.name}": ${a} ${ca} on ${b} ${cb} is ${r.toFixed(2)}:1, needs ${need}:1. ` +
					`Change it in src/skins/${skin.name}/palette.json.`,
			);
	}
}

// ---- discovery ----------------------------------------------------------------

function fail(dir, msg) {
	throw new Error(`skins: ${dir}: ${msg}`);
}

function readJson(dir, file) {
	const path = join(dir, file);
	if (!existsSync(path)) fail(dir, `${file} is missing`);
	try {
		return JSON.parse(readFileSync(path, 'utf8'));
	} catch (e) {
		return fail(dir, `${file} is not valid JSON (${e.message})`);
	}
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function readSkin(dir, name, fixture) {
	const where = dir.replace(`${ROOT}/`, '');
	const isDefault = name === DEFAULT_SKIN;
	if (!NAME.test(name)) fail(where, `the folder name must match ${NAME} (lowercase, a-z 0-9 -)`);

	const files = readdirSync(dir);
	const sheets = files.filter((f) => f.endsWith('.css')).sort();
	for (const f of files) {
		const ok = f === 'palette.json' || f === 'meta.json' || f === 'README.md' || f.endsWith('.css');
		if (!ok)
			fail(
				where,
				`unexpected file "${f}": a skin folder holds palette.json, meta.json, README.md and .css only`,
			);
		if (statSync(join(dir, f)).isDirectory()) fail(where, `unexpected folder "${f}"`);
	}
	if (!files.includes('README.md')) fail(where, 'README.md is missing');
	if (isDefault && sheets.length)
		fail(where, 'the default skin lives in the base cascade (src/styles): it has no .css here');
	if (!isDefault && sheets.length === 0) fail(where, 'it has no .css stylesheet');

	// palette
	const palette = readJson(dir, 'palette.json');
	if (!isObject(palette)) fail(where, 'palette.json must be an object of name: "#rrggbb"');
	for (const [k, v] of Object.entries(palette)) {
		if (!/^[a-z][a-z0-9-]*$/.test(k))
			fail(where, `palette.json: "${k}" is not a lowercase colour name`);
		if (typeof v !== 'string' || !HEX.test(v))
			fail(
				where,
				`palette.json: ${k} must be a lowercase #rrggbb colour, got ${JSON.stringify(v)}`,
			);
	}
	for (const k of REQUIRED_COLOURS)
		if (!(k in palette)) fail(where, `palette.json: "${k}" is missing`);

	// meta
	const meta = readJson(dir, 'meta.json');
	if (!isObject(meta)) fail(where, 'meta.json must be an object');
	for (const k of Object.keys(meta))
		if (!META_KEYS.includes(k))
			fail(where, `meta.json: unknown key "${k}" (known: ${META_KEYS.join(', ')})`);
	if (typeof meta.label !== 'string' || !meta.label || meta.label.length > MAX_LABEL) {
		fail(where, `meta.json: label must be 1 to ${MAX_LABEL} characters`);
	}
	if (!Number.isInteger(meta.order) || meta.order < 0)
		fail(where, 'meta.json: order must be a whole number of 0 or more');
	if (isDefault !== (meta.order === 0))
		fail(where, 'meta.json: order 0 is the default skin and only the default skin');
	const fonts = meta.fonts ?? [];
	if (
		!Array.isArray(fonts) ||
		fonts.some((f) => typeof f !== 'string' || !/^[a-z0-9][a-z0-9.-]*\.woff2$/.test(f))
	) {
		fail(where, 'meta.json: fonts must be a list of .woff2 file names in public/fonts');
	}
	for (const f of fonts)
		if (!fixture && !existsSync(join(FONTS_DIR, f)))
			fail(
				where,
				`meta.json: public/fonts/${f} does not exist (a skin brings its font under a new name)`,
			);
	const flip = meta.flip ?? 'rotate';
	if (!FLIPS.includes(flip)) fail(where, `meta.json: flip must be one of ${FLIPS.join(', ')}`);
	for (const k of ['pointer', 'drag']) {
		if (k in meta && typeof meta[k] !== 'boolean')
			fail(where, `meta.json: ${k} must be true or false`);
	}
	const ar = meta.ar ?? {};
	const w = meta.w ?? {};
	if (!isObject(ar) || !isObject(w)) fail(where, 'meta.json: ar and w must be objects');
	for (const k of Object.keys(ar))
		if (!RATIO_KEYS.includes(k))
			fail(where, `meta.json: ar."${k}" is not a format (${RATIO_KEYS.join(', ')})`);
	for (const k of Object.keys(w))
		if (k !== '*' && !FORMATS.includes(k))
			fail(where, `meta.json: w."${k}" is not a format or "*"`);
	for (const v of [...Object.values(ar), ...Object.values(w)]) {
		if (typeof v !== 'string' || !/^[0-9a-z%./ ()+*-]+$/i.test(v))
			fail(where, `meta.json: ${JSON.stringify(v)} is not a plain CSS length or ratio`);
	}
	if (isDefault)
		for (const k of RATIO_KEYS)
			if (!(k in ar))
				fail(
					where,
					`meta.json: the default skin must give every format an aspect ratio ("${k}" is missing)`,
				);

	return {
		name,
		dir,
		fixture,
		isDefault,
		palette,
		label: meta.label,
		order: meta.order,
		fonts,
		flip,
		pointer: meta.pointer ?? false,
		drag: meta.drag ?? true,
		ar,
		w,
		sheets: sheets.map((file) => ({ file, css: readFileSync(join(dir, file), 'utf8') })),
	};
}

/**
 * Every skin, default first, then by `order`. Validates all of them: a
 * malformed folder, a pigment under AA or a sheet that is not scoped to its
 * own skin stops the build with a message that names the folder.
 */
export function loadSkins({ fixture = process.env.SKIN_FIXTURE === '1' } = {}) {
	const roots = [[SKINS_DIR, false]];
	if (fixture && existsSync(FIXTURE_DIR)) roots.push([FIXTURE_DIR, true]);
	const skins = [];
	for (const [root, isFixture] of roots) {
		if (!existsSync(root)) fail(root, 'folder is missing');
		for (const entry of readdirSync(root).sort()) {
			if (entry.startsWith('.')) continue;
			const dir = join(root, entry);
			if (!statSync(dir).isDirectory()) fail(dir, 'a file where a skin folder belongs');
			skins.push(readSkin(dir, entry, isFixture));
		}
	}
	const byName = new Map();
	for (const s of skins) {
		if (byName.has(s.name)) fail(s.dir, `a second skin named "${s.name}"`);
		byName.set(s.name, s);
	}
	const base = byName.get(DEFAULT_SKIN);
	if (!base) fail(SKINS_DIR, `the default skin "${DEFAULT_SKIN}" is missing`);
	const orders = new Map();
	for (const s of skins) {
		if (orders.has(s.order))
			fail(s.dir, `order ${s.order} is also used by "${orders.get(s.order)}"`);
		orders.set(s.order, s.name);
	}
	const fontOwner = new Map();
	for (const s of skins) {
		for (const f of s.fonts) {
			if (fontOwner.has(f))
				fail(
					s.dir,
					`font ${f} is also listed by "${fontOwner.get(f)}": every skin brings its own file`,
				);
			fontOwner.set(f, s.name);
		}
	}
	skins.sort((a, b) => a.order - b.order);
	for (const s of skins) {
		solveAll(s);
		checkTokens(s);
		if (!s.isDefault) checkSheets(s, fontOwner);
	}
	return skins;
}

export const nonDefault = (skins) => skins.filter((s) => !s.isDefault);

// ---- stylesheet validation ----------------------------------------------------

/** Removes comments, keeping strings intact. */
function stripComments(css) {
	let out = '';
	let q = '';
	for (let i = 0; i < css.length; i++) {
		const c = css[i];
		if (q) {
			out += c;
			if (c === '\\') out += css[++i] ?? '';
			else if (c === q) q = '';
		} else if (c === '"' || c === "'") {
			q = c;
			out += c;
		} else if (c === '/' && css[i + 1] === '*') {
			const end = css.indexOf('*/', i + 2);
			i = end < 0 ? css.length : end + 1;
		} else out += c;
	}
	return out;
}

/** Top-level blocks of a stylesheet as { prelude, body } (body null for `@import x;`). */
function blocks(css) {
	const out = [];
	let depth = 0;
	let start = 0;
	let bodyStart = -1;
	let q = '';
	let paren = 0;
	for (let i = 0; i < css.length; i++) {
		const c = css[i];
		if (q) {
			if (c === '\\') i++;
			else if (c === q) q = '';
			continue;
		}
		if (c === '"' || c === "'") q = c;
		else if (c === '(') paren++;
		else if (c === ')') paren--;
		else if (c === '{') {
			if (depth++ === 0) bodyStart = i;
		} else if (c === '}') {
			if (--depth === 0) {
				out.push({
					prelude: css.slice(start, bodyStart).trim(),
					body: css.slice(bodyStart + 1, i),
				});
				start = i + 1;
			}
		} else if (c === ';' && depth === 0 && paren === 0) {
			out.push({ prelude: css.slice(start, i).trim(), body: null });
			start = i + 1;
		}
	}
	if (depth !== 0) throw new Error('unbalanced braces');
	if (css.slice(start).trim())
		throw new Error(`trailing text "${css.slice(start).trim().slice(0, 30)}"`);
	return out;
}

const splitSelectors = (s) => {
	const out = [];
	let depth = 0;
	let cur = '';
	for (const c of s) {
		if (c === '(' || c === '[') depth++;
		if (c === ')' || c === ']') depth--;
		if (c === ',' && depth === 0) {
			out.push(cur.trim());
			cur = '';
		} else cur += c;
	}
	out.push(cur.trim());
	return out;
};

/**
 * Every rule of a skin's sheet must be scoped `html[data-skin=NAME]`, so a
 * sheet can never leak into another skin or into the default look. At-rules
 * that hold rules (@media, @supports, @container, @layer) are checked inside;
 * @font-face and @property are global by nature; @keyframes must be named
 * with the skin's prefix.
 */
function checkSheets(skin, fontOwner) {
	const scope = new RegExp(`^html\\[data-skin=(["']?)${skin.name}\\1\\]([\\s.:#\\[>+~ ]|$)`);
	const where = (file) => `${skin.dir.replace(`${ROOT}/`, '')}/${file}`;
	const defaults = new Set(
		existsSync(FONTS_DIR) ? readdirSync(FONTS_DIR).filter((f) => f.endsWith('.woff2')) : [],
	);
	for (const f of fontOwner.keys()) defaults.delete(f);
	const referenced = new Set();
	for (const { file, css: raw } of skin.sheets) {
		const css = stripComments(raw);
		if (/@import\b/.test(css))
			fail(where(file), '@import is not allowed: a skin sheet is one request');
		if (/url\(\s*['"]?(?:https?:)?\/\//i.test(css))
			fail(where(file), 'a third-party or protocol-relative url() is not allowed');
		if (/requestAnimationFrame|<script/.test(css))
			fail(where(file), 'a skin sheet holds no script');
		const gated =
			/--(focus|chip-bg|chip-ink|chip-on-bg|chip-on-ink|bar-ink|paper|card|ink|ground)\s*:/.exec(
				css,
			)?.[1];
		if (gated)
			fail(
				where(file),
				`it sets --${gated}: colours the build checks live in palette.json ("${gated}"), not in CSS`,
			);
		const walk = (text) => {
			let list;
			try {
				list = blocks(text);
			} catch (e) {
				return fail(where(file), `cannot parse (${e.message})`);
			}
			for (const { prelude, body } of list) {
				if (prelude.startsWith('@')) {
					const at = /^@([a-z-]+)/i.exec(prelude)?.[1]?.toLowerCase() ?? '';
					// @font-face and @property are global by nature, so each must carry the
					// skin's prefix: one skin's family or registered property can then never
					// replace another's (sheets stay in the document once loaded).
					if (at === 'font-face') {
						const fam = /font-family\s*:\s*["']?([^;"'}]+)/i.exec(body ?? '')?.[1]?.trim() ?? '';
						if (!fam.toLowerCase().startsWith(`${skin.name}-`))
							fail(
								where(file),
								`@font-face family "${fam}" must be named "${skin.name}-..." so skins cannot collide`,
							);
						continue;
					}
					if (at === 'property') {
						const pn = prelude.replace(/^@property\s+/i, '').trim();
						if (!pn.startsWith(`--${skin.name}-`))
							fail(
								where(file),
								`@property ${pn} must be named "--${skin.name}-..." so skins cannot collide`,
							);
						continue;
					}
					if (at === 'keyframes') {
						const kn = prelude.replace(/^@keyframes\s+/i, '').trim();
						if (!kn.startsWith(`${skin.name}-`))
							fail(
								where(file),
								`@keyframes ${kn} must be named "${skin.name}-..." so skins cannot collide`,
							);
						continue;
					}
					if (['media', 'supports', 'container', 'layer'].includes(at) && body !== null) {
						walk(body);
						continue;
					}
					fail(where(file), `@${at} is not allowed in a skin sheet`);
				}
				for (const sel of splitSelectors(prelude)) {
					if (!scope.test(sel))
						fail(
							where(file),
							`selector "${sel.slice(0, 60)}" is not scoped: start it with html[data-skin=${skin.name}]`,
						);
				}
			}
		};
		walk(css);
		for (const m of css.matchAll(/url\(\s*['"]?([^'")\s]+)/g)) {
			const url = m[1] ?? '';
			if (url.startsWith('data:')) continue;
			if (!url.startsWith('/fonts/'))
				fail(where(file), `url(${url}): a skin may reference only /fonts/... (or data:) files`);
			referenced.add(url.slice('/fonts/'.length));
		}
	}
	for (const f of referenced) {
		if (!skin.fonts.includes(f) && !defaults.has(f))
			fail(skin.dir, `its CSS uses /fonts/${f}, which meta.json does not list under "fonts"`);
	}
	for (const f of skin.fonts) {
		if (!referenced.has(f)) fail(skin.dir, `meta.json lists font ${f} but no @font-face uses it`);
	}
}

// ---- css generation -------------------------------------------------------------

/** Whitespace-light, comment-free CSS. Strings are left alone. */
export function minify(css) {
	const text = stripComments(css);
	let out = '';
	let q = '';
	let space = false;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (q) {
			out += c;
			if (c === '\\') out += text[++i] ?? '';
			else if (c === q) q = '';
			continue;
		}
		if (/\s/.test(c)) {
			space = true;
			continue;
		}
		const tight =
			'{};,>'.includes(c) ||
			'{;,'.includes(out[out.length - 1] ?? '') ||
			out.endsWith('}') ||
			out.endsWith('>');
		if (space && out && !tight) out += ' ';
		space = false;
		if (c === '"' || c === "'") q = c;
		out += c;
	}
	return out.replace(/;}/g, '}');
}

function colourBlock(skin, scope) {
	const vars = Object.entries(skin.palette).map(([k, v]) => `--${k}:${v}`);
	return `${scope}{${vars.join(';')}}`;
}

function pigmentRules(skin, scope) {
	const solved = solveAll(skin);
	return PIGMENTS.map(
		(p) => `${scope} [data-pigment=${p}]{--field:${solved[p].field};--on-field:${solved[p].on}}`,
	).join('');
}

function formatRules(skin, scope) {
	const slot = (key) =>
		key === 'ticket-static'
			? `${scope} .slot[data-format=ticket]:not(.tearable)`
			: `${scope} .slot[data-format=${key}]`;
	let css = '';
	// The default's phone ratios are its own (table.css); any other skin's ratio holds on
	// a phone too, through --ar-narrow, which the narrow rules read before their fallback.
	for (const k of RATIO_KEYS)
		if (skin.ar[k])
			css += `${slot(k)}{--ar:${skin.ar[k]}${skin.isDefault ? '' : `;--ar-narrow:${skin.ar[k]}`}}`;
	let wide = '';
	if (skin.w['*']) wide += `${scope} .slot{--w:${skin.w['*']}}`;
	for (const k of FORMATS) if (skin.w[k]) wide += `${slot(k)}{--w:${skin.w[k]}}`;
	// Below 821px the table is one column and the base owns --w.
	if (wide) css += `@media (min-width:821px){${wide}}`;
	return css;
}

function flipRules(skin, scope) {
	// A skin that does not drag has nothing to grab: the card is a button, so it points.
	const grab = skin.drag ? '' : `${scope} .turn{cursor:pointer}`;
	return grab + flipOnly(skin, scope);
}

function flipOnly(skin, scope) {
	if (skin.flip === 'left-hinge') {
		// The page turns about its left edge, which would leave the back one width to the
		// left of the slot (outside the table, over its neighbour). The slide puts it
		// back; --flip-from has the same functions so the two interpolate pairwise.
		return `${scope}{--flip-origin:0 50%;--flip-from:translateX(0) rotateY(0deg);--flip-to:translateX(100%) rotateY(-180deg)}`;
	}
	if (skin.flip === 'swap') {
		// No turn: the faces trade places at once. The flip transition is 0s.
		return (
			`${scope}{--flip-time:0s;--flip-to:none}` +
			`${scope} .card.back{transform:none}` +
			`${scope} .slot:not(.is-flipped) .card.back,${scope} .slot.is-flipped .card.front{visibility:hidden}`
		);
	}
	return '';
}

/** The default skin, inline in <head>: palette, solved pigments, aspect ratios. Part of the base cascade. */
export function baseCss(skins = loadSkins()) {
	const base = skins.find((s) => s.isDefault);
	if (!base) throw new Error('skins: no default skin');
	return minify(
		colourBlock(base, ':root') + pigmentRules(base, 'html') + formatRules(base, 'html'),
	);
}

/** One skin's whole on-demand sheet: its palette block, solved pigments, overrides, then its own .css. */
export function skinCss(skin) {
	const scope = `html[data-skin=${skin.name}]`;
	return (
		minify(
			colourBlock(skin, scope) +
				pigmentRules(skin, scope) +
				formatRules(skin, scope) +
				flipRules(skin, scope),
		) + skin.sheets.map((s) => minify(s.css)).join('')
	);
}

export const skinHash = (css) => createHash('sha256').update(css).digest('hex').slice(0, 8);

/** `/skins/<name>.<hash>.css`: the hash is the cache story (firebase.json serves /skins/** immutable). */
export function skinHref(skin) {
	return `/skins/${skin.name}.${skinHash(skinCss(skin))}.css`;
}

/** What the head carries per non-default skin: nothing is fetched until it is chosen. */
export function skinEntry(skin) {
	return {
		name: skin.name,
		label: skin.label,
		href: skinHref(skin),
		// What the bootstrap paints under the held page: palette.ground when the skin
		// sets one (the colour behind the table, if not the paper), else the paper.
		ground: skin.palette.ground ?? skin.palette.paper,
		pointer: skin.pointer,
		drag: skin.drag,
		flip: skin.flip,
	};
}
