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
| Typography | Header alignment | Template / Center | Template | Name, job title and contact line only |
| Typography | Header photo | Off / On | Off | Circular avatar in the five full-width templates; Sidebar always shows its rail photo |
| Colour | Palette | 7 presets | Blue `#2563eb` | The single `state.accent` |
| Colour | Accent picker | Any hex | `#2563eb` | Same value as the top-bar picker |
| Spacing | Line spacing | 1.2–1.9 | 1.55 | Global `line-height` |
| Spacing | Section spacing | 8–32 px | 18 | Gap between sections |
| Spacing | Content spacing | 4–24 px | 12 | Gap between items |
| Spacing | Page margin | 32–84 px | 54 | Sheet padding, all four sides |

**Reset design** returns every one of these — and the accent — to its default.

### Header alignment is the exception

Header alignment is not a font, a colour or a spacing value, so it does not map
onto a custom property: the override has to beat
`.template-classic .res-header { text-align: center }`, and it has to re-flow
Compact's flex header rather than just re-align text inside it. It is written as
a **class on `#resume`** instead. Nothing else about the panel changes, and the
class is toggled on every render so it can never go stale.

`"template"` is the default and means "leave the header as the template draws
it" — which is exactly what the app did before this control existed. Classic
centres; the other four are left. Only `"center"` is an override. That keeps an
untouched resume pixel-identical, and it is why the exports of a default resume
are byte-for-byte unchanged.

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
  margin: 54,         // 32–84
  headerAlign: "template" | "center",
  showAvatar: false    // strict boolean; the Sidebar rail ignores this switch
}
```

- Lives beside the content in the same `state` object, so the existing
  `localStorage` autosave and JSON export carry it with no new storage key.
- `normalizeDesign()` runs on every load: unknown font → default, out-of-range
  numbers clamped, missing block filled. `showAvatar` is enabled only by the literal
  boolean `true`. **A save from before this feature has no `design` key and still
  loads** with the defaults. The photo itself is `state.photo`, separate from design
  settings; details are in [`PHOTOS-AND-SIDEBAR.md`](PHOTOS-AND-SIDEBAR.md).
- There is deliberately still only **one** accent in the data — `state.accent`.
  The palette buttons and the panel's colour input write that same value, so the
  app can never develop two competing accents.

---

## 6. Export behaviour, format by format

| Format | How the design reaches it | Code changed |
| --- | --- | --- |
| PDF / SVG / PNG | Clones `#resume`, copies inline style, reads computed style | **None** |
| DOCX | Re-authors from `state`, so it reads `state.design` explicitly | `js/export-docx.js` |
| Browser print | The same `#resume` element, so the class is already on it | **None** |

Header alignment rides on the same three paths without any exporter work beyond
Word, because `cloneNode` copies the class and `export-core.js` already centres a
line from the computed `text-align` it measures. DOCX has no stylesheet to
inherit from, so the choice arrives as an explicit `w:jc` on the **Name, Role and
Contact paragraphs only**, and only when centring is on. Section-heading and body
paragraphs are never given one, which is what keeps Classic's centred headings
from being disturbed.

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

### Header alignment (v1.18)

`tests/regression.spec.js` → `header alignment` (10 tests): the control exists in the
panel with Left pressed by default; Center moves the name, job title and contact
line onto the sheet's centre line; switching back restores the original geometry
exactly; section headings and body text never move; the choice survives a reload; all
five templates centre correctly, with Classic reported as centred even in its
template state; a save with no `headerAlign` and a save with a junk value both fall
back to template alignment; switching alignment leaves every other field of the
stored resume untouched; and Reset design returns the header to the template.

`tests/export.spec.js` → `header alignment in exports` (6 tests): the SVG moves the
header text but not the section headings; DOCX emits exactly three `w:jc center`
properties, on Name, Role and Contact, and none on SectionHeading; PDF and PNG stay
valid and single-page in both alignments; **the default export still matches the
pinned SVG, PNG and DOCX hashes**; and centring survives exporting all four formats.

Geometry is measured with a `Range` over the element's contents, never with
`getBoundingClientRect` on the element: the header boxes are full-width, so their
rectangles sit in the same place whichever way the text inside is aligned and would
pass a broken implementation. Photo and Sidebar behavior are covered separately in
[`PHOTOS-AND-SIDEBAR.md`](PHOTOS-AND-SIDEBAR.md).
