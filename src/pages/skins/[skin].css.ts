import type { APIRoute, GetStaticPaths } from 'astro';
import { loadSkins, nonDefault, skinCss, skinHash } from '../../../scripts/skins.mjs';

/**
 * One on-demand stylesheet per skin: /skins/<name>.<hash>.css.
 *
 * The default skin has none (it is the base cascade). The hash is of the
 * content, the same function the head's <link rel="x-skin"> uses, so a changed
 * skin is a new URL and `/skins/**` can be cached `immutable` (firebase.json).
 * Nothing here knows a skin by name: a new folder in src/skins is a new file.
 */
export const getStaticPaths = (() =>
	nonDefault(loadSkins()).map((skin) => {
		const css = skinCss(skin);
		return { params: { skin: `${skin.name}.${skinHash(css)}` }, props: { css } };
	})) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
	new Response(props['css'] as string, { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
