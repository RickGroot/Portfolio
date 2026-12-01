# The card system

The site is one page: a table with loose cards on it. Each card is a physical object (a tape, a
record sleeve, a slide), one flat pigment, a hard shadow. Click or press Enter and it turns over;
the back is the case study. A quiet corner mark (`.turn .corner`) and the pointer cursor say a card
turns; the page prints no instruction. Decided by Rick, 2026-11-23, layout "A, the table". The old site
(TV channels) is commit 4bd873d.

## Tokens

- **Ground:** light paper is the default ground (vamp), not the only one: a skin may set its own table
  ground (`docs/card-system.md`, "Adding a skin"). No dark theme, no OS-driven switch.
- **Palette** (`src/skins/<name>/palette.json`, one per skin; vamp's is typed in `src/lib/palette.ts`): paper, card, ink, and five pigments: yellow,
  orange, red, blue, green. Emitted as custom properties on `<html>`. No hex in CSS; tints are
  `color-mix` on these.
- **Pigment:** each card sets `--field` and `--on-field`. `solve()` picks ink or card paper, whichever
  has the better contrast, and **throws below 4.5:1**, so a bad pigment stops the build.
  The solving runs per skin and pigment (`scripts/skins.mjs`) and the failure names both. `tests/a11y/palette.spec.ts` loops over every skin and pins `manifest.webmanifest` to vamp.
- **Shape:** radius 0 (only records, reels and dots are round), one 2px ink rule, a hard 6px offset
  shadow on its own element that never flips, paper grain.
- **Type:** Archivo (wide-condensed 900, capitals) for titles, sized in `cqw` so a title fits its card;
  Instrument Sans for reading; JetBrains Mono for catalogue numbers and labels. All self-hosted.

## Formats

| Format   | Used for               | Idle motion             |
| -------- | ---------------------- | ----------------------- |
| player   | Rick (the masthead)    | the record light blinks |
| tape     | NLZIET, KIJK, Streamz  | the reels spin          |
| listing  | NOS, Sleeve            | the progress bar fills  |
| cast     | Chromecast             | the cast arcs send      |
| sleeve   | VAMP (a record behind) | the record turns        |
| liner    | How I work             | notes type in           |
| slide    | a 35mm photograph      | a small wobble          |
| polaroid | a snapshot (Prague)    | none                    |
| article  | a Medium article       | none                    |
| ticket   | Get in touch, 404      | the stub kicks out      |

`src/lib/deck.ts` builds the deck from content (the work entries carry `format` and `pigment`);
`src/components/Card.astro` renders any card; `formats.css` holds the format art, `card.css` the
frame, flip and back, `table.css` the layout.

## Structure of one card

`.slot` (aspect-ratio, perspective, a size container) holds `.shadow`, `.tilt` and `.flip`, which holds
the `.front` and `.back` faces. Everything inside is sized in `cqw`. Each card leans a little through
`--rot`, `--ox`, `--oy` (individual `rotate` and `translate`, so the deal's WAAPI `transform`
composes with them) and `--dx`, `--dy` from dragging.

Layout is CSS multi-column, so DOM order is both reading order and tab order. Below 820px it is one
tidy column: the lean stays, drag goes.

## Covers

A work card's cover is the app's own screen, a crop of Rick's screenshot, printed in the card's
pigment: `.print` in `formats.css` greyscales it, multiplies it over `--field` and lays a halftone of
ink dots on top. Tape, listing and sleeve fronts all use it. A listing with no cover (Chromecast)
has none: the `cast` format draws its own art (below). Provenance is in `src/assets/IMAGES.md`.

## Backs

Every back is the reverse of its object, in the same flat print, so it adds something the front
does not. The frame is shared (`.card.back > .bh.meta` with the "Turn back" button and number,
then the `.bb` body; `h2` is the title, `h3` the sub-sections, links stay `a.go`). The body differs
by kind, laid out in `card.css` ("the backs"):

| Kind     | The back is                                                                                                                                            | Fed by                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| tape     | a cassette J-card: spine with the catalogue number, Side A (tracks), Side B (stack, or the topics when there is no `stack`), fold line                 | `built`, `stack` (else `tags`), company    |
| listing  | a programme-guide entry: a channel and slot band, blurb, then episodes in time-slot cells                                                              | `blurb`, `built`                           |
| sleeve   | a record's back cover: a first-person `blurb` paragraph, the highlights as a compact list, credits, the honest note, links                             | `blurb`, `built`, `stack`, `note`, `links` |
| slide    | a cardboard mount: a pigment plate with the title, and a hand-written label of what is known (place, date, photo credit, else the caption)             | `place`, `date`, `credit` (all optional)   |
| player   | a trading card: bio, the facts as stats, a track record of the work cards                                                                              | `site.description`, `player.yaml`, deck    |
| cast     | a TV running the receiver: a splash that resolves into a now-playing screen (title, blurb, the highlights as the up-next queue, a progress bar, links) | `blurb`, `built`, `links`                  |
| polaroid | the back of a print: where, when, who took it, a note                                                                                                  | `place`, `date`, `credit`, `note`          |
| liner    | the full principles, in a scrolling region (unchanged)                                                                                                 | `practice.yaml`                            |
| article  | a newspaper clipping: a byline strip (date, read time), the headline, "In short" with three points, and one link out to Medium                         | `articles.yaml`                            |
| ticket   | none: it carries its links on its front (see Ticket)                                                                                                   |                                            |

The back lines of a work card are drafted from that entry's own notes and carry a
`# COPY CHECK` comment until Rick confirms them. Keep each list to 3-5 short items: a back has a
fixed height and must not scroll at default settings. Back body text is at least 10.5px and mono
labels at least 9px, written in rem (`max(0.6562rem, Ncqw)`) so text-only zoom grows them; fronts
keep px. Only the liner scrolls by design. A listing is 5:4, and in the narrow column a tape is
4:3, so the text still fits; at 360px and below a tape is 6:5, a listing 10:9 and the sleeve takes
the full column. Without JavaScript every back lies
under its front, in full.

The `built` list is labelled as highlights, never "what I built": "Side A · highlights" on a tape,
"Highlights" on a listing and a sleeve, "Up next" on a cast. All hardcoded back copy is first person.

## Cast

The front is the sender: a drawn phone with the cast mark, its arcs sending. Turning the card is the
cast. The back is the TV: `.splash` (the receiver's cast screen) shows for about 2s after the flip,
then `.np` (now playing) arrives and `.played` fills like a progress bar. All CSS, started by
`.is-flipped`, none under reduced motion (the global rule), none while the card is off screen or the
table is still (`.still` removes the splash and holds the finished screen).

## Ticket

"Get in touch" is a ticket marked "Good for one conversation". Its stub is a real button
(`.tear`, "Tear off the stub to see how to reach me"). With JavaScript the actions (Email, a "Copy
address" button, LinkedIn, GitHub) are sealed until it is torn off; `table.ts` adds `.is-torn` and
moves focus to the first action. Copying writes to the clipboard and says "Copied" on the button and
in `.copied` (`role=status`, `aria-live=polite`); with no clipboard it prints the address to copy by
hand. Every control is at least 44px tall with 12px text. Without JavaScript the links are simply
there and the stub is hidden. The 404's ticket has no stub to tear and keeps its links on its face.

## The bar

Above the table: Email, LinkedIn, GitHub (from `src/lib/social.ts`) as real links, and "Pause
motion", in one chip style (40px; 44px below 820px). The links work without JavaScript.

On a card back, the links and "Turn back" stay at their printed size; on touch and below 600px an
invisible `::after` round each one makes the touch target 44px tall. That keeps a full back, like
VAMP's sleeve, from scrolling just because its buttons grew.

## Deck order

Work cards are ordered by `order`. Slides, polaroids and article clippings are woven in by their
`order`, which is a position in the middle of the deck (1 = the first card after the player). How I work trails the
work; the ticket is last.

On a desktop the table is three columns that fill top to bottom, so the cards that head each column
are the ones seen first (at 1280-1920px: the player, the trumpet polaroid and a clipping; VAMP closes
the first, NOS and Streamz & VTM GO sit below the clipping and the lighthouse in the third). The
column breaks follow card heights, so after a reorder check where each card lands, not just the list. Decided by Rick, 2026-11-25: NLZIET, Chromecast and the personal projects
first, the clippings between them, NOS and Streamz & VTM GO later.

## Motion

- **Deal** on load: WAAPI, 520ms, 70ms stagger, only for cards above the fold.
- **Tilt** with the pointer, at most 7 degrees, with a gloss. A mouse tilts the card it is over.
- **Press**: a finger or a pen has no hover, so a card leans toward one that rests on its front
  (`.slot.is-pressed`, with the lift and the gloss a hover gives). Only after 80ms, so a scroll that
  starts on a card does not rock it: `.turn` is `touch-action: pan-y pinch-zoom`, the browser takes a
  vertical pan and the card is level again. A sideways rub is the card's own and the lean follows it.
  The price, accepted: a double tap on a card no longer zooms (any `touch-action` but `auto` or
  `manipulation` turns that off); a pinch still does.
- **Seen**: a card gets `.is-seen` once, the first time it is on screen, and keeps it. A card that is
  dealt gets it when it lands. Nothing in the default look uses it; it is there for a skin's entrance.
- **Flip** 620ms. **Drag** after 5px; a drag never counts as a click.
- **Idle loops** are CSS and pause when the card is offscreen (`IntersectionObserver` toggles
  `.is-off`).
- **Reduced motion:** everything still, no deal, an instant flip. `tests/a11y/a11y.spec.ts` asserts
  no animation is running.
- There is no `requestAnimationFrame` anywhere in `src` (ESLint enforces it) and no canvas.
  Colour changes are cuts, not fades.

## Accessibility pattern

Nothing interactive is nested in anything interactive.

- The front is covered by one `<button class="turn" aria-pressed>` with visually-hidden text
  "Turn over: <label>".
- The back has a "Turn back" button and real links. Whichever face is turned away is `inert`
  (`src/scripts/table.ts` keeps it in step; without JavaScript the back stays inert and the front
  stays readable).
- Turning moves focus: to the back's button when opening, to the front button when closing, and
  scrolls it into view when it is off screen (`reveal()` in `table.ts`). Escape turns a card back.
- **Focus is crop marks.** A card in focus lifts as under the pointer, comes to the top of the
  pile (so a dragged card cannot hide it), and four 3px blue printer's corner marks close in round
  card and shadow with the same gap on every side. They are a masked border, not a background, so
  forced colours keep them. The sleeve's arms are shorter, to clear the record sliding out.
- A real `<h1>` (the player's name), a skip link, alt text from content. Repeated link labels
  ("Source", "Turn back") carry the card's name in visually-hidden text.
- **Still.** "Pause motion" (and a page without JavaScript) stops the loops on their finished frame,
  as reduced motion does, and cuts the flip, lift and focus transitions.
- The liner's back is a scrollable focusable region (`tabindex=0`, labelled), so keyboard users can
  scroll it.
- **A back that outgrows its card** (text zoom, a reader's own spacing: WCAG 1.4.4, 1.4.12) scrolls
  and becomes the same kind of region: `fit()` in `table.ts` adds `.is-long`, `tabindex=0`,
  `role=region` and `aria-labelledby` pointing at the back's own `h2`, and takes them off when it
  fits again (not while it holds focus: it waits for the blur, so focus never drops to the page).
  The cast's scroller is its screen (`.np`); the ticket's is its torn stub's back (only once torn),
  which keeps its own role and name. Focus moved by a flip, a tear or the remote scrolls its control
  into view inside such a scroller first (`reveal()`). Back type has rem floors under its `cqw` sizes, long words break and nothing
  is `nowrap`, so a back only ever scrolls down, never sideways. Checked on resize, font load and
  when focus enters a card. The scrollbar is thin and in the text colour.
  `tests/e2e/backs.spec.ts` (200% text plus the 1.4.12 spacing).
- **A scroller says when there is more below.** The liner's back and any `.is-long` body carry
  `.has-more` for as long as they are not at their end (`more()` in `table.ts`: on a scroll, and
  wherever `fit()` runs). The shared sheet fades the last lines out with a mask, so it needs no
  colour and no pseudo-element; at the end the class goes and the last line is whole. Not motion,
  so it holds under reduced motion and "Pause motion". While the cue shows, the foot of the inset
  focus ring fades with the text; the other three sides stay. A link inside stops clear of the
  fade (`scroll-padding-bottom`, which `reveal()` reads too). No fade under forced colours or
  `prefers-contrast: more`, and none on the torn stub's back, which is its own paper: it carries
  the class only. `tests/e2e/backs.spec.ts`.
- **The bar's chips** take the same crop marks, small, round chip and shadow.
- **The remote.** The arrow keys work like a TV app's focus engine: focus moves to the nearest
  control that way, on any card or in the bar (`nearest()` in `table.ts`). With nothing focused,
  the first arrow lands on the card control nearest the window's top-left (`start()`), so the
  remote works without a Tab first. A control in line wins
  over one off to the side, and an open card keeps focus until nothing on it lies that way. In the
  phone column Up and Down step through the cards and Left and Right do nothing. A scrolling back
  (the liner, or a long one) scrolls under Up and Down until its end, then the arrow moves on; Down
  goes to its own links first. An arrow with nothing that way, or with a
  modifier, keeps its usual job (scrolling the page). Tab order is untouched; the page prints no
  hint. `tests/e2e/remote.spec.ts`.

## Adding a card

Add the content (see `docs/content-guide.md`), pick a `format` and `pigment`, run `pnpm build`. A
new format means a front and a back in `Card.astro`, art in `formats.css`, an aspect ratio in the `AR`
map and a width in `formats.css`.

## Adding a skin

A skin is a folder, a font and nothing else. Everything is discovered from `src/skins/*`: the
registry, the `<head>` entry, the switcher chip and its order, the custom-property block, the contrast
solving, the test loops and the asset budgets. **Adding one edits no shared file.** Vamp (labelled "Default" in the switcher, as its name means nothing to a visitor) is the
current look and the default; it lives in the base cascade and is never switched off.

### How it works

- `<html data-skin="NAME">`, default `vamp`. The inline bootstrap in `BaseLayout.astro` reads
  `localStorage.skin` (in try/catch), checks it against the build's `<link rel="x-skin">` entries and,
  if it is a skin, sets `data-skin` and adds the sheet. Its bytes do not depend on skin names or
  hashes, so the CSP hash in `firebase.json` does not change when a skin is added. `html.skin-pending`
  holds the body hidden until the sheet loads, errors or 3 s pass, so vamp never flashes; on failure
  the page falls back to vamp.
- A non-default skin's CSS is one same-origin sheet, `/skins/NAME.<hash>.css`, served `immutable`
  (`firebase.json`), carrying the skin's palette block, its solved pigments and your stylesheets.
- The switcher is one small text button in `.bar` (`.look-toggle`, "Skin: Default", `aria-expanded`,
  `aria-controls`). It opens a radiogroup (`aria-label="Skin"`, 44px options) as a panel under it,
  out of the flow, so nothing moves. The panel is `hidden` on every load (not focusable, not in the
  accessibility tree); a choice, Escape, a press outside and Tab away close it, and focus that was
  inside returns to the button. A choice stores it, sets
  `data-skin`, loads the sheet, waits for `document.fonts.ready` and re-runs `fit()`. It is not
  rendered while vamp is the only skin. Only the active skin's sheet stays enabled (`link[data-skin-sheet]`
  `.disabled`), so a switch and back leaves the page as a fresh visit; a test asserts it.
- `--ar-narrow`: a skin's `meta.ar` ratio for a format also becomes `--ar-narrow`, which the phone rules
  read before their own fallback, so the skin owns the phone ratios too.
- The manifest, favicon and `theme-color` stay pinned to vamp.

### The folder: `src/skins/<name>/`

| File           | What it holds                                                                                                                                                                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `palette.json` | `paper`, `card`, `ink`, `yellow`, `orange`, `red`, `blue`, `green` as lowercase `#rrggbb`, plus optional `ground`, `focus`, `chip-bg`, `chip-ink`, `chip-on-bg`, `chip-on-ink`, `bar-ink` (gated, see below) and any extra names you want as `--name` |
| `meta.json`    | `label` (1 to 12 chars), `order`, `fonts` (file names under `/fonts/`), `flip`, `pointer`, `drag`, optional `ar` and `w` overrides per format (or `*`)                                                                                                |
| `*.css`        | one or more sheets; **every rule scoped `html[data-skin=NAME]`**                                                                                                                                                                                      |
| `README.md`    | what the skin is and what is unusual about it                                                                                                                                                                                                         |
| _(font)_       | `public/fonts/<new-name>.woff2` plus its OFL licence; a changed font gets a new name, never an overwrite                                                                                                                                              |
| _(test)_       | optional `tests/skins/<name>.spec.ts`, picked up automatically                                                                                                                                                                                        |

`meta.json`: `flip` is `rotate` (default), `swap` (faces trade places, no turn) or `left-hinge`;
`pointer: true` turns on the pointer hook; `drag: false` makes a press only turn the card.

A malformed folder fails the build with the folder and the reason (`scripts/skins.mjs`):

- **Folder.** The name matches `^[a-z][a-z0-9-]{1,23}$`. It holds only `palette.json`, `meta.json`,
  `README.md` and `.css` files: no sub-folders, no images, no scripts. A skin other than the default
  needs a `README.md` and at least one `.css`.
- **`meta.json`.** Only the keys in the table. `order` is a whole number, **unique across skins**
  (0 is vamp; the fixtures use 99 and 100): it is the switcher order. `fonts` are lowercase
  `*.woff2` names that exist in `public/fonts`; every one is used by an `@font-face` of this skin and
  by no other skin. `ar` keys are a format name or `ticket-static`, `w` keys a format name or `*`;
  the values are a plain CSS ratio or length.
- **CSS.** Every selector starts `html[data-skin=NAME]`. The only at-rules are `@media`, `@supports`,
  `@container`, `@layer`, `@font-face`, `@property` and `@keyframes`. `@keyframes` and `@font-face`
  families are named `NAME-...` and `@property` `--NAME-...`, so skins cannot collide. No `@import`,
  no third-party or protocol-relative `url()`, no `url()` outside `/fonts/` (or `data:`), no
  `requestAnimationFrame`.
- **Colours.** `--paper`, `--card`, `--ink`, `--ground`, `--focus`, `--chip-bg`, `--chip-ink`,
  `--chip-on-bg`, `--chip-on-ink` and `--bar-ink` may not be set in CSS: they come from
  `palette.json`, where the build can check them. Do not set a pigment (`--yellow` ...) in CSS either;
  it would skip the contrast solve. The build fails below 4.5:1 for any pigment, naming the skin and
  the pair.

**Gated colours** (`checkTokens` in `scripts/skins.mjs`, run at build and in `tests/a11y/palette.spec.ts`):
`focus` (default `blue`) needs 3:1 on the ground and on `card`; `chip-ink` on `chip-bg`, `chip-on-ink` on
`chip-on-bg` and `bar-ink` on the ground need 4.5:1. The ground is `palette.ground`, else `paper`.
`palette.ground` is also what the bootstrap paints under the held page, so a skin that moves `--paper`
does not flash vamp's colour. Set these colours in `palette.json`, not in CSS, or the gate cannot see them.

### Tokens a skin may set

Each has a fallback, so a skin that sets none renders as vamp. Set them under `html[data-skin=NAME]`
(or on a format): `--ar`, `--w`, `--radius`, `--rule`, `--drop` (shadow offset), `--shadow-filter`
(blur), `--tilt` (degrees of lean toward a mouse or a resting finger, default 14; 0 keeps the cards level, and the press and the gloss still follow), `--title-size` (set on a card or a title: replaces the fitted `cqw` size of every title),
`--flip-time`, `--flip-origin`, `--flip-from` and `--flip-to` (a skin's `flip` sets these; the
`left-hinge` flip is `--flip-origin:0 50%`, `--flip-from:translateX(0) rotateY(0deg)`,
`--flip-to:translateX(100%) rotateY(-180deg)`, so the back lands inside its slot, not one width to the
left; both values use the same functions so they interpolate pairwise). `--ar` and `--w` are better set
through `meta.ar` and `meta.w`, which also give the phone ratio (`--ar-narrow`). A card sets `--field`
and `--on-field` from `data-pigment`; style with those and the palette properties, never a hex.
Colours are not tokens: they are `palette.json` (see "Colours" above).

### Hooks in the markup

On each card: `data-format`, `data-kind`, `data-pigment`, `data-family` (code), `data-no` and
`data-total` (zero-padded), and on the slot the inline `--fam` and `--pos` (0-based family and position
in it; the family number is its rank by letter, so with families A, C, M and W, "M3" is `--fam:2; --pos:2`). Each face is `.card[data-face=front|back]`. Skin-only markup: **one convention**, an element with class `sk`,
`aria-hidden="true"`, and `display:none` in `src/styles/skins.css`; a skin shows it with
`html[data-skin=NAME] .sk-...`. Present: `.sk-fx` (empty decorative overlay), `.sk-plate` with
`.sk-badge`, `.sk-no`, `.sk-of`, the published fields (`.sk-period`, `.sk-role`, `.sk-platform`,
`.sk-client`, `.sk-credit`, `.sk-summary`, `.sk-from`, `.sk-to`), `.sk-title`, `ul.sk-stack li`,
`.sk-family-code`, `.sk-family`, `ol.sk-siblings li` (the other three titles, each with `data-code`, e.g. `A1`), and `ol.sk-index li`
(the deck index, on the player card; each `li` has `data-no`, and `data-current` on the card's own). Do not put anything a reader needs in them.

**Between cards.** Each slot carries `--anchor: --card-<code>` (e.g. `--card-A2`), for a skin that sets
`anchor-name: var(--anchor)` and draws across cards with CSS anchor positioning. In `.table`, after
the cards, `index.astro` puts one empty `i.sk.sk-link` per step in a family (`--from`, `--to`: the two
cards' anchor names; `data-from`, `data-to`, `data-fam`), with an empty `b` inside for two more
pseudo-elements, and one empty `i.sk.sk-pin` per card in a family of two or more (`--at`, `data-pin`,
`data-fam`). Blueprint's thread uses them (its README). Chromium moves an anchor with the slot's
`translate` (the wobble and a drag); WebKit does not.

**Pointer hook.** With `pointer: true`, the hovered card (and only it) gets `--px` and `--py`
(0 to 100, percent of the card), set on pointer move and removed on leave. A card a finger rests on
gets them too, for as long as it is `.is-pressed`. Never under reduced motion, and no rAF. Use it for
a sheen or a foil.

**Touch hooks.** A phone has no hover, so two classes on `.slot` stand in for it (see "Motion").

- `.is-pressed`, while a finger or a pen rests on a front: the shared sheet gives it the hover's lift
  and gloss, and the slot carries `--rx`, `--ry`, `--mx`, `--my`, `--mxn` (and `--px`, `--py` with
  `pointer: true`) exactly as under a mouse. A rule a skin hangs on `:hover`, or puts inside
  `@media (hover: hover)`, does not reach a phone: give it an `.is-pressed` twin outside the media
  query. Never set under reduced motion or a paused table.
- `.is-seen`, once per card and never removed: hang an entrance on it as an `animation` that runs
  from an off state to the card's natural state (`html[data-skin=NAME] .slot.is-seen .x { animation:
... }`). Never style `:not(.is-seen)`: without the script the class never comes, and the card must
  be whole. The shared rules already stop it under reduced motion and a paused table, and hold it
  while the card is off screen, for what is inside the slot only (`.slot *` and its pseudo-elements):
  do not animate `.slot` itself or `.slot::before`/`::after`. With an `animation-delay`, give it
  `animation-fill-mode: backwards`, or the card shows whole while it waits. On a switch to your skin the cards already seen play it once more:
  those in view at once, the others as they are scrolled to.

**Scroll hook.** A back that scrolls and is not at its end carries `.has-more` (on `.bb`, `.np` or
the torn stub's back), and the shared sheet fades the last lines of `.bb` and `.np` with a mask (not
the stub's back: that element is its own paper and border). A skin gets that for free. To change it: set `--more` (the fade's height, 2.7em by default), or set `mask: none` (and
`-webkit-mask: none`) on `html[data-skin=NAME] .back .has-more` and draw your own cue there. A skin
that resets a back's body (`all: unset`) or masks it for its own reasons loses the shared fade and
must put a cue back on `.has-more` itself. Never style `:not(.has-more)` as "the end": without the
script nothing scrolls and the class never comes.

**Families** are in `src/content/families.yaml` (provisional): every card is in one family and a
family is four cards, or the build fails. The file is shared by every skin; a skin reads the hooks and
does not edit it.

### What a skin does not touch

A skin adds `src/skins/<name>/`, its font and licence in `public/fonts/`, and optionally
`tests/skins/<name>.spec.ts`. It edits nothing else: not `Card.astro`, `table.ts`, `skin.ts`,
`deck.ts`, `BaseLayout.astro`, `src/styles/*` (`skins.css` included), `families.yaml`, the content,
`scripts/*`, `firebase.json`, the shared specs or the fixtures. `.astro/`, `dist/` and `dist-test/`
are generated and ignored. If a skin cannot be built without a shared change (a missing hook, a
budget), stop and raise it: that change is made once, on the setup, not in a skin's commit.

One skin is one commit. The orders are handed out so parallel skins do not collide: foil 1,
teletekst 2, leadsheet 3, blueprint 5 (4 and 6 were looks that were dropped).

### Adding one, in order

1. Create `src/skins/<name>/` with `palette.json`, `meta.json`, `README.md` and your `.css`.
2. Add the font as a new file under `public/fonts/` with its `OFL*` licence and list it in `meta.fonts`.
3. `pnpm typecheck && pnpm build && pnpm test`. Every per-skin spec (axe, scrollbars, backs, drag,
   remote, keyboard flip, reduced motion) now runs on your skin.
4. Add `tests/skins/<name>.spec.ts` for what is yours alone.

### Budgets

Fonts: the default fonts stay under 80 KB (they are about 66.3 KB). The default fonts plus the largest
single skin's fonts (a visitor loads one) stay under 90 KB, so each skin may bring about 23.7 KB;
`check-assets` prints the headroom. Each skin sheet:
8 KB gzip. HTML 25 KB gzip, CSS 20 KB gzip. Initial JS 20 KB, total JS 45 KB, as before. `check-assets` scans
`dist/skins` for rAF, the blocklist and third-party origins.

### The fixture

`pnpm test` builds a second site, `dist-test` (`scripts/build-test.mjs`, served on port 4391), with
`SKIN_FIXTURE=1`, which adds `tests/fixtures/skins/fixture` (order 99: swap flip, pointer hook, no drag,
`--tilt` 6) and `fixture-hinge` (order 100: left-hinge flip, `hinge.css`) so the switch and every per-skin spec run on a
non-default skin before a real one exists. `pnpm build` never contains it; a spec asserts that.
