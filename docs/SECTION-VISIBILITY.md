# Section visibility

Hide any section from the resume without deleting a word of it. Companion to
`state.sectionHidden` in `js/app.js`, the eye buttons in `index.html`, the
`Section visibility` block in `css/style.css`, and `js/export-docx.js`.

---

## 1. What the user can do

Click the **eye** in a section card's header to hide that section. It disappears
from the preview and from every export, and comes back — with all of its content —
the moment you click the eye again.

The card itself stays exactly where it was in the editor: same position, same open
or closed state, every field still editable.

---

## 2. The data model

```js
sectionHidden: []          // e.g. ['education', 'projects']
```

That is the whole feature. Three properties matter:

- **Keys only, never content.** Hiding `experience` puts the string `'experience'`
  in a list. The entries stay in `state.experience` untouched, so the feature is
  structurally incapable of losing data.
- **Empty means everything visible**, which is also what a save from before this
  feature means when it has no such key. No migration is needed and old saves load
  exactly as they did.
- **Separate from `sectionOrder`.** The two lists are independent, which is what
  keeps a hidden section's position intact (§4).

`normalize()` runs `sanitizeHidden()` on every load, which keeps only known keys and
drops duplicates — the same repair rule `sanitizeOrder()` already applies, so a
hand-edited file cannot smuggle in an unknown section name.

### Why a list of hidden keys, and not a `visible: true` flag per section

A flag would have to live on `state.experience` — the content array. That is exactly
the line the feature is not allowed to cross, and it would also mean writing a
default into every existing save. A separate list is additive: absent, it means
"nothing hidden".

---

## 3. The editor

- **One `<button>` per section header**, beside the existing drag grip. It carries
  `aria-pressed` and a label that states the next action ("Hide Projects" /
  "Show Projects"), plus an open or struck-through eye.
- **A hidden card is dimmed, not disabled**: header text at 55% opacity, a dashed
  left edge, a small `HIDDEN` badge, and a background tint. The body keeps full
  contrast because it is still meant to be edited.
- **Content, open/closed state and field values are all preserved** — nothing is
  re-rendered or reset by hiding.

### The click must not reach the `<summary>`

The card header is a `<summary>`, so any click inside it toggles the `<details>`
open or closed. Hiding a section would then also collapse its card, which is the
obvious way this feature goes wrong. The toggle therefore calls
`preventDefault()` **and** `stopPropagation()`, and swallows `keydown` from the
summary's own keyboard handling (Space and Enter are still handled by the browser for
a real `<button>`).

That is the same trap the drag grip deals with, solved the same way.

### The two glyphs share one grid cell

Both eyes are in the DOM and swapped with `opacity`, so the button never changes
size and the header never shifts when a section is hidden.

**This cost one real bug.** The first version put `grid-area: 1 / 1` on the `<svg>`,
but the grid children are the two `<span>` wrappers, so they stacked as two rows.
The button then reported 45px of content inside a 24px box and pushed its card's
overflow 8px past the card height — which the existing
`cards are never squashed by the panel` test caught. The fix puts `grid-area` on the
spans and leaves the svg as a plain 16px block.

---

## 4. Ordering compatibility

`state.sectionOrder` is **never written** by this feature. `renderResume()` already
walks `sectionOrder` and pulls each part from a `parts` map; visibility only decides
whether a part is emitted:

```js
const orderedBody = (state.sectionOrder || DEFAULT_SECTION_ORDER)
  .filter(function (key) { return !isHidden(key); })
  .map(function (key) { return parts[key] || ''; })
  .join('');
```

So a hidden section keeps its index. Showing it again emits it at the same place,
which is asserted end to end in both the preview and the Word export. Dragging
still writes `sectionOrder` exactly as before, and hiding a section does not stop
any other section from being dragged.

---

## 5. Why removal, not `display: none`

`.res-section` carries `margin-top: var(--sheet-section-gap)`. A section left in the
DOM with `display: none` or `visibility: hidden` would keep that margin and leave a
hole in the page — the exact "unwanted empty space" failure. Filtering the section
out means no element, no margin, no gap.

It also settles the exports: the PDF, SVG and PNG writers measure a **clone of
`#resume`**, so a section that is not in the preview cannot reach them.

Verified by measuring the vertical gap between consecutive sections before and
after hiding one: `[18, 18, 18, 18]` becomes `[18, 18, 18]`.

---

## 6. Empty sections

Unchanged from before this feature: a section with no content renders nothing,
because the `section()` helper returns `''` for empty inner content. Hiding an empty
section therefore changes nothing visually, and showing one does not add an empty
heading. No placeholder is drawn, by explicit decision.

---

## 7. Exports

| Format | How visibility reaches it | Code changed |
| --- | --- | --- |
| PDF / SVG / PNG | Clone of `#resume`, which no longer contains hidden sections | **None** |
| DOCX | Re-authored from `state`, so it skips hidden keys explicitly | `js/export-docx.js` |

The Word writer's order loop gained one guard:

```js
var hidden = Array.isArray(state.sectionHidden) ? state.sectionHidden : [];
order.forEach(function (key) {
  if (hidden.indexOf(key) !== -1) return;
  if (BUILDERS[key]) BUILDERS[key]();
});
```

**Hiding everything still produces a valid document.** The header block (name, role,
contact) is always pushed, so an all-hidden resume exports as a header-only page
rather than failing. The `Nothing to export` guard is now unreachable in practice,
and says so in a comment.

---

## 8. Testing

`tests/regression.spec.js` → `section visibility` (9 tests): each section hides and
restores independently; a hidden section stays editable and an edit made while
invisible appears once shown; the eye never opens or closes its card; no residual
gap; a hidden section returns to its configured position and `sectionOrder` is
provably untouched; dragging still works while something is hidden; settings
survive a reload and a pre-feature save loads fully visible; all five templates
honour visibility; and hiding changes neither ordering, content nor the design
block.

`tests/export.spec.js` → `section visibility in exports` (5 tests): Word drops the
heading and body of a hidden section; SVG drops it while PDF and PNG stay valid;
hiding every section still exports the header; a hidden section returns to its place
in the exported order; and **nothing hidden reproduces the pinned pre-feature
hashes** for SVG, PNG and `word/document.xml`.

Three testing traps, all hit while writing these:

- **Section titles are uppercased by CSS**, and the vector exporters serialise
  computed style, so the SVG contains `>EXPERIENCE<`, never `Experience`.
- **The applicant's role is also printed in the personal header**, so it can be
  a false positive when asserting Experience is gone — assert on text unique to
  the experience body (such as the employer name) instead.
- **Saving is debounced**, so any assertion that reads `localStorage` straight after
  an interaction must poll.

---

## 9. Limits

- **Whole sections only.** There is no per-entry visibility; hiding a single job
  would need a second toggle on every repeat row.
- **Personal details is not toggleable.** It is the name and contact header rather
  than a body section, so it has no eye — hiding it would leave a blank page.
- Visibility is **presentation, not content**, so it travels in the saved data and
  the JSON export. A file imported from another copy carries its hidden list with
  it; importing a file with no such key shows everything.
- Not tested with a screen reader. The toggle exposes `aria-pressed` and a
  state-changing label, but no announcement of the preview change was verified.
