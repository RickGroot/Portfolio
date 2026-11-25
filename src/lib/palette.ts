/**
 * The palette of the default skin (vamp): the one source of its colours.
 *
 * Paper is the table, card is the stock a card is printed on, ink is the one
 * line colour, and each card is flooded with one of five pigments. A pigment's
 * text colour is SOLVED at build time -- ink, or card paper where ink falls
 * short -- and the build throws if neither reaches WCAG AA. Saturated colours
 * make that non-negotiable: ink on this blue measures 2.99:1.
 *
 * The colours live in `src/skins/vamp/palette.json`, as every skin's do, and
 * the discovery, the solving and the CSS they become are in `scripts/skins.mjs`
 * (plain .mjs so the build scripts and the specs share them). This file is the
 * typed face of the default skin. Nothing inlines a hex value any more: the
 * base block in <head> carries the palette and a `[data-pigment]` rule per
 * pigment, a card only says which pigment it is.
 *
 * The one file that cannot read a custom property, the web manifest, carries
 * copies pinned to vamp, and tests/a11y/palette.spec.ts pins them here.
 */
import vamp from '../skins/vamp/palette.json';
import {
	AA,
	PIGMENTS as PIGMENT_LIST,
	contrast,
	luminance,
	solvePigment,
	type Solved,
} from '../../scripts/skins.mjs';

export { AA, contrast, luminance };

export const PALETTE = vamp as {
	readonly paper: string;
	readonly card: string;
	readonly ink: string;
	readonly yellow: string;
	readonly orange: string;
	readonly red: string;
	readonly blue: string;
	readonly green: string;
};

export const PIGMENTS = PIGMENT_LIST;
export type Pigment = (typeof PIGMENTS)[number];
export type SolvedPigment = Solved;

/** Ink or card paper on one of vamp's pigments; throws below AA. */
export function solve(name: Pigment): SolvedPigment {
	return solvePigment({ name: 'vamp', palette: PALETTE }, name);
}
