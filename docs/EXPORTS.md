# EXPORTS.md

How the four export formats work, what they guarantee, and what they don't.

---

## 1. What you get

| Button | Produces | Good for |
| --- | --- | --- |
| **PDF** | `resume-name-YYYYMMDD-HHmmss.pdf` | Sending a fixed-layout copy. Multi-page when the resume is long. |
| **Word** | `.docx` | Editing in Word, LibreOffice or Google Docs. |
| **SVG** | `.svg` | Infinite zoom, print shops, vector tools, editing the artwork. |
| **PNG** | `.png` at 192 dpi (one file per page) | Quick sharing, previews, pasting into slide decks. |

There is also the existing **Download PDF** button in the header, which opens the
browser's print dialog. That route produces a *vector* PDF with selectable,
searchable text — it is the one to use when the text layer matters (ATS
parsers, copy/paste, accessibility). The **PDF** button in the export row is the
one-click path that downloads immediately.

---

## 2. How it works

```
                    ┌──────────────────────────┐
   state ─────────▶ │ renderResume()  (app.js) │ ─────▶ #resume (the A4 sheet)
                    └──────────────────────────┘              │
                                                                │
                    ┌───────────────────────────────────────────┘
                    ▼
        export-core.js   measures an offscreen CLONE of #resume
                         → a list of primitives: text / rect / line / circle
                         → paginated into A4 pages at safe cut points
                    │
      ┌─────────────┼──────────────┬─────────────────┐
      ▼             ▼              ▼                 ▼
  export-svg.js  export-png.js  export-pdf.js   export-docx.js
  (serialise)    (rasterise)    (wrap in PDF)   (re-author as OOXML)
```

**One geometry source.** SVG, PNG and PDF all read the same measured primitive
list, so they cannot disagree with each other or with the preview.

**Measurement is offscreen and isolated.** `export-core.js` clones `#resume`
into a container positioned at `left:-100000px`, forces A4 width, strips the
screen-only paper-view class (`view-warm`, `view-night`, …) and applies the
printed sheet rhythm. Exports are therefore always true white paper at real A4
size, regardless of the user's theme, zoom or paper view.

**Word is the exception.** A `.docx` has its own layout engine, so a vector
snapshot would be pixel-faithful but useless to edit. `export-docx.js` reads the
same `state` object and re-authors it as WordprocessingML paragraphs, character
runs and list numbering. It is intentionally not measured.

### Pagination

Content taller than one A4 sheet is cut only at a **safe boundary**: the edge of
a leaf block, in the gap between blocks, and never through the vertical extent
of a text line. A page break can therefore never slice a line's glyphs or split
a heading from its row. If no safe cut exists, the paginator falls back to the
plain page height rather than refusing to export.

---

## 3. File inventory

| File | Role |
| --- | --- |
| `js/export-core.js` | Geometry: measure the clone, build primitives, paginate, serialise to SVG. |
| `js/export-file.js` | Filename rules, Blob download, object-URL cleanup. |
| `js/export-svg.js` | SVG download. |
| `js/export-png.js` | Rasterise pages to PNG at a chosen scale. |
| `js/export-pdf.js` | Minimal PDF writer (JPEG pages inside a PDF 1.4 container). |
| `js/export-docx.js` | OOXML writer plus a minimal ZIP implementation (CRC-32, stored entries). |
| `js/export-ui.js` | The export buttons: progress, success, error reporting. |

No dependencies. No build step. No server.

---

## 4. Tests

```bash
npm install        # dev-only: @playwright/test
npm test           # 31 tests, real Chromium, real downloaded files
```

The app itself still has **zero** runtime dependencies — `package.json` exists
only to run the tests, and `node_modules/` is git-ignored. Opening
`index.html` needs nothing.

The suite checks the actual bytes that land on disk: PNG/PDF magic numbers, page
counts, SVG XML validity, DOCX OOXML parts, and that no exported file is blank.

---

## 5. Known limitations

- **The one-click PDF has an image text layer.** Its pages are high-resolution
  JPEGs inside a real PDF, so text is not selectable or searchable. Use the
  header's print route when the text layer matters. This was a deliberate
  trade-off: it is the only way to guarantee a downloaded PDF looks exactly like
  the preview with no library and no server.
- **PDF file size.** Roughly 400 KB for a one-page resume at 192 dpi, against
  ~10 KB for the vector SVG. Raising `DEFAULT_SCALE` in `export-pdf.js` improves
  print quality at the cost of size.
- **PNG resolution is fixed at 2× (192 dpi).** Sharp on screen and for home
  printing; a commercial print shop may prefer the SVG or the print-dialog PDF.
- **Fonts are not embedded.** SVG and PNG reference the platform's own font
  stack, so a machine without those fonts will substitute. PDF is unaffected
  because it is rasterised here.
- **Very long resumes** are capped at 20 pages; beyond that the export refuses
  with a clear message rather than freezing the tab.
- **Chromium only in CI.** Firefox and Safari are not covered by the automated
  suite.
- **`dist/resume-builder.html` is generated** and git-ignored; rebuild it with
  `node tools/build-preview.js` after changing any script.
