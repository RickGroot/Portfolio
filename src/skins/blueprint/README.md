# blueprint

Every card is a drawing sheet: Prussian-blue stock, white line work, a double border with zone
references along the frame and a title block. Each kind of card is marked up in a second ink of its
own: the inner frame line, the zone marks, the title block and what to look at next. The player
card is the general arrangement, with the drawing index; each format names its drawing type in the
title block. The furniture has fixed labels of its own (Sheet, Dwg type, Date, "of", General
arrangement, Drawing index) and the zone letters and digits; every value next to them comes from the
card's own fields (`.sk-*`, `data-no`, `data-total`). CSS never invents a number or a fact.

## Sizes

Reading text never goes under 10px, except where the shared base already sets it smaller (the 9px
headings, labels and meta come from `card.css`, not from this skin). A test compares every text size
against the default skin at 320 and 1366 wide. The zone marks on the frame stay at about 6.6–8px:
they are drawing marks, hidden from assistive tech, not text to read.

## Drawing index

The index on the general arrangement ends on a whole row at every width. Its rows are grid tracks
one line high; the rows that do not fit fall into zero-high tracks and are clipped, so a row is
never cut through its glyphs. How many show depends on the width: 9 at 320, 11 at 390, 13 at 820,
10 from 1366 to 1920.

## Palette

The palette is inverted: `card` is the blue sheet and `ink` is the white line, so the base cascade
draws white on blue by itself. `ground` stays a pale drafting-table green.

The five pigments are second inks, not fields: amber (`yellow`), orange, redline (`red`), cyan
(`blue`) and pencil green (`green`). The build solves each one against the blue `card`, so each is
guaranteed at least 4.5:1 as text on the sheet (6.3:1 for redline up to 9.3:1 for amber). On the
card the skin reads the pigment as `--hue`, and the base's `--field` becomes the sheet with a 10%
trace of it, so the base never lays a bright block. The labels (`--dim`) mix the hue 60% into the
white-on-blue dim: 5.6:1 or better on the sheet and on that trace.

- `focus` is a red pencil (`#e0404a`): it must clear 3:1 on both the pale table and the dark sheet.
  The turnable corner is drawn in it on every card.
- `pencil` (`#ff8f8f`) is the red-pencil accent outside a card; on a card, `--pencil` is the card's
  own ink.
- `shade` is the deep blue used for shadows, where the base would use `ink`.

## Font

B612 Mono, Regular and Bold, version 1.008, by the B612 Project Authors (Airbus / PolarSys),
under the SIL Open Font License 1.1 (`public/fonts/OFL-B612Mono.txt`). Source:
<https://github.com/polarsys/b612>, files taken from <https://github.com/google/fonts/tree/main/ofl/b612mono>.

Subset with fonttools, Latin basics only (101 glyphs):

```bash
pyftsubset B612Mono-Regular.ttf --flavor=woff2 --no-hinting --desubroutinize \
  --layout-features='' --name-IDs='0,1,2,3,4,5,6' \
  --unicodes='U+0020-007E,U+00A0,U+00B7,U+2013,U+2014,U+2019' \
  --output-file=b612-mono-400-blueprint.woff2
```

(the same for Bold → `b612-mono-700-blueprint.woff2`). Sizes: 6,956 + 6,896 bytes = 13.5 KB.
Anything outside the subset (an accented name, a ♭) falls back to the system monospace.
