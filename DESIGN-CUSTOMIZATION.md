# Design customization

How the **Design** panel works, why it is built the way it is, and what to watch
out for if you change it. This is the companion to the implementation in
`js/app.js` (`applyDesign`), `css/style.css` (§6 sheet typography) and
`js/export-docx.js`.

---

## 1. What it controls

| Group | Control | Range | Default | Affects |
| --- | --- | --- | --- | --- |
| Typography | Font | 7 system stacks | Template default | Whole sheet |
| Typography | Body size | 11–17 px | 13.5 | Every size on the sheet, proportionally |
| Typography | Heading size | 9–15 px | 11.5 | Section headings only |
| Colour | Palette | 7 presets | Blue `#2563eb` | The single `state.accent` |
| Colour | Accent picker | Any hex | `#2563eb` | Same value as the top-bar picker |
| Spacing | Line spacing | 1.2–1.9 | 1.55 | Global `line-height` |
| Spacing | Section spacing | 8–32 px | 18 | Gap between sections |
| Spacing | Content spacing | 4–24 px | 12 | Gap between items |
| Spacing | Page margin | 32–84 px | 54 | Sheet padding, all four sides |

**Reset design** returns every one of these — and the accent — to its default.

---

## 2. The one mechanism: inline custom properties

Everything is written as a custom property **on `#resume` itself**, next to the
accent that was already there:

```
--sheet-font             resolved font stack (absent = template default)
--sheet-scale            body size ÷ 13.5   (unitless, exactly 1 at default)
--sheet-heading-scale    heading size ÷ 11.5
--sheet-line             line-height
--sheet-pad              page margin
--sheet-section-gap      --sheet-item-gap
```

Inline is not a style preference, it is load-bearing:

1. **It updates on the next paint** — no re-render needed for a slider drag.
2. **It beats `@media print` and `.resume.sheet-export`.** Both blocks
   deliberately re-declare the sheet's spacing tokens so the printed and exported
   page uses a tighter rhythm than the screen. An inline property always wins, so
   a customized design reaches print and the exported file instead of silently
   reverting.
3. **The export clone is a `cloneNode`, which copies inline style**, so the
   vector exporters (PDF/SVG/PNG) pick the design up without any change to their
   code — they read computed style, and computed style now reflects the tokens.

---

## 3. Why the font-size scale is `calc(px * var(--sheet-scale))`

Each template hardcodes its own absolute sizes — Creative's name is 38px, Compact's
is 23px, and so on. **That difference *is* template identity**, so it must survive
customization.

The first attempt converted every size to `em`. That was wrong: `em` is relative to
the *parent*, so nested elements compounded by up to 6% (Creative's item meta came
out 11.07px instead of 11.00px). Multiplying each original literal px by a single
unitless scale cannot compound, and because the scale is exactly `1` at the
default, the untouched design stays **pixel-exact** — verified by byte-identical
PDF/SVG/PNG output.

Consequence worth knowing: the body-size control is a **scale over each template's
own base**, not an absolute measurement. Setting 15px gives exactly 15px on Modern,
Minimal and Classic (base 13.5px), but 15/13.5 of their own base on Creative
(13px → 14.44px) and Compact (12.5px → 13.89px). That is what keeps Compact
compact.

---

## 4. Why defaults are the *absence* of a token

`applyDesign()` only writes a property when it differs from the default. This
matters because `.sheet-export` sets `--sheet-pad: 12mm 14mm` and tighter gaps for
the exported file. Writing every token inline would override that rhythm even when
the user changed nothing, and the export would no longer match the previous
release. Leaving a token unset keeps the screen/print split exactly as it was.

Same reasoning for the font: `--sheet-font` is removed when the answer is
"Template default", so Classic keeps its serif and the other four keep the body
stack.

---

## 5. Data model

```js
design: {
  font: "template" | "sans" | "grotesk" | "serif" | "transitional" | "slab" | "mono",
  bodySize: 13.5,      // 11–17
  headingSize: 11.5,   // 9–15
  lineHeight: 1.55,    // 1.2–1.9
  sectionGap: 18,      // 8–32
  itemGap: 12,         // 4–24
  margin: 54          // 32–84
}
```

- Lives beside the content in the same `state` object, so the existing
  `localStorage` autosave and JSON export carry it with no new storage key.
- `normalizeDesign()` runs on every load: unknown font → default, out-of-range
  numbers clamped, missing block filled. **A save from before this feature has no
  `design` key at all and still loads** with the defaults.
- There is deliberately still only **one** accent in the data — `state.accent`.
  The palette buttons and the panel's colour input write that same value, so the
  app can never develop two competing accents.

---

## 6. Export behaviour, format by format

| Format | How the design reaches it | Code changed |
| --- | --- | --- |
| PDF / SVG / PNG | Clones `#resume`, copies inline style, reads computed style | **None** |
| DOCX | Re-authors from `state`, so it reads `state.design` explicitly | `js/export-docx.js` |

The Word export is the only one that needed work, because it is a semantic
re-author rather than a copy of the sheet. It maps:

- **Font** → a Word-safe single family (`serif` → Georgia, `mono` → Consolas, …).
- **Body size** → `w:sz`, scaled from Word's own 21 half-point (10.5pt) baseline.
- **Line spacing** → `w:line`, 240ths of a line, scaled from the 276 (1.15) baseline.
- **Page margin** → `w:pgMar` twips, scaled from the original 907 / 1020 twips.

Those baselines are Word's, not the sheet's, on purpose: Word's text metrics differ
from the browser's, so reusing the px values would have changed every existing
export. Scaling from the originals means the default reproduces the previous file
exactly and only a deliberate change moves it.

---

## 7. What customization does *not* do

- It cannot change the template's structure — columns, header treatment, rules and
  uppercase transforms are the template's identity and stay put.
- Heading size affects **section titles only**, not the name. The name scales with
  body size so Creative's oversized header stays oversized at every setting.
- Nothing is downloaded: all fonts are system stacks, so the app stays
  offline-capable and the vector exporters can resolve every family.

---

## 8. Testing

`tests/regression.spec.js` → `design customization` (6 tests): each control
updates the preview, the palette and top-bar pickers stay in step, settings survive
a reload, a pre-feature save loads, reset restores defaults, all five templates
accept the design while keeping their ratios, and section ordering is unaffected.

`tests/export.spec.js` → `design customization in exports` (3 tests): the Word file
carries font/size/line spacing/margins, SVG carries the accent and family while PNG
and PDF stay valid, and **the default design reproduces the exact pre-feature
hashes** for SVG, PNG and `word/styles.xml`.
