# Foil

One collectible frame for every card, dealt on a dark felt table.

## The frame

- **Front**: a dark border round a foil plate in the card's pigment (`--field`), with a static
  streak and fine diagonal lines so the card looks finished without the sheen.
- **Name bar**: `.sk-title`, a chamfered dark strip across the top, in Unbounded.
- **Art window**: each format's own picture moves into the same window (`.art`, `.pic`, `.screen`,
  `.photo`, `.winw`, `.sender`). The clipping shows its column rules (`.cols`). The plate is cut
  out over the window with a mask, so the picture sits under it.
- **Card type**: `.sk-badge`, a pill on the window's lower edge (on the ticket, its top edge).
- **Text box**: a cream box with a thin rule under the window. In it the stat pills (`.sk-period`,
  `.sk-role`, `.sk-platform`, `.sk-client`, `.sk-credit`), which grow to fill their row, then
  `.sk-summary` (clamped to six lines). The box grows up from the foot to fit what is in it and the
  window takes the rest: the box's first line is an anchor (`--foil-box`), and the window, bevel and
  badge are placed against it. For this the plate is in flow and carries the foil itself. Where
  anchor positioning is not supported, the box and window keep a fixed split.
- **How I work**: no text box. The window runs down to the footer and holds the principles, set
  large; they wrap, so they wipe in (`foil-type`, a clip) instead of typing.
- **Clipping**: the article's topic (`.kicker`) is a masthead across the top of the window, over the
  column rules.
- **Footer**: `.sk-family-code` and `.sk-family` on the left; `.sk-no` / `.sk-of` on the right, with
  a rarity mark beside it: a shape by `data-kind` (work a diamond, article a square, photo a circle,
  person a star, practice a triangle). The only CSS `content` string is the `/` between the numbers.
- **Player**: the full-art variant. The photo fills the plate; bar, badge, "Open to work" and
  summary sit on it.
- **Ticket**: the plate frames the whole ticket (name bar, badge, footer), with the stub as a silver
  scratch-off panel beside the code. The tease is set large in Unbounded and fills the panel; the
  ticket's category is visually hidden so its meta fits on one line. Torn, the ticket's own copy is hidden and the stub's back fills
  the window: the ways to reach Rick as one row each, then "Put it back". The plate takes no
  pointer events, so every button stays reachable.
- The format's own front copy stays in the accessibility tree, visually hidden; the plate is
  `aria-hidden`.

## Back

The format's back layout is kept, except that the tape and player backs go to one column (the
frame leaves too little width for two): the tape's spine is hidden, Side B wraps as pills under
Side A, and the player's stats are rows with the label left and the pill right. Foil adds a pigment
and silver inner frame, Unbounded headings, abilities (the highlight lists) as rows with a pip of
the card's colour, and equipment (the stack `dd`s on the tape, sleeve and player backs) as outlined
pills.

The ability lists take the back's spare height: their rows grow (to a cap) and spread evenly, so a
back is filled by its abilities rather than ending halfway down. On the tape, Side B sits at the foot
of the card and its topics are pills too. The polaroid's bar sits at the top, with the caption
centred and larger below it. The slide's plate is foil rather than a flat colour. The listing's
channel number, already in the bar, is visually hidden. Between ability rows there is one dotted
rule, starting a little clear of the pip; the format's own rule under each row is dropped. On the
cast, the progress bar sits a little clear of the last row. The liner's principles get half a line
under each heading and three quarters of a line above and below each dotted rule (the rule itself
takes no space), so every paragraph line sits on one grid and the space above the list puts that
grid flush with the foot of the scrolling box: at rest it ends on a whole line, within a pixel.
`tests/skins/foil.spec.ts` checks both at 320, 360, 390, 414, 480, 768, 1024, 1280, 1440 and 1920
px. The polaroid's back is the back of a print: the place large at the top
and the inscription written on ruled lines that run to the foot of the card. Side B's stack on the
tape is one row per tool, label left and pill right.

## Forced colours

Forced colours drop box-shadows and gradient backgrounds, which draw the window's bevel, the text
box's edge and the plate's inner frame. Under `forced-colors: active` each gets a 1px `CanvasText`
outline instead. On the player and the ticket, where the plate is the whole frame, the outline sits
on the frame's inner edge. The polaroid's ruled lines are decoration and go; its text stays.
`tests/skins/foil.spec.ts` checks that every plate edge on every card type has its outline.

## Small type

Small type that Foil sets has a floor of 10px (badge, footer, rank, name bar, "Open to work"). Some
labels at 9px come from the shared card styles, not from Foil: the "Turn back" button, the category,
the stack labels (`dt`), back meta lines, dates and the link buttons.

## Motion

`pointer: true`. The hovered card gets the holo layer (`.sk-fx`): a glare and a pigment rainbow,
both placed by `--px` / `--py`, blended with `color-dodge`. On touch the shared `.is-pressed` hook
gives a card under a resting finger the same layer, following the finger. The first time a card is
on screen (`.is-seen`) the rainbow sweeps across it once (`foil-sweep`, 1.4 s). All of it is off
under reduced motion and in still mode. Tilt is `8` (the default is 14). CSS only: no canvas, no
rAF.

## Font

|         |                                                                                              |
| ------- | -------------------------------------------------------------------------------------------- |
| File    | `public/fonts/unbounded-700-basic.woff2`, 11,076 bytes                                       |
| Source  | Google Fonts, Unbounded v12, latin, weight 700 (static)                                      |
| Version | 1.701 (name ID 5: `Version 1.701;gftools[0.9.28.dev5+ged2979d]`)                             |
| Licence | SIL OFL 1.1, `public/fonts/OFL-Unbounded.txt` (Copyright 2022 The Unbounded Project Authors) |

Subset with fonttools:

```bash
pyftsubset unbounded-700.woff2 --flavor=woff2 --layout-features='kern,liga,case,cpsp' \
  --unicodes='U+0020-007E,U+00A0,U+00B7,U+00C0-00DE,U+2013-2014,U+2018-201D,U+2026' \
  --output-file=unbounded-700-basic.woff2
```

Capitals and lower case, basic punctuation, Latin-1 capitals (for uppercase accents), dashes,
curly quotes and the ellipsis. Anything else (for example ♭) falls back to the next face in the
stack.
