export const ROOT: string;
export const SKINS_DIR: string;
export const FIXTURE_DIR: string;
export const FONTS_DIR: string;
export const DEFAULT_SKIN: string;
export const PIGMENTS: readonly ['yellow', 'orange', 'red', 'blue', 'green'];
export const REQUIRED_COLOURS: readonly string[];
export const FORMATS: readonly string[];
export const FLIPS: readonly string[];
export const AA: number;
export const MAX_LABEL: number;
export const FOCUS_RATIO: number;

export interface Skin {
	name: string;
	dir: string;
	fixture: boolean;
	isDefault: boolean;
	palette: Record<string, string>;
	label: string;
	order: number;
	fonts: string[];
	flip: 'rotate' | 'swap' | 'left-hinge';
	pointer: boolean;
	drag: boolean;
	ar: Record<string, string>;
	w: Record<string, string>;
	sheets: { file: string; css: string }[];
}
export interface SkinEntry {
	name: string;
	label: string;
	href: string;
	ground: string;
	pointer: boolean;
	drag: boolean;
	flip: string;
}
export interface Solved {
	field: string;
	on: string;
	ratio: number;
}

export function luminance(hex: string): number;
export function contrast(a: string, b: string): number;
export function solvePigment(skin: Pick<Skin, 'name' | 'palette'>, pigment: string): Solved;
export function solveAll(skin: Pick<Skin, 'name' | 'palette'>): Record<string, Solved>;
export function checkTokens(skin: Pick<Skin, 'name' | 'palette'>): void;
export function loadSkins(options?: { fixture?: boolean }): Skin[];
export function nonDefault(skins: Skin[]): Skin[];
export function minify(css: string): string;
export function baseCss(skins?: Skin[]): string;
export function skinCss(skin: Skin): string;
export function skinHash(css: string): string;
export function skinHref(skin: Skin): string;
export function skinEntry(skin: Skin): SkinEntry;
