# teletekst

Every card is a teletext page in its family's colour: a black header row with the page number and
a blinking cursor, a double-height title, a block-mosaic picture and the four coloured keys along
the bottom. Turning a card swaps subpage 1/2 for 2/2 (`flip: "swap"`), and the back paints in
from the top in twelve steps. No rule, no shadow, no lean toward the mouse (`--tilt: 0`).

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

Black ground and paper, white card, black ink. The pigments are the teletext primaries, pure, and
pass the 4.5:1 solve as they are: yellow, green, cyan, magenta and red take black text, blue takes
white. `orange` has no teletext equivalent and maps to magenta. Focus is red, which clears 3:1 on
both the black ground and the white card. The switcher sits on black: `bar-ink` is white, the
chips are blue with white text and the chosen one yellow with black.

## The page

- **Family pages.** A front is filled with its family's colour: cyan by default, yellow for
  `C`, green for `W`, magenta for `M` (`data-family`). The text on it is black. The header row
  is black with white text and the family's name in its own colour, so on the table it reads as a
  strip above the page. The skin keeps its own `--tt-fam`, because `Card.astro` already sets
  `--fam` inline.
- **Rows.** One row is `5cqw`, so a front is twenty rows wide; spacing is in fractions of a row.
  The base card's `gap` is reset to `0` so it does not add row space. Most cards are square; a
  polaroid, a sleeve and the liner are 4:5, and the player is 5:7 for its index. The liner's back
  is the one that scrolls, as the shared remote test expects (Down scrolls it before leaving the
  card); every other back fits from 320px up.
- **Page numbers** come from `data-format` and the card's own `.sk-no`: `P` + the format's digit +
  the number. Player P100 (the index page), liner P1xx, tape P2xx, listing P3xx, sleeve P4xx,
  cast P5xx, slide P6xx, polaroid P7xx, article P8xx. The ticket keeps its own front.
- **Cursor.** A block after the page number blinks once a second (`steps(1)`), so the page looks
  live on a phone too, where nothing follows a pointer. It pauses offscreen with the rest of the
  card and is static under reduced motion or Pause motion.
- **Entrance.** The first time a card is on screen (`.slot.is-seen`) its front loads row by row,
  top down in twenty steps, one per row. No delay, so no fill mode. On a skin switch it plays once
  more. It is a growing mask, not the back's clip: a clip also takes the turn button out of hit
  testing, so a tap in that half second would be lost. With the mask, a tap during the entrance
  turns the card. The mask cuts at the face's edge, which every face's `overflow: hidden` does
  already, and the focus ring is the slot's crop marks outside the face, so it shows in full. The
  ticket is left out: its stub, the stub's focus ring and the torn stub reach past its face.
- **Press.** A finger on a front gets the shared lift and gloss (`.slot.is-pressed`). The skin has
  no pressed twin: its one card-level hover rule only lifts the mosaic (below), and a finger has
  no hover. `.go:hover` is a link's own hover.
- **Mosaic.** The card's existing image, through an inline SVG filter (`data:` URL): a light blur
  and gamma, then a tiled flood plus `feMorphology` dilate takes one sample per 4 x 4 block, and
  `feComponentTransfer` (discrete) cuts each channel to three levels. That gives 27 colours, enough
  to keep a photo or a screenshot recognisable while it still reads as blocks. No images in the
  skin. Pictures have square corners, the shared slide window's included.
- **The picture itself.** A mouse resting on a card (`(hover: hover) and (pointer: fine)`), or
  keyboard focus on its turn button, drops the filter so that card shows its real picture; the
  others stay mosaic. The swap waits 0.15 s for the mouse to rest, so passing over the table does
  not flicker; leaving restores the mosaic at once. A filter cannot be blended, so it is a swap,
  and under reduced motion it has no delay. Only the picture changes: the `.turn` button stays on
  top and takes the press.
- **The picture on a touch screen.** A finger has no hover (`(hover: none)`), so there the card
  in the middle third of its pass through the screen shows its real picture, and the mosaic
  returns as it scrolls on: one project at a time at 390px. It is a scroll-driven animation of the
  filter in discrete steps (`view-timeline` on the slot, `animation-range: cover`). The timeline
  is named on `.slot` because the face's `overflow: hidden` would make the face the picture's
  scroller for `view()`. Under reduced motion the shared rule stops all animation, so the page
  stays mosaic; so does a browser without scroll timelines (Firefox today). Keyboard focus still
  shows the picture in both cases.
- **Fastext.** The card's own `.sk-siblings` links, laid out as the red, green and yellow keys,
  each with a black edge so a key in the page's own colour still shows. A label wraps to three
  lines before it is cut. The fourth, cyan key is a narrow empty block: there is no fourth link to
  put on it, so it gives its width to the other three. On a clipping the keys are article titles,
  too long for a third of the row, so each takes a full-width row of up to two lines and the cyan
  key runs down beside them. Key labels are floored at 10px, like the backs.
- **Index.** On the player's page, a title too long for its row ends in an ellipsis before the
  page number.
- **Text pages.** A clipping has no picture, so its summary takes the space between the title (up
  to three lines) and the keys, at 1.3 rows a line. It shows as many whole lines as fit there,
  three or four on these pages (`round(down, 100%, line-height)` on its `max-height`), so a long
  one is cut cleanly rather than running into the keys. A cut summary ends in a continuation mark,
  three mosaic blocks at the foot of its last line; a cover that follows the last word hides the
  mark when the text ends in the box. Under forced colours the mark and its cover are drawn in the
  system's text and background colours, so the mark stays. A browser without `round()` keeps the
  summary to two lines instead: three fit only where glyphs keep their fractional width, and a
  platform that rounds each one to a whole pixel (Linux at 1x) wraps the keys to another row.
  On the narrowest cards the cover back gives up its gaps for the same reason, since vamp's
  highlights take two lines each there. How I work
  prints its three lines in double height, like a title, spread evenly down the page and balanced
  so no word sits alone; the shared ruled lines and fixed row height are off, since they would cut
  the double-height descenders.
- **Backs.** White, with the header as a teletext row in the family's colour (a black turn-back
  key, the catalogue number, `2/2`). Headings and labels are blue, body black. Pigment bands keep
  their solved `--on-field` text. Under 340px of card the back's body lines tighten to 1.15, since
  the text there sits on its 10px floor. How I work names each principle in blue at the size of
  its text, never smaller.
- **Short backs.** A polaroid, tape or listing back holds little, so its text is set larger and the
  page ends in a band of mosaic blocks in the family's colour. On a polaroid, which holds two or
  three lines, the band takes the free space: two rows of checker at the foot, then blocks
  thinning out row by row above it, a teletext fade. The tape puts each label above its value.
  Vamp's credits are one column and its note sits flush; a highlight that wraps hangs under its
  text, not under the `+`. A slide's label is a black teletext row, label and value on one
  baseline. In the track record the smaller years share the names' baseline. Back paragraphs and
  list items use `text-wrap: pretty` against a lone last word.

## Limits

- The player's index lists deck numbers, not P-numbers: its `li` carry `data-no` but not
  `data-format`, so CSS cannot build the range. A `data-format` on each index `li` would fix it.
- The mosaic is a filter, so it costs a paint on each image; it is static (no animation).
- A dark source image stays dark: the filter keeps the picture's own light.
- Content is only the existing markup. `P`, `1/2`, `2/2` and `P100` are the only strings CSS adds.
