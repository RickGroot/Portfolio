# teletekst

Every card is a teletext page: eight colours on black, a page number in the header, a
double-height yellow title, a block-mosaic picture and the four coloured keys along the bottom.
Turning a card swaps subpage 1/2 for 2/2 (`flip: "swap"`), and the back paints in from the top
in twelve steps. No rule, no shadow, no lean toward the mouse (`--tilt: 0`).

## Font

- **Bedstead** 3.261 by Ben Harris, <https://bjh21.me.uk/bedstead/> (`bedstead.otf`).
- Licence: public domain. The notice ships as `public/fonts/LICENCE-Bedstead.txt`.
- Subset: `public/fonts/bedstead-3261-latin.woff2`, 4,428 bytes. Basic Latin, Latin-1, dashes and
  quotes, bullet, ellipsis, arrows, the full block and the sextant mosaics (U+1FB00-1FB3B):

  ```bash
  pyftsubset bedstead.otf \
    --unicodes="U+0020-007E,U+00A0-00FF,U+2013-2014,U+2018-2019,U+201C-201D,U+2022,U+2026,U+2190-2193,U+25A0,U+2588,U+1FB00-1FB3B" \
    --flavor=woff2 --layout-features='' --no-hinting --desubroutinize --name-IDs='*' \
    --output-file=bedstead-3261-latin.woff2
  ```

- One weight, no italic. The skin turns off synthesised bold and italic (`font-synthesis: none`)
  rather than let the browser smear the dot grid.
- The glyphs sit on a 6 x 10 dot grid, so the smallest type on a back is floored at 10px: one
  screen pixel per dot.

## Palette

Black ground, paper and card; white ink. The pigments are the teletext primaries, pure, and pass
the 4.5:1 solve as they are: yellow, green, cyan and red take black text, blue takes white.
`orange` has no teletext equivalent and maps to magenta. Focus is cyan.

## The page

- **Rows.** A front is a 22-row grid; one row is `125cqw / 22` on a 4:5 card (the player is 5:7
  for its index). Everything snaps to rows, and `gap` is reset to `0 1ch` so the base card's
  gap does not add row space.
- **Page numbers** come from `data-format` and the card's own `.sk-no`: `P` + the format's digit +
  the number. Player P100 (the index page), liner P1xx, tape P2xx, listing P3xx, sleeve P4xx,
  cast P5xx, slide P6xx, polaroid P7xx, article P8xx. The ticket keeps its own front.
- **Mosaic.** The card's existing image, through an inline SVG filter (`data:` URL): a tiled
  flood plus `feMorphology` dilate snaps it to blocks, `feComponentTransfer` (discrete) cuts each
  channel to on or off, so every block lands on one of the eight colours. No images in the skin.
- **Fastext.** The card's own `.sk-siblings` links, laid out as the red, green and yellow keys.
  The fourth, cyan key is drawn empty: there is no fourth link to put on it.
- **Backs.** Black, with the header as a teletext row (a red turn-back key, the catalogue number in
  yellow, `2/2` in cyan). Pigment bands keep their solved `--on-field` text; headings are yellow,
  labels cyan, body white. Tints are replaced by a pigment or by blue, since teletext has no mixed
  colours.

## Limits

- The player's index lists deck numbers, not P-numbers: its `li` carry `data-no` but not
  `data-format`, so CSS cannot build the range. A `data-format` on each index `li` would fix it.
- The mosaic is a filter, so it costs a paint on each image; it is static (no animation).
- Content is only the existing markup. `P`, `1/2`, `2/2` and `P100` are the only strings CSS adds.
