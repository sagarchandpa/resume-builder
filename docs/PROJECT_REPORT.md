# Project Report — Resume Builder

| | |
| --- | --- |
| **Project title** | Resume Builder — a browser-based resume generator with live A4 preview |
| **Technologies** | HTML5, CSS3, JavaScript (ES6), no runtime dependencies |
| **Type** | Front-end only; no backend, no database, no build step at runtime |
| **Author** | Sagar Chandpa |
| **Date** | 28 November 2026 |
| **Version** | 1.19 |
| **Repository** | `github.com/sagarchandpa/resume-builder` |

> **Scope of this revision.** This report reflects the v1.19 implementation.
> Source counts and the test result were checked against the files and the full
> Playwright run; planned work is labelled separately from delivered behavior.

---

## 1. Abstract

Writing a good resume is normally two jobs: writing the content, then fighting a
word processor to keep the formatting consistent. This project separates them. The
user enters details into a structured form; the application renders a print-ready
A4 resume instantly, and the layout cannot break because the user never edits the
document directly.

What began as a one-page generator has grown into a small but complete document
tool: six templates, four export formats, section ordering and visibility, rich
text with lists, photo support, a design panel for typography, colour and spacing,
and a full-screen preview. It remains a dependency-free static site — **10 JavaScript
modules, 4,559 lines of JS and 2,454 lines of CSS**, running from a plain folder on
disk, storing everything locally, with no framework, server or build step in the
shipped product.

---

## 2. Objectives

1. Build a working resume generator using only HTML, CSS and JavaScript, so the
   whole codebase stays readable to a student or a single developer.
2. Provide **instant visual feedback** — the resume updates as the user types, not
   after a "generate" click. That feedback must also be comfortable to look at: a
   white A4 sheet on a backlit screen is the brightest object in the interface, so
   the preview needs its own appearance controls that do not compromise the export.
3. Guarantee **consistent output**: multiple professional templates, one accent
   colour, identical structure everywhere.
4. Produce a **real A4 PDF** without a PDF library.
5. Persist work automatically so nothing is lost on an accidental refresh.
6. Keep the data portable — an export/import path that does not depend on this app
   surviving.
7. *(added during the project)* Give the user direct control over **what appears**
   (ordering, visibility) and **how it looks** (type, colour, spacing) without
   letting either break the document's structure.

---

## 3. Scope

### Included

- Personal details, professional summary, work experience, education, skills and
  projects sections, with unlimited entries in every repeatable section.
- **Six templates** — Modern, Minimal, Classic, Creative, Compact and Sidebar.
  Sidebar has a fixed two-column split and respects ordering and visibility within
  each column.
- **Design customization**: font stack (7 options), independent body and heading
  sizes, line spacing, section spacing, content spacing, page margin, 7 predefined
  palettes plus a custom accent colour, and a reset to defaults.
- **Section ordering** by drag handle or arrow keys, and **section visibility**
  (hide a section from the resume without deleting its content).
- **Rich text** in the four multiline fields: bold, italic, underline, bulleted
  lists and numbered lists, plus a per-entry switch to turn highlights into plain
  paragraphs instead of bullets.
- Light and dark interface themes; four paper presentations (White, Warm, Sepia,
  Night) for screen glare control, with the guarantee that none affects the export.
- Live A4 preview (794 × 1123 px at 96 dpi) with independent scrolling for the
  form and the preview, plus a full-screen preview overlay.
- **Four export formats** — PDF, Word (`.docx`), SVG and PNG — plus print/Save-as-PDF
  with a dedicated print stylesheet.
- Auto-save to `localStorage`, plus JSON export and import.
- Profile photo upload, client-side resize to 512px WebP, opt-in header avatar,
  and photo in the Sidebar rail. Photo data stays local and travels with resume
  JSON; DOCX remains text-only.
- Responsive layout down to phone width.

### Deliberately excluded

- User accounts, cloud storage, or sharing links.
- Multiple named resumes per browser.
- Additional template variations beyond the delivered Sidebar layout.
- AI-generated bullet points.
- Server-side PDF rendering or a vector-text PDF library.

Each requires a backend, or would multiply the code size without proving anything
the current build does not already demonstrate. Those still worth doing appear in
§10.

---

## 4. System design

### 4.1 Architecture

A single page with a one-way data flow:

```
   ┌──────────────┐  data-path /   ┌───────────────┐
   │  Form panel  │  data-index-   │  state object │
   │              │  field  ─────► │               │
   └──────────────┘                └───────┬───────┘
                                           │
        ┌──────────────────────────────────┼──────────────────────────┐
        │                                  │                          │
        ▼                                  ▼                          ▼
  renderResume() ──► #resume (A4)   localStorage              export modules
        │           applyDesign()    (debounced save)      PDF / DOCX / SVG / PNG
        │
        └──► export-core.js measures a CLONE of #resume, so every vector
             export is derived from what the user can see
```

Four consequences follow, and they are why this shape was chosen:

1. **No synchronisation bugs.** The preview is never edited directly; it is
   rebuilt from `state`. The form and the preview cannot disagree.
2. **The state is portable.** `state` is plain JSON, so saving, exporting,
   importing and the Word writer all consume the same object.
3. **Every input works the same way.** A field carrying `data-path` (or
   `data-index-field` inside a repeat card) needs no bespoke handler; one delegated
   listener on the form covers all of them, including cards added later.
4. **Presentation is separate from content.** Design tokens, section order and
   section visibility are stored beside the text but never mixed into it, so
   changing how a resume looks cannot corrupt what it says.

### 4.2 Rendering approach

Plain string composition: each `render*()` function returns an HTML string,
`renderResume()` concatenates the non-empty sections in `state.sectionOrder`,
skipping hidden ones, and assigns the result to `#resume.innerHTML`. For documents
of this size this is faster to write and easier to audit than a virtual DOM, and it
keeps the project framework-free.

The trade-off — rebuilding the node tree on each keystroke — is acceptable here:
the resume is a few hundred nodes and re-renders well under a frame. Editing always
happens in the form on the left, which is never re-rendered while typing, so caret
and selection are never disturbed.

### 4.3 Data model

```js
{
  template: 'classic',
  accent: '#2563eb',
  personal: { fullName, jobTitle, email, phone, location, website, links },
  photo: '',                     // validated image data URL
  summary: 'Intro text with **bold** and _italic_ markers',   // rich
  experience: [{
    role, company, location, start, end,
    summary: 'One line per highlight',                        // rich
    bullets: true                                             // per-entry switch
  }],
  education: [{ degree, school, location, start, end, details }],
  skills:    [{ category, items }],
  projects:  [{ name, tech, link, description }],

  sectionOrder:  ['summary', 'experience', 'education', 'skills', 'projects'],
  sectionHidden: [],            // keys only — never content
  design: {
    font: 'template',
    bodySize: 13.5,             // px, 11–17
    headingSize: 11.5,          // px, 9–15
    lineHeight: 1.55,           // 1.2–1.9
    sectionGap: 18,             // px, 8–32
    itemGap: 12,                // px, 4–24
    margin: 54,                 // px, 32–84
    showAvatar: false            // opt-in in full-width templates
  }
}
```

Decisions worth recording:

- **Highlights are one string, not an array.** Each line becomes one bullet. Storing
  an array would force the UI to manage a growing list of sub-inputs for no benefit,
  and it is what makes the per-entry `bullets` switch a single boolean.
- **Rich text is stored as markers, not HTML.** `**bold**`, `_italic_`,
  `__underline__`, `- ` and `1. ` are parsed at render time. Every save written
  before this feature is therefore already valid, and there is no HTML in storage to
  sanitise or migrate. See `docs/RICH-TEXT.md`.
- **`sectionHidden` holds keys, never content**, so hiding a section is structurally
  incapable of losing data. An absent key means "nothing hidden", which is what an
  older save means.
- **The design block is presentation, not content**, and is applied as inline custom
  properties on `#resume` so it reaches print and every export.
- **`paperView` is deliberately not part of the exported JSON** — a resume file
  describes content, never how someone's screen looks.
- **`normalize()` always runs on load.** Loaded data is merged over a blank resume
  and each block repaired, so a save from any earlier version still opens correctly.

### 4.4 Export pipeline

All four formats are produced in the browser with no dependency:

| Format | Method | Text selectable? |
| --- | --- | --- |
| **PDF** | Each A4 page is rasterised from the SVG geometry at high resolution and embedded as a JPEG in a minimal PDF 1.4 file | No |
| **Word** | A genuine OOXML package (ZIP + WordprocessingML) re-authored from `state`, with real headings, bold runs and list numbering | Yes |
| **SVG** | Real `<text>` elements serialised from the measured geometry | Yes (vector) |
| **PNG** | The same SVG rasterised at 192 dpi | No |

`export-core.js` measures **one offscreen clone of `#resume`** and produces shared
primitives. SVG, PNG and PDF all consume those primitives, so the three cannot
disagree with each other or with the preview. Word is the one exception: it
re-authors the document from `state` rather than copying the sheet, which is what
makes its text editable — and is why it is the only exporter with its own code
paths for lists and formatting.

`Download PDF` in the header is a separate path: it calls `window.print()`, which
the browser's print engine turns into a selectable-text A4 PDF. Three rules make it
work: the print stylesheet hides the entire UI, `@page { size: A4; margin: 0 }`
plus padding in `mm` gives predictable margins, and `print-color-adjust: exact` is
required or Chrome silently drops the accent bar.

---

## 5. Implementation summary

### 5.1 Project structure

```
resume-builder/
├── index.html              543   shell, form cards, design panel, preview chrome
├── css/style.css         2,454   tokens, themes, paper views, templates, print
├── js/                   4,559   ten modules (below)
├── tools/                  768   serve.py, build-preview.js, package-project.py
├── tests/                2,948   Playwright specs + helpers (dev only)
├── docs/                         fourteen documents + images/
├── README.md, CHANGELOG.md, UPDATE-CHANGELOG.md, LICENSE, downloads.html
└── playwright.config.js, package.json, .gitignore   (dev tooling only)
```

### 5.2 JavaScript modules and responsibilities

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `app.js` | 2,179 | State, renderers, event handling, persistence, theme, paper view, section ordering and visibility, photo handling, Sidebar layout and design panel |
| `export-core.js` | 748 | Measures an offscreen clone of `#resume`; owns pagination, shared geometry and SVG image primitives |
| `export-docx.js` | 724 | Builds the OOXML package: styles, numbering, document body, ZIP writer |
| `export-pdf.js` | 248 | Minimal PDF 1.4 writer, one embedded raster per page |
| `richtext.js` | 217 | Marker parser: escapes first, then emits a fixed tag set |
| `export-ui.js` | 122 | Wires the four format buttons; progress, success and error feedback |
| `export-png.js` | 122 | Rasterises each page at 192 dpi |
| `export-file.js` | 69 | One place that turns bytes into a download, with filename rules |
| `sample-data.js` | 72 | Sample resume data for "Load sample" — data only, no logic |
| `export-svg.js` | 38 | Serialises the primitives into a standalone SVG |

`app.js` is organised in numbered sections, in dependency order: constants → state
→ helpers → persistence → rendering → `applyDesign()` → form rendering → event
wiring (including section reordering, section visibility and the rich-text toolbar)
→ paper view → theme.

### 5.3 Notable implementation details

- **Delegated events.** Add, remove, checkboxes and rich-field input each use one
  listener on the form or `document`, so cards created at runtime need no rebinding.
- **Escaping at the boundary.** Every user value passes through `esc()` before
  insertion, and `richtext.js` escapes *before* matching markers. The app accepts
  imported JSON, so unescaped markup in a company name would break the page.
- **Debounced save.** `localStorage` writes are debounced (400 ms); writing on every
  keystroke causes measurable jank on slower machines.
- **Preview scaling** uses CSS `zoom`, not `transform: scale()`, because `zoom`
  shrinks the element's real layout box — a transform leaves a full-width gap below
  a visually smaller page. Print resets it.
- **Independent scrolling.** Only the form panel and the paper wrap scroll; the page
  itself is locked on desktop. This depends on `min-height: 0` on every nested flex
  container and `flex: 0 0 auto` on the cards.
- **Design tokens are written inline and only when non-default.** Inline custom
  properties beat both the print block and `.sheet-export`; writing every token at
  default would replace the deliberately tighter print rhythm. Leaving defaults
  unset is why an untouched design reproduces earlier releases byte for byte.
- **Section visibility removes sections rather than hiding them with CSS.** A section
  left in place would keep its `margin-top` and leave a gap; omission also means the
  exporters cannot pick it up.
- **Rich text markers, not `contenteditable`.** Formatting is applied with
  `setRangeText()`, which preserves native undo history and fires a native `input`
  event, so the existing save/render pipeline runs unchanged.

---

## 6. Testing

### 6.1 Method

Automated checks run in headless Chromium via Playwright against the real files,
served by `tools/serve.py`. Every export test drives the real button and inspects the
file that actually landed on disk — nothing asserts merely that "a button exists".
The DOCX package is unzipped with a small in-repo ZIP reader so its XML can be
asserted directly.

Configuration: `workers: 1`, `fullyParallel: false`, 60 s per test, Chromium at
1440 × 900, `acceptDownloads: true`.

### 6.2 Structure and current result

**127 tests across 2 files and 24 groups** — verified by running `npx playwright test`
during this revision: **127 passed in 5.5 minutes** on Chromium.

| File | Group | Tests |
| --- | --- | ---: |
| `regression.spec.js` | editor | 15 |
| | bullet switch | 6 |
| | rich text formatting | 9 |
| | section visibility | 9 |
| | design customization | 6 |
| | preview overlay | 4 |
| | scrolling | 6 |
| | print path | 2 |
| | header alignment | 10 |
| | photo and sidebar template | 11 |
| **subtotal** | | **78** |
| `export.spec.js` | export controls | 2 |
| | SVG export | 3 |
| | PNG export | 2 |
| | PDF export | 3 |
| | DOCX export | 3 |
| | multi-page handling | 2 |
| | bullet switch in exports | 2 |
| | rich text in exports | 6 |
| | section visibility in exports | 5 |
| | design customization in exports | 3 |
| | section ordering in exports | 1 |
| | empty and invalid data | 3 |
| | error handling | 2 |
| | header alignment in exports | 6 |
| | photo and sidebar in exports | 6 |
| **subtotal** | | **49** |
| **total** | | **127** |

What the tests actually establish, beyond "the UI responds":

- **Byte-identity for defaults.** With no markers, no hidden sections and the default
  design, SVG, PNG and every DOCX part match pinned hashes recorded before those
  features existed. Each new feature carries this guard, so regression in the default
  output would fail the suite.
- **Exports are inspected at the file level.** PDF page counts are parsed from the
  file; PNG dimensions are read from the IHDR; DOCX assertions read
  `word/document.xml` and `word/numbering.xml`.
- **Safety is asserted on the DOM, not a string.** `<script>` and `<img onerror>`
  typed into a field must not execute and must not produce a node.
- **Layout claims are measured.** Section gaps, card heights and text left edges are
  read from real bounding boxes — several genuine bugs were found this way (see §6.4).

### 6.3 Print and PDF verification

`Download PDF` was verified by generating a PDF and counting pages, not by eye. The
first run produced **two** pages because the projects section spilled over; that led
directly to the tighter print padding and rhythm now in place. The current suite
asserts a single A4 page for typical content and correct multi-page behaviour for
long resumes.

### 6.4 Defects found by the tests during development

Recorded because they are evidence the suite has teeth, and because each is the kind
of fault that reading the code would not have shown:

- **A `grid-area` on the wrong element.** The visibility toggle's two glyphs stacked
  as separate rows, pushing a collapsed card 8 px past its own height. Caught by an
  existing panel-geometry test.
- **Word emitted bullet dots when the sheet showed plain text.** The bullet style was
  applied to every block rather than by block type — only visible by unzipping the
  `.docx`.
- **Word received markup as literal text.** The first rich-text Word path re-scanned
  for asterisks after the parser had already converted them to tags.
- **A conditional numbering definition.** An always-present decimal list definition
  changed `word/numbering.xml` for resumes that had no numbered list, breaking byte
  identity.

### 6.5 Known gaps in testing

- **Chromium only.** Firefox and WebKit are not installed, so no claim is made about
  them.
- **No screen-reader testing.** The controls expose `aria-pressed`, `aria-label` and
  a state-changing label, but no assistive-technology pass was performed.
- **Touch devices are untested.** Drag-to-reorder has an equivalent keyboard path,
  which is the documented fallback.
- **Generated files are not opened in Microsoft Word or Acrobat.** Assertions are at
  the XML and file-structure level.

---

## 7. Results

Every objective in §2 is met:

- The application runs from a folder with no install, no build step and no network
  access.
- The preview updates live; six templates share one data model, with Sidebar
  providing a fixed two-column layout.
- Four export formats and print-to-PDF all produce valid files, and the three vector
  formats derive from the same measurement so they cannot drift apart.
- Refreshing, closing the tab or resetting loses nothing that was exported.
- Ordering, visibility and design customization all update the preview immediately,
  survive a reload, and are honoured by every export.

The shipped code is **7,556 lines** — 4,559 JS, 2,454 CSS and 543 HTML — across ten
modules, plus a dev-only test suite of 2,948 lines and 768 lines of tooling. It
remains readable end to end, which was an explicit objective.

---

## 8. Design decisions and trade-offs

| Decision | Alternative rejected | Why |
| --- | --- | --- |
| Vanilla JS, string rendering | React / Vue | Zero tooling; the whole app is auditable. String composition is fine at this scale. |
| `localStorage` | IndexedDB, backend | Simplest storage that survives a refresh; accounts would need a server and a reason. |
| Browser print for the header PDF | jsPDF / html2pdf | No dependency and real, selectable text. The raster PDF exists only for a one-click file download. |
| One measurement, four formats | A renderer per format | SVG, PNG and PDF cannot disagree because they share primitives; Word is separate only because editable text requires it. |
| Markers in a textarea for rich text | `contenteditable` WYSIWYG | Storing HTML would mean migrating every save, sanitising every paste and re-implementing selection. Markers keep the stored value a plain string. |
| Removing hidden sections | `display: none` | A section left in place keeps its margin and leaves a visible hole. |
| Keys in `sectionHidden` | A `visible` flag on each section | A flag would mean writing to the content array — the one thing visibility must never touch. |
| Design tokens written only when non-default | Writing all tokens inline | Preserves the deliberately tighter print/export rhythm, and keeps default output byte-identical. |
| `--sheet-scale` unitless multiplier | Converting sizes to `em` | `em` compounds through nesting; a unitless scale cannot, and it is exactly 1 at the default. |
| Inline theme script in `<head>` | Applying the theme in `app.js` | Only a pre-stylesheet script sets the attribute early enough to avoid a white flash. |
| Separate `--resume-accent` | One shared `--accent` | The resume's colour is content; the UI accent is chrome. Sharing one variable let a theme change alter the user's chosen colour. |
| Paper views affect the screen only | Letting the view reach the export | Tinting the artefact would make the resume indistinguishable from a design choice. |
| Versioned storage key | Migrating old saves | Cheaper; a format change is a one-line bump. |

---

## 9. Learning outcomes

- Structuring a UI around **one state object** removes an entire class of
  synchronisation bugs, and makes export, import and persistence nearly free.
- **Presentation belongs beside content, not inside it.** Storing order, visibility
  and design as separate blocks is what let six features ship without touching the
  saved text or breaking earlier saves.
- **Measure, do not eyeball.** Every defect in §6.4 was found by reading a real
  bounding box or unzipping a real file. Several "bugs" also turned out not to exist
  once measured — a numbered list that *looked* misaligned was pixel-aligned.
- Print CSS is its own discipline: `@page`, `print-color-adjust` and `break-inside`
  behave nothing like screen CSS, and the only reliable test is to generate a PDF and
  count pages.
- **Byte-identity is a maintenance tool, not just a test.** Pinning the default export
  hashes turned "looks fine" into a checkable claim, and repeatedly caught changes
  that would otherwise have altered output nobody asked to change.
- Delegated event handling pays for itself the moment content is generated
  dynamically.
- Escaping at the boundary is cheaper than auditing every render path.

---

## 10. Future work

**Architectural improvements worth making**

1. **Split `app.js` (2,179 lines).** It has grown three times its original size and
   now owns six distinct concerns. Extracting the design panel, section visibility
   and the rich-text toolbar into their own modules would match the exporter layout
   and make each independently testable.
2. **A shared PDF text layer.** The PDF is currently raster because that guarantees
   glyph fidelity with no font embedding. Embedding a subset and emitting a real text
   layer would make the one-click PDF selectable and machine-readable.
3. **Formal schema versioning.** `normalize()` repairs by tolerance rather than
   declaring a version; an explicit `schemaVersion` field with readers per version
   would make future migrations unambiguous.
4. **Test width.** Firefox and WebKit projects in the Playwright config, plus an
   automated accessibility pass (axe) and a screen-reader smoke test.

**Delivered from the previous backlog**

- Photo upload, opt-in avatar and one fixed Sidebar template (previous item 8) are
  delivered in v1.19. Further template variations are outside this release.

**Features deliberately deferred**

5. A third interface theme (pure-black OLED) — a new token block and a three-way
   cycle.
6. **Multiple named resumes** per browser, using IndexedDB.
7. **Share by URL** — encode state into the fragment.
8. **Exact pagination controls** — manual page breaks, rather than the browser's
   automatic choice.
9. **Tag-style skills input** so individual skills can be reordered.
10. **Per-entry visibility** (hide one job without hiding the whole section), and a
    resume-wide "no bullets" master switch.

---

## 11. Conclusion

The project set out to show that a genuinely useful document tool does not need a
framework, a server or a dependency tree. It needs a clear data model, a rendering
function that trusts that model, and a stylesheet that understands paper.

At v1.19 that claim has been tested more broadly than originally planned. The
application now includes six templates, ordering, visibility, design customization,
rich text, photo support and four export formats, without a runtime dependency or
breaking earlier saves. The suite has 127 checks; pinned output hashes, measured
geometry and inspected Word XML verify output rather than merely the presence of
controls.

---

## Appendix A — Running the project

```bash
# Simplest: open index.html in a browser.

# Recommended while developing (matches how a deployed site behaves):
python3 tools/serve.py            # → http://127.0.0.1:8000
npx serve .                       # any static server also works

# Optional single-file build:
node tools/build-preview.js       # → dist/resume-builder.html

# Automated tests (development only — the app itself has no dependencies):
npm install
npx playwright install chromium
npx playwright install-deps chromium
npm test
```

## Appendix B — Files submitted

```
resume-builder/
├── index.html
├── css/style.css
├── js/
│   ├── app.js                 state, rendering, events, persistence, panels
│   ├── richtext.js            marker parser and inline formatting
│   ├── sample-data.js
│   ├── export-core.js         measurement, pagination, shared primitives
│   ├── export-svg.js
│   ├── export-png.js
│   ├── export-pdf.js
│   ├── export-docx.js
│   ├── export-file.js
│   └── export-ui.js
├── tools/
│   ├── serve.py               dev server (no-cache, correct MIME types)
│   ├── build-preview.js       optional single-file bundler
│   └── package-project.py     Full Project ZIP builder
├── tests/
│   ├── regression.spec.js     78 tests
│   ├── export.spec.js         49 tests
│   └── helpers.js
├── docs/
│   ├── README.md              index of the documentation set
│   ├── DOCUMENTATION.md       data model, function reference, export pipeline
│   ├── DESIGN-CUSTOMIZATION.md
│   ├── SECTION-ORDERING.md
│   ├── SECTION-VISIBILITY.md
│   ├── RICH-TEXT.md
│   ├── SCROLLING.md
│   ├── PREVIEW.md
│   ├── DARK-MODE.md
│   ├── PAPER-VIEWS.md
│   ├── EXPORTS.md
│   ├── PHOTOS-AND-SIDEBAR.md
│   ├── PACKAGING.md
│   ├── PROJECT_REPORT.md      (this document)
│   └── images/                20 screenshots used by these documents
├── README.md                  front door
├── CHANGELOG.md               release history
├── UPDATE-CHANGELOG.md        generated per release ZIP
├── LICENSE                    MIT
└── downloads.html             download page for packaged releases
```

## Appendix C — Document map

| Document | Read it for |
| --- | --- |
| [`README.md`](../README.md) | what the app is, how to run it, screenshots |
| [`DOCUMENTATION.md`](DOCUMENTATION.md) | data model, function reference, export pipeline, extension guide |
| [`DESIGN-CUSTOMIZATION.md`](DESIGN-CUSTOMIZATION.md) | the design panel, sheet tokens, template ratios, Word mapping |
| [`PHOTOS-AND-SIDEBAR.md`](PHOTOS-AND-SIDEBAR.md) | photo validation, avatar and Sidebar rendering, exports and DOCX limits |
| [`SECTION-ORDERING.md`](SECTION-ORDERING.md) | `sectionOrder`, drag and keyboard reordering |
| [`SECTION-VISIBILITY.md`](SECTION-VISIBILITY.md) | `sectionHidden`, the eye toggles, removal vs hiding |
| [`RICH-TEXT.md`](RICH-TEXT.md) | markers, the parser, the safety property, bullet switches |
| [`SCROLLING.md`](SCROLLING.md) | the viewport shell, scroll boundaries, scrollbar styling |
| [`PREVIEW.md`](PREVIEW.md) | the full-screen preview overlay |
| [`DARK-MODE.md`](DARK-MODE.md) | the interface theme |
| [`PAPER-VIEWS.md`](PAPER-VIEWS.md) | paper views and the export guarantee |
| [`EXPORTS.md`](EXPORTS.md) | the four export formats and their limits |
| [`PACKAGING.md`](PACKAGING.md) | the Full Project ZIP contract |
| [`CHANGELOG.md`](../CHANGELOG.md) | release history |
