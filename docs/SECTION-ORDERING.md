# Custom section ordering

How the five body sections are reordered, and why it is built this way. Companion
to `state.sectionOrder` in `js/app.js`, the `renderResume()` parts map, the drag
grips in `index.html`, and `js/export-docx.js`.

---

## 1. What the user can do

Drag the grip (`⠿`) in any section card's header, or focus it and press **↑ / ↓**.
The resume preview reorders immediately. The order is saved with the resume and
applies to every template and to the Word export.

**Personal details is not reorderable.** It is the name and contact header, not a
body section, so it always renders first and has no grip.

---

## 2. The data model

```js
sectionOrder: ["summary", "experience", "education", "skills", "projects"]
```

- Five fixed keys, in the order they should render.
- Lives in `state` beside the content but **contains no content** — it is
  arrangement only.
- Saved by the existing autosave and carried by the JSON export, with no new
  storage key.
- `DEFAULT_SECTION_ORDER` is the constant, and a blank resume copies it.

### Repair, never reject

`sanitizeOrder()` runs on every load and guarantees all five sections survive:

1. Keep only known keys.
2. Drop duplicates.
3. Append any section the order is missing.

So a hand-edited or corrupt file cannot render a resume with a section missing. An
unknown key is discarded rather than throwing.

---

## 3. How the preview honours it

`renderResume()` builds a `parts` map — one HTML string per section — then joins
them in `state.sectionOrder`:

```js
const parts = {
  summary: section('Summary', …),
  experience: section('Experience', renderExperience(state.experience)),
  …
};
const orderedBody = (state.sectionOrder || DEFAULT_SECTION_ORDER)
  .map(function (key) { return parts[key] || ''; })
  .join('');
```

**No template holds a position.** The templates style `.res-section` blocks; they
never decide their order, so a new template inherits ordering for free.

---

## 4. The drag interaction

- Handlers are bound to the **grip button**, not the card. A drag therefore cannot
  start inside a form field, which is the usual way this feature goes wrong.
- `dragover` splits the target card at its midpoint and toggles `drop-before` /
  `drop-after`, so the caret shows where the drop lands.
- `drop` calls `preventDefault()` **and** `stopPropagation()` — otherwise the drop
  reaches the surrounding `<details>` and toggles the card open or closed.
- The keyboard path is the non-drag alternative and is equivalent: focus the grip,
  ↑ / ↓ moves one place, and focus stays on the grip so repeated presses work.

### `syncSectionOrderToDom()` — the focus trap

Moving cards with `appendChild()` **removes and re-inserts** the node, which blurs
anything focused inside it. A background re-sync could therefore steal focus from
a field being typed in. The function guards against this by:

1. Comparing the DOM order to the state first, and doing nothing when they match.
2. Restoring focus afterwards if it was inside the form.

Without (1) the guard still works but churns the DOM on every render.

---

## 5. Export behaviour

| Format | Order follows? | Why |
| --- | --- | --- |
| PDF / SVG / PNG | Yes, automatically | They measure the live DOM, which already renders in order |
| DOCX | Yes, explicitly | It re-authors from `state`, so it reads `sectionOrder` itself |

The Word export is the only one that needed code. Its five inline section blocks
became five builders run in order:

```js
var BUILDERS = { summary: pushSummary, experience: pushExperience, … };
var order = Array.isArray(state.sectionOrder) ? state.sectionOrder.slice() : [];
ORDER.forEach(function (key) { if (order.indexOf(key) === -1) order.push(key); });
order.forEach(function (key) { if (BUILDERS[key]) BUILDERS[key](); });
```

The outer `ORDER.forEach` is the same repair rule as `sanitizeOrder()`: a file
with no `sectionOrder` still exports every section, in the default order.

---

## 6. Testing

`tests/regression.spec.js` → `scrolling` and `editor` groups cover the preview
side; `tests/export.spec.js` → `section ordering in exports` reads the heading
order straight out of `word/document.xml`.

Two testing traps worth remembering:

- **Do not assert a flat list of `.res-item-title`.** Item titles legitimately move
  when their section moves. Compare as sets, or key the comparison per section.
- **Playwright's synthetic mouse does not start an HTML5 drag.** The drag tests
  dispatch real `DragEvent`s on the elements. The logic is verified; real touch
  devices are not, which is why the arrow keys are the documented path on phones.
