# Full-screen preview

The **Preview** button (or the `P` key) shows the resume at real A4 size in the
same window. Companion to `initPreview()` in `js/app.js`, `.preview-overlay` in
`index.html`, and the `1c. Preview overlay` block in `css/style.css`.

---

## 1. Why a layer, not a new window

`window.open` is blocked by default in most browsers, and it leaves the editor
behind. The overlay is a fixed layer inside the page, so:

- nothing is downloaded,
- no popup blocker is involved,
- the editor stays one keystroke away.

---

## 2. How the sheet is shown

On open, the overlay **copies** `#resume` rather than moving it:

```js
target.className = source.className;      // template class + paper view
target.style.cssText = source.style.cssText;  // inline design + accent
target.innerHTML = source.innerHTML;      // the rendered sections
```

Copying matters for two reasons:

1. The live preview is never disturbed, so closing the overlay cannot leave the
   sheet in a half-state.
2. The vector exporters measure `#resume` directly. Moving nodes would mean
   re-measuring; copying leaves their assumptions intact.

`zoom` is forced back to `1` on the copy, so it renders at **true A4 (794px)**
rather than the preview panel's responsive scale.

Because the copy carries inline style, the **design customization** tokens come
with it — the overlay always matches the sheet exactly.

---

## 3. Interaction

| Action | Result |
| --- | --- |
| Click **Preview** / press `P` | Opens, scrolled to the top |
| `Esc` | Closes |
| Click the ✕ | Closes |
| Click outside the dialog | Closes |
| **Download PDF** inside it | Closes, then runs the existing export |

- Focus moves into the overlay's scroll area on open, is **trapped** while open,
  and **returns** to whatever opened it on close.
- `P` stays inert while typing in an input, textarea, select or contenteditable.
- The dialog is capped at the viewport height; the sheet scrolls inside it.
- Below 560px it goes near-full-screen so the sheet gets the room.

---

## 4. Print safety

`.preview-overlay` is in the `@media print` hide-list. Without that, printing with
the preview open would emit the resume **twice**, since `hidden` only hides it
while closed. Verified: printing with the overlay open leaves exactly one resume
visible.

---

## 5. Testing

`tests/regression.spec.js` → `preview overlay` (4 tests):

1. It opens without navigating, without a second window, and without triggering a
   download — asserted against the URL, `context.pages()` and the download event.
2. The copied sheet measures exactly 794px wide, carries all five sections and the
   applicant's name.
3. It reflects a template switch and an in-progress edit made after load.
4. Esc, the ✕ and the backdrop all close it; focus returns to `#btn-preview`; the
   `preview-open` body class is removed.

Plus a print test proving one resume is emitted with the overlay open.

---

## 6. Limitation

This shows the app's own rendering, not the generated PDF file, so it demonstrates
layout and content rather than literal PDF page breaks. A multi-page resume scrolls
as one continuous sheet here; the downloaded PDF is what splits it into pages.
