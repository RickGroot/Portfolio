# Lead sheet

Every card is a photocopied page of a jazz lead sheet on a dark table: a hand-lettered title,
staves drawn in CSS with repeat barlines at both ends, rehearsal marks A, B and C, and the folio in
the corner. The summary sits under mark B and the stack under mark C; a back is page two of the
tune, and its headings take the next marks in turn. The player card is the cover, with the index
of tunes. Ink only, with one red pencil for the stamp, the playhead and focus. Cards turn on a left
hinge and cast a soft, blurred shadow.

The fronts differ in three ways:

- **A paper per pigment.** Each pigment is a pale copier stock (`palette.json`), and the formats
  keep their own footprints on every width (`meta.json`): a near-square sleeve, a wide slide, a narrow
  polaroid.
- **A page per kind.** A photo is a print taped into the book with its caption written under it.
  An article is a chord chart of slashes. A work with no picture is a grid of empty chord boxes.
  How I work is a set list on ruled paper with a red margin.
- **A hand per family.** Each family sets its titles its own way, draws two, three or four bars
  to a line, and boxes its rehearsal marks differently.

## Rules this skin keeps

- **Notation is decoration.** The staves are empty: no notes, no chord symbols, no tune of any
  kind is written down, so nothing here transcribes a real piece. The slashes are the same on every
  beat and the chord boxes have no dots. The marks and the playhead are `aria-hidden` or drawn in
  CSS.
- **Real information stays in plain type.** Titles, periods, roles, clients, summaries, stacks
  and the index are the site's own text from the markup and the `.sk-*` hooks, set in the fonts
  the site already ships. Only the titles and the photo captions use the hand-lettered face. Nothing a reader needs
  depends on reading music.
- **No real fake book.** No page, cover, logo or name of a published fake book is copied or
  imitated. The cover is the player card with its index; its words are the site's own.
- **No invented text.** The only CSS `content` strings are the mark letters A, B, C, the
  separator dot in the stack, and an empty string for drawn shapes.

## Layout

- **The folio closes the stack's line.** It shares the stack's full-width row, on its last
  baseline, so a wide role above cannot squeeze the stack. The cover has no folio: its page is
  the first line of the index.
- **The index wraps, never clips.** Each entry wraps under itself, with the leader drawn to the
  number on the last line.
- **Tilted decoration lets clicks through.** The taped photo, the print and the staves are
  rotated boxes that paint above the card's button under the hover tilt, so they carry
  `pointer-events: none` (`tests/skins/leadsheet.spec.ts`).
- **Short backs end in empty staves.** Faint whole staves fill the space between the last text
  and the links, and shrink to nothing on a full back, so no back is top-loaded.
- **The liner ends on a whole line.** How I work scrolls, but at rest its page ends between two
  lines: every row is one whole-pixel body line, and a spacer under the title takes the
  remainder (`tests/skins/leadsheet.spec.ts`). The line is a registered custom property,
  `--leadsheet-line`; `@property` is global, so it carries the skin's prefix and only the liner
  sets or reads it.
- **The whole-line rules need `round()` and `mod()`.** They sit under `@supports`. A browser
  without them gets the shared liner: it scrolls the same, but its page may stop through a line.
  The article's chord chart is capped at whole rows with `round()` too, ending in the blank half of
  its last row so no sliver of the next one shows at 2x (`tests/skins/leadsheet.spec.ts`); without
  `round()` the chart fills its space and may show a sliver of a row at the foot.
- **The period sits on the role's line**, so the meta under the title reads as one row. Its
  column is as wide as the period, so a long role wraps and the period never does. The tape gives
  Side B a little less room than Side A, enough to keep both headings on one line at 320px
  (`tests/skins/leadsheet.spec.ts`).

## Font

|          |                                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------- |
| Face     | Kalam Bold (titles and photo captions), `public/fonts/leadsheet-kalam-700.woff2`, 12,520 bytes                          |
| Designer | Indian Type Foundry                                                                                                     |
| Version  | 2.001                                                                                                                   |
| Source   | google/fonts, `ofl/kalam/Kalam-Bold.ttf`; upstream itfoundry/kalam at commit `03a4d8a33849b1ad9afdee95006bc66d2d4aed94` |
| Licence  | SIL Open Font License 1.1, `public/fonts/OFL-Kalam.txt`                                                                 |

Subset to the Latin glyphs the titles and captions use (Basic Latin, middle dot, en and em dash,
curly quotes), kerning only, with fontTools:

```bash
pyftsubset Kalam-Bold.ttf --flavor=woff2 --layout-features='kern' \
  --unicodes="U+0020-007E,U+00B7,U+2013-2014,U+2018-2019,U+201C-201D" \
  --output-file=leadsheet-kalam-700.woff2
```

The Devanagari glyphs of the full family are dropped. A title or caption with a character outside
that list falls back to the site's sans. A changed subset gets a new file name: `/fonts/**` is
immutable.

## Motion

The first time a card is on screen (`.is-seen`), a red playhead reads it once and the staves are
written in behind it. The photos and the ticket have no staves and stay still. While a card is
hovered, pressed with a finger or pen (`.is-pressed`), or its button has keyboard focus, the playhead
keeps playing; let go and it finishes its pass. None of it runs under reduced motion, while motion is
paused, or offscreen.
