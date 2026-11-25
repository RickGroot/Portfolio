import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { getPublishedWork, formatPeriod, type WorkEntry } from './work';
import type { Pigment } from './palette';
import { site } from './site';
import gallery from '../assets/gallery.jpg';
import { socialLinks } from './social';

/**
 * The deck: every card on the page, in order.
 *
 * The order is the DOM order, so it is the reading order and the tab order.
 * Catalogue numbers (RG 001...) come from the index, never from a file: move a
 * card and the numbers follow.
 */

/** A back is the reverse of its object, so each kind has its own shape (see Card.astro). */
export type Link = { label: string; href: string };
export type Pair = { label: string; value: string };

/** What a skin may print about a card's place in the deck. */
export interface Family {
	/** "A2": the family's letter and the card's place in it. */
	code: string;
	name: string;
	/** The family's place among the families, from 0, by letter: with A, C, M and W, "M2" is 2. */
	index: number;
	/** The other cards of the family, in order: their code ("A1") and title. */
	siblings: { code: string; title: string }[];
}

/** The facts a card has published, for a skin's plate. Only what the content says: never invented. */
export interface Fields {
	period?: string | undefined;
	role?: string | undefined;
	platform?: string | undefined;
	/** Who it was for ("Hypersolid"). */
	client?: string | undefined;
	/** Who made it, on a photograph. */
	credit?: string | undefined;
	/** One sentence of what it is: a work's summary, a clipping's standfirst, a photograph's caption. */
	summary?: string | undefined;
	/** What it was made with: a work's stack values, else its tags. */
	stack?: string[] | undefined;
	/** The first year of `period`, and the last when it is a range ("2022", "2025"). */
	from?: string | undefined;
	to?: string | undefined;
}

/** Splits "2022–2025" (en dash) into its years; a single year has no end. */
const years = (period: string): Pick<Fields, 'from' | 'to'> => {
	const [from, to] = period.split('–');
	return { from, to };
};

/** What a card is, one level above its format: a skin can style a group. */
export type Kind = 'work' | 'person' | 'photo' | 'practice' | 'article' | 'contact';

interface Base {
	id: string;
	/** Set by getDeck from the family list. */
	family: Family;
	fields: Fields;
	/** "RG 001". */
	number: string;
	/** The accessible name of the card: what is on it. */
	label: string;
	pigment: Pigment;
}

export type WorkCard = Base & {
	kind: 'tape' | 'listing' | 'sleeve' | 'cast';
	title: string;
	role: string;
	period: string;
	/** Still in service: its listing says "On air" rather than "Rerun". */
	ongoing: boolean;
	tags: string[];
	/** The back: a J-card, a listing's entry, a record's back cover or a TV running the receiver, by kind. */
	back: {
		/** "Hypersolid · 2022". */
		credit: string;
		/** What it is, first person: a listing's line, the cast screen's text, the sleeve's paragraph. */
		blurb?: string | undefined;
		/** The highlights: Side A, the episodes, the queue or the features. */
		built: string[];
		/** Side B or the credits: the stack. Empty when the entry names none. */
		stack: Pair[];
		/** The sleeve's honest note. */
		note?: string | undefined;
		links: Link[];
	};
	/** Absent when the card draws its art in CSS (Chromecast): then there is no alt either. */
	cover?: ImageMetadata | undefined;
	coverAlt?: string | undefined;
};
export type PlayerCard = Base & {
	kind: 'player';
	name: string;
	facts: { label: string; value: string }[];
	photo: ImageMetadata;
	photoAlt: string;
	tagline: string;
	/** The trading card's back. */
	back: { bio: string; stats: Pair[]; record: { title: string; years: string }[] };
};
export type SlideCard = Base & {
	/** A 35mm slide in its mount, or a polaroid. */
	kind: 'slide' | 'polaroid';
	title: string;
	caption: string;
	image: ImageMetadata;
	alt: string;
	/** The mount's label: only what is known. `note` is the caption, used when nothing else is known. */
	back: {
		place?: string | undefined;
		date?: string | undefined;
		credit?: string | undefined;
		/** A slide: the caption, used when nothing else is known. A polaroid: its handwritten line. */
		note?: string | undefined;
	};
};
export type LinerCard = Base & {
	kind: 'liner';
	title: string;
	items: { number: string; title: string; body: string }[];
};
export type TicketCard = Base & {
	kind: 'ticket';
	title: string;
	links: Link[];
};
export type ArticleCard = Base & {
	/** A clipping: an article I wrote, linked, never embedded. */
	kind: 'article';
	title: string;
	topic: string;
	standfirst: string;
	/** "Oct 2026", on the front. */
	month: string;
	/** "23 Oct 2026", on the back. */
	date: string;
	minutes: number;
	points: string[];
	url: string;
};
export type Card = WorkCard | PlayerCard | SlideCard | LinerCard | ArticleCard | TicketCard;

/** Omit that distributes over the union, so each card keeps its own fields. */
type Unnumbered<T> = T extends unknown ? Omit<T, 'number' | 'family'> : never;
/** The same, still carrying its family. */
type Numberless<T> = T extends unknown ? Omit<T, 'number'> : never;

/**
 * A family is this many cards. Easy to relax: change it here and the check
 * below follows. The split itself is provisional (src/content/families.yaml).
 */
export const FAMILY_SIZE = 4;

const KIND: Record<Card['kind'], Kind> = {
	tape: 'work',
	listing: 'work',
	sleeve: 'work',
	cast: 'work',
	player: 'person',
	slide: 'photo',
	polaroid: 'photo',
	liner: 'practice',
	article: 'article',
	ticket: 'contact',
};
export const kindOf = (card: Card): Kind => KIND[card.kind];

const pad = (n: number): string => String(n).padStart(3, '0');
const pad2 = (n: number): string => String(n).padStart(2, '0');

/** "03" of "12": a card's place in the deck, for a skin that prints it. */
export const deckNo = (index: number): string => pad2(index + 1);

function workCard(e: WorkEntry): Omit<WorkCard, 'number' | 'family'> {
	const d = e.data;
	const period = formatPeriod(e);
	return {
		id: e.id,
		kind: d.format,
		label: d.title,
		pigment: d.pigment,
		title: d.title,
		role: d.role,
		period,
		ongoing: d.status === 'ongoing',
		tags: d.tags,
		fields: {
			period,
			role: d.role,
			platform: d.platform,
			client: d.company,
			summary: d.summary,
			stack: d.stack?.map((p) => p.value) ?? d.tags,
			...years(d.period),
		},
		cover: d.cover,
		coverAlt: d.coverAlt,
		back: {
			credit: `${d.company} · ${period}`,
			blurb: d.blurb,
			built: d.built ?? [],
			stack: d.stack ?? [],
			note: d.note,
			links: d.links,
		},
	};
}

function slideCard(s: CollectionEntry<'slides'>): Omit<SlideCard, 'number' | 'family'> {
	const d = s.data;
	const polaroid = d.format === 'polaroid';
	return {
		id: s.id,
		kind: d.format,
		label: `${polaroid ? 'Polaroid' : 'Slide'}: ${d.title}`,
		pigment: d.pigment,
		title: d.title,
		caption: d.caption,
		image: d.image,
		alt: d.alt,
		fields: { period: d.date, credit: d.credit, summary: d.caption },
		back: {
			// "Where: Prague" under the title "Prague" says nothing twice.
			place: !polaroid && d.place === d.title ? undefined : d.place,
			date: d.date,
			credit: d.credit,
			// A slide with no place or date has only its caption to say; a polaroid its own line.
			note: polaroid ? d.note : d.place || d.date ? undefined : d.caption,
		},
	};
}

// In UTC: the date is a calendar day, and the build machine's zone must not move it.
const day = (d: Date, opts: Intl.DateTimeFormatOptions): string =>
	d.toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

function articleCard(a: CollectionEntry<'articles'>): Omit<ArticleCard, 'number' | 'family'> {
	const d = a.data;
	return {
		id: a.id,
		kind: 'article',
		label: `Article: ${d.title}`,
		pigment: d.pigment,
		title: d.title,
		topic: d.topic,
		standfirst: d.standfirst,
		month: day(d.date, { month: 'short', year: 'numeric' }),
		date: day(d.date, { day: 'numeric', month: 'short', year: 'numeric' }),
		minutes: d.minutes,
		points: d.points,
		url: d.url,
		fields: { period: day(d.date, { year: 'numeric' }), summary: d.standfirst },
	};
}

export async function getDeck(): Promise<Card[]> {
	const [work, slides, articles, practice, players, families] = await Promise.all([
		getPublishedWork(),
		getCollection('slides'),
		getCollection('articles'),
		getCollection('practice'),
		getCollection('player'),
		getCollection('families'),
	]);
	const rick = players[0];
	if (!rick) throw new Error('deck: src/content/player.yaml has no player card.');

	// The middle of the deck: work, then How I work, with the photographs and
	// the article clippings woven in at the places their `order` names (1 =
	// right after the player). A place past the end just goes last; the work
	// keeps its own order.
	const fillers: Unnumbered<Card>[] = [
		...work.map(workCard),
		{
			id: 'how-i-work',
			kind: 'liner',
			label: 'How I work',
			pigment: 'green',
			title: 'How I work',
			fields: {},
			items: practice
				.sort((a, b) => a.data.order - b.data.order)
				.map((p) => ({
					number: String(p.data.order).padStart(2, '0'),
					title: p.data.title,
					body: p.data.body,
				})),
		},
	];
	const middle: Unnumbered<Card>[] = [];
	const placed = [
		...slides.map((s) => ({ order: s.data.order, card: slideCard(s) })),
		...articles.map((a) => ({ order: a.data.order, card: articleCard(a) })),
	].sort((a, b) => a.order - b.order);
	for (const { order, card } of placed) {
		// Fill the places before this one from the work, then put the card down.
		while (middle.length < order - 1 && fillers.length > 0) middle.push(fillers.shift()!);
		middle.push(card);
	}
	middle.push(...fillers);

	const cards: Unnumbered<Card>[] = [
		{
			id: 'rick',
			kind: 'player',
			label: rick.data.name,
			pigment: 'orange',
			name: rick.data.name,
			facts: rick.data.facts,
			fields: { summary: site.tagline },
			photo: gallery,
			photoAlt:
				'Rick, smiling in a cap and glasses, in front of an artist’s work in a white-walled gallery in Prague.',
			tagline: site.tagline,
			back: {
				bio: rick.data.bio,
				stats: rick.data.facts,
				// Generated from the deck, so a new work card appears here by itself.
				record: work.map((e) => ({
					title: e.data.title,
					years: e.data.status === 'ongoing' ? `since ${e.data.period}` : e.data.period,
				})),
			},
		},
		...middle,
		{
			id: 'contact',
			kind: 'ticket',
			label: 'Contact',
			pigment: 'yellow',
			title: 'Get in touch',
			fields: {},
			links: socialLinks.map(({ label, href }) => ({ label, href })),
		},
	];

	return withFamilies(cards, families).map((c, i) => ({ ...c, number: `RG ${pad(i + 1)}` }));
}

/**
 * Gives every card its family, and fails the build when the split is not a
 * clean one: a card in no family or in two, an id nothing matches, or a family
 * that is not FAMILY_SIZE cards. The message names the card or family.
 */
function withFamilies(
	cards: Unnumbered<Card>[],
	families: CollectionEntry<'families'>[],
): Numberless<Card>[] {
	const titleOf = new Map(cards.map((c) => [c.id, 'title' in c ? c.title : c.name]));
	const owner = new Map<string, { code: string; name: string; position: number; ids: string[] }>();
	for (const f of families) {
		const ids = f.data.cards;
		if (ids.length !== FAMILY_SIZE) {
			throw new Error(
				`families: "${f.id}" has ${ids.length} cards, a family is ${FAMILY_SIZE} ` +
					`(src/content/families.yaml; FAMILY_SIZE in src/lib/deck.ts).`,
			);
		}
		ids.forEach((id, i) => {
			if (!titleOf.has(id)) {
				throw new Error(`families: "${f.id}" lists "${id}", which is not a card in the deck.`);
			}
			const prev = owner.get(id);
			if (prev) throw new Error(`families: "${id}" is in "${prev.name}" and in "${f.id}".`);
			owner.set(id, { code: f.data.code, name: f.data.name, position: i + 1, ids });
		});
	}
	const codes = new Set<string>();
	for (const f of families) {
		if (codes.has(f.data.code))
			throw new Error(`families: the code "${f.data.code}" is used twice.`);
		codes.add(f.data.code);
	}
	// By letter, not by file order: a collection's order is not promised.
	const rank = new Map([...codes].sort().map((code, i) => [code, i]));
	return cards.map((c): Numberless<Card> => {
		const o = owner.get(c.id);
		if (!o) {
			throw new Error(
				`families: the card "${c.id}" is in no family. Add it to src/content/families.yaml.`,
			);
		}
		return {
			...c,
			family: {
				code: `${o.code}${o.position}`,
				name: o.name,
				index: rank.get(o.code) ?? 0,
				siblings: o.ids
					.map((id, i) => ({ id, code: `${o.code}${i + 1}`, title: titleOf.get(id) ?? id }))
					.filter((s) => s.id !== c.id)
					.map(({ code, title }) => ({ code, title })),
			},
		};
	});
}
