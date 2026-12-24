# Resume Builder

A resume builder that runs entirely in the browser. You fill in a form on the
left and a print-ready A4 resume updates live on the right. No backend, no build
step, no runtime dependencies — plain **HTML, CSS and vanilla JavaScript**.

![Resume Builder — dark interface with the current sample and live preview](docs/images/screenshot-dark.png)

![Resume Builder — light mode with the current sample resume and live preview](docs/images/screenshot.png)

The Load sample data shown here uses the user-provided 416-character professional
summary and lists **B.Tech in Computer Engineering — RK University, Rajkot, Gujarat,
India**. The paired dark-mode screenshot above reflects the same current sample.

The header groups the product identity, document settings and application
actions into three distinct areas:

| Light | Dark |
| --- | --- |
| ![Header, light](docs/images/header-light.png) | ![Header, dark](docs/images/header-dark.png) |

The brand mark is an inline SVG document sheet with a folded corner — vector, no
external assets, legible from 30px up. `Download PDF` is the primary action;
Reset is deliberately the quietest control and still asks for confirmation.
Below 1020px the settings and actions wrap onto their own rows, and below 560px
`Download PDF` becomes a full-width button so nothing is clipped.

---

## Features

### Existing functionality

- **Live resume preview** — every keystroke re-renders the A4 sheet instantly.
  There is no "generate" step.
- **Six templates, switchable any time without losing content.** Pick one from
  the dropdown, or open the collapsed **Template** strip above the sheet and
  click a card. The expanded gallery scrolls internally when it is taller than
  the available viewport, so every template remains reachable. Choices include
  **Modern Professional**, **Minimal / Clean**,
  **Traditional / Corporate**, **Creative / Designer**, **Compact**, or the new
  **Sidebar**. Sidebar puts the photo, identity, contact details, Skills and
  Education in a fixed rail; Summary, Experience and Projects occupy the main
  column. Section order still applies within each column, and hidden sections are
  omitted. The other five templates retain their existing layouts. All six use
  the same resume data and follow the selected template in the export formats.
- **Bold, italic, underline and lists** — a compact toolbar follows the field you
  are editing and writes Markdown-style markers, so **bold**, _italic_,
  __underline__, bullets and numbered lists all appear in the preview and in every
  export while the stored resume stays plain text. Each job entry also carries a
  **Show highlights as bullet points** switch, so one role can list points and
  another can read as prose. Details in [`docs/RICH-TEXT.md`](docs/RICH-TEXT.md).
- **Hide any section** — the eye in a section header takes that section off the
  resume without touching its content. The card stays in the editor, dimmed but
  fully editable, and one click brings it back to its original position. Hidden
  sections are left out of the preview and of all four exports, with no gap left
  behind. Details in [`docs/SECTION-VISIBILITY.md`](docs/SECTION-VISIBILITY.md).
- **Reorderable sections** — drag the grip in a section header, or focus it and
  press ↑ / ↓, to arrange Summary, Experience, Education, Skills and Projects in any
  order. The order is stored with the resume, applies to every template, and carries
  through to the Word export. Personal details stays pinned at the top.
  Details in [`SECTION-ORDERING.md`](docs/SECTION-ORDERING.md).
- **Custom accent colours** — a colour picker drives the template's highlight
  colour. The choice is stored with the resume, not with the interface theme.
- **Profile photo** — upload a PNG, JPEG or WebP in Personal details. It is
  downscaled to 512 pixels and stored locally in the resume; choose whether it
  appears in a full-width header, or use the fixed photo rail in Sidebar. The
  sample resume includes the project owner's approved photo. Word exports stay
  text-only. See [`PHOTOS-AND-SIDEBAR.md`](docs/PHOTOS-AND-SIDEBAR.md).
- **Repeatable sections** — add or remove any number of work experience,
  education, skill groups and projects. Each entry can be deleted individually.
- **Design customization** — a **Design** panel with font, body and heading size,
  seven professional palettes plus any custom accent, line spacing, section and
  content spacing, page margin, **header alignment**, and an opt-in **Header photo**
  switch. Photos are off by default in the five full-width templates; Sidebar always
  shows its rail photo. Settings save with the resume and reach the supported
  exports. **Reset design** puts the design settings back. See
  [`DESIGN-CUSTOMIZATION.md`](docs/DESIGN-CUSTOMIZATION.md).
- **Full-screen preview** — a **Preview** button (or the `P` key) opens the resume at
  real A4 size over the current window, with no new tab and no popup. Esc, the ✕ or
  a click outside closes it; there is a Download PDF button inside it too.
  Details in [`PREVIEW.md`](docs/PREVIEW.md).
- **Independent panel scrolling** — the editor and the resume preview each scroll
  on their own inside a viewport-height shell, so reading a long resume never moves
  the form and editing a long form never moves the sheet. Scrollbars are a custom
  slim style that follows the light and dark palettes. Below 900 px the app hands
  scrolling back to the page and the panels stack.
  Details in [`SCROLLING.md`](docs/SCROLLING.md).
- **Dark mode** — a top-bar switch with a full dark palette. Follows the OS
  preference until you choose explicitly, then remembers your choice.
  `Ctrl/Cmd + Shift + D` toggles it. See [`DARK-MODE.md`](docs/DARK-MODE.md).
- **Auto-save using `localStorage`** — the resume is written to the browser
  after a short debounce, so closing the tab or refreshing loses nothing.
  `Ctrl/Cmd + S` forces an immediate save.
- **PDF export using browser printing** — `Download PDF` (or `Ctrl/Cmd + P`)
  opens the print dialog against a dedicated print stylesheet that hides the
  entire interface and outputs a clean A4 page. This route keeps the text
  selectable and searchable.
- **Four one-click export formats** — the **Export resume** row produces a real
  file directly: **PDF** (multi-page, generated in the browser), **Word**
  (`.docx`, fully editable, real headings and bullet lists), **SVG** (vector,
  selectable text) and **PNG** (192 dpi, one file per page). All four measure
  the same rendered sheet, so they match the preview. See `EXPORTS.md` for the
  formats and limits, and `DOCUMENTATION.md` §7b–8.6 for the internals and how to
  add a fifth format.
- **JSON import / export** — the resume can be written to a `.json` file and
  read back later, which also moves a resume between browsers or machines.
- **Safe user-content rendering** — every value is HTML-escaped before it
  reaches the DOM, so a stray `<` in a job title cannot break the layout or
  inject markup. Imported JSON is additionally normalised, so unexpected keys
  cannot reach the renderer.

### Paper views

A pure-white A4 sheet is the brightest object on a backlit screen, and at full
size it causes glare during long editing sessions. The **Paper** control in the
preview toolbar offers four presentations of the same sheet:

| View | Sheet | Purpose |
| --- | --- | --- |
| **White** | `#ffffff` | True white — identical to what is printed and exported. |
| **Warm** | `#f8f5ef` | Faint ivory. The main glare fix: removes the sting of pure white without the page reading as tinted. |
| **Sepia** | `#f2e8d5` | Low-glare reading mode for dim rooms or night editing. |
| **Night** | `#161a21` | Dark page for dark-mode users. Selected automatically on a dark system when no preference has been saved. |

How the views behave:

- **Switchable while editing.** The view can be changed at any point — before
  filling the form, halfway through, or at the end. It only recolours the sheet;
  the layout, template and content never change.
- **The selected view persists across browser sessions.** It is stored under its
  own `localStorage` key (`resume-builder:paper-view`), separately from the
  resume data.
- **Independent of the application's light/dark interface theme.** The paper view
  and the UI theme are two different settings. Any paper view can be used with
  either interface theme: a dark UI with a white sheet, or a light UI with a
  sepia sheet.
- **Preview appearance does not change the actual exported PDF.** The print
  stylesheet resets the paper palette to true white and re-applies the user's
  exact accent colour.
- **Printed and exported resumes remain white**, regardless of the view on
  screen. The control is labelled "Preview only — export stays white" so this is
  visible at the moment of use.
- **Night view has separate accent-colour handling.** An accent chosen to sit on
  white (for example `#2563eb`) is only about 2:1 against a dark page, so the
  night view mixes it toward white for legibility. That adjustment is
  preview-only; the export always uses the accent exactly as chosen.

Technical details, the token structure, the export-reset mechanism and how to add
a fifth view are in [`PAPER-VIEWS.md`](docs/PAPER-VIEWS.md).

### Project packaging

- **[`downloads.html`](downloads.html)** — a download page listing the Full
  Project ZIP, the changed-files archive and the single-file build. It is
  regenerated in place by the packager so its Full Project link always points at
  the newest archive.
- **[`tools/package-project.py`](tools/package-project.py)** — the packaging
  utility. Standard library only, so it runs anywhere Python 3.9+ exists.
- **[`PACKAGING.md`](docs/PACKAGING.md)** — the packaging contract, exclusion rules,
  verification results and PowerShell importer notes.
- **Full-project ZIP download** — one archive containing the complete project.
- **Required ZIP naming convention** —
  `resume-builder-agent-update-YYYYMMDD-HHmmss.zip`. A single `resume-builder/`
  root directory, project-relative paths with forward slashes, and a generated
  `UPDATE-CHANGELOG.md` inside the archive listing added, modified and removed
  files.
- **Archive-only internal plan** — a release archive may carry a generated
  `resume-builder/.release-internal/commit-plan-YYYYMMDD-HHmmss.md`. That
  directory exists only inside the ZIP; it is never created in the project and is
  not offered as a separate download. The plan is prepared outside the project
  and passed to the packager with `--plan`, so no plan generator is published
  here.
- **Archive exclusions** — `.git/`, environment secrets (`.env` and key files),
  `node_modules/`, generated output (`dist/`), temporary files, logs, backups,
  OS noise (`.DS_Store`, `Thumbs.db`) and previously generated ZIP archives.
  Anything matched by the project's `.gitignore` is excluded as well, unless
  explicitly permitted.

`dist/` is deliberately **not** shipped, because it is generated. Rebuild it
after unpacking:

```bash
node tools/build-preview.js      # → dist/resume-builder.html
```

---

## Getting started

No installation is needed.

1. Download or clone the folder.
2. Open `index.html` in a browser.

Recommended — serve it on a local URL (needed if you later add `fetch` or ES
modules, and it matches how a deployed site behaves):

```bash
python3 tools/serve.py          # http://localhost:8000
python3 tools/serve.py 5500     # or pick a port
```

```bash
# any static server works too
npx serve .
```

`tools/serve.py` is a thin wrapper around Python's `http.server` that adds two
things worth having while developing: `Cache-Control: no-store` (so a saved file
is never masked by a cached copy — a plain `http.server` causes exactly that) and
correct `Content-Type` headers for `.js`, `.css` and `.json`.

> In VS Code you can also use the **Live Server** extension: right-click
> `index.html` → *Open with Live Server*.

---

## Project structure

```
resume-builder/
├── index.html                  markup: top bar, form panel, preview + paper controls
├── css/
│   └── style.css               all styling: tokens, light + dark palettes,
│                               paper palette + views, templates, print rules
├── js/
│   ├── sample-data.js          sample resume data, including the approved photo
│   ├── app.js                  state, rendering, events, autosave, theme, paper view
│   ├── export-core.js          measures the sheet, paginates, serialises to SVG
│   ├── export-file.js          filenames + Blob download
│   ├── export-svg.js           SVG export
│   ├── export-png.js           PNG export (per page, 192 dpi)
│   ├── export-pdf.js           PDF writer (no library)
│   ├── export-docx.js          Word .docx writer (OOXML + minimal ZIP)
│   ├── richtext.js             marker parser + inline formatting (no HTML in)
│   └── export-ui.js            the Export resume buttons
├── tools/
│   ├── serve.py                dev server (no-cache, correct MIME types)
│   ├── build-preview.js        bundles everything into one file (optional)
│   └── package-project.py      builds the Full Project ZIP (see PACKAGING.md)
├── dist/                       generated, git-ignored, NOT packaged
│   └── resume-builder.html     single-file build
├── docs/                       all documentation lives here
│   ├── README.md               index of these documents; read it first
│   ├── DOCUMENTATION.md        data model, function reference, export pipeline,
│   │                           extension guide (+ how to add a format)
│   ├── DESIGN-CUSTOMIZATION.md the Design panel: tokens, templates, Word mapping
│   ├── PHOTOS-AND-SIDEBAR.md   photo storage, avatar switch, Sidebar layout + exports
│   ├── SECTION-ORDERING.md     reordering sections: data model, DnD, key path
│   ├── SECTION-VISIBILITY.md   hiding sections: data model, editor, exports
│   ├── RICH-TEXT.md            markers, the parser, export map
│   ├── SCROLLING.md            the viewport shell, both scroll boundaries,
│   │                           scrollbar styling and its engine split
│   ├── PREVIEW.md              full-screen preview: why a layer, copying the
│   │                           sheet, focus handling, print safety
│   ├── DARK-MODE.md            dark mode: how it works, change map
│   ├── PAPER-VIEWS.md          paper views: tokens, export guarantee, tests
│   ├── EXPORTS.md              the four export formats: how they work, limits
│   ├── PACKAGING.md            Full Project ZIP contract
│   ├── PROJECT_REPORT.md       aims, design decisions, testing, conclusions
│   └── images/                 20 screenshots used by these documents
├── downloads/                  generated release ZIPs (git-ignored)
├── downloads.html              download page for the packaged releases
├── README.md                   this file
├── CHANGELOG.md                release history and what to replace
├── UPDATE-CHANGELOG.md         generated per ZIP: added / modified / removed
├── LICENSE                     MIT License
├── tests/                      Playwright export + regression tests (dev only)
└── .gitignore
```

---

## Saving a PDF

The print stylesheet is already tuned; you only need the right settings once:

| Setting | Value |
| --- | --- |
| Destination | *Save as PDF* |
| Paper size | **A4** |
| Margins | **None** |
| Scale | Default / 100% |
| Background graphics | **On** (keeps the accent bar) |
| Headers and footers | **Off** |

If your resume spills onto a second page, switch to the **Compact** template or
trim the number of highlight lines — each line should ideally be one line long on
the page. Multi-page export works in every template; the four layouts differ in
how much fits on the first page.

---

## Current architecture

The application **currently runs entirely in the browser**, using HTML, CSS and
vanilla JavaScript:

- **No backend and no server-side code.** `tools/serve.py` is only a static file
  server for local development; the application does not make requests to it.
- **No database.** There is no MySQL, SQLite or any other datastore. Resume data
  lives in the browser's `localStorage` under `resume-builder:data:v1`, and the
  JSON export is the only way to move it between browsers.
- **No authentication, accounts or user sessions.** There are no users, no login
  and no server-side identity of any kind.
- **No ATS scoring or resume analysis.** Nothing scores, ranks or parses resumes.
- **No build step.** `index.html` loads `css/style.css`, `js/sample-data.js` and
  `js/app.js` directly. `tools/build-preview.js` is an optional convenience that
  produces a single-file copy; the app does not depend on it.
- **No third-party runtime dependencies.** The only external tooling is
  development-time (Node for the optional bundler, Python for the dev server and
  packager).

JSON import/export is an **existing feature** of this browser-only build. Any
database integration — persisting resumes server-side, accounts, sharing — is
**planned separately and has not been implemented**. Nothing in this repository
assumes a backend exists.

---

## Testing status

`npm test` runs 31 automated tests in real Chromium against a real server. They
download actual files and inspect the bytes: PNG/PDF magic numbers, PDF page
counts, SVG XML validity, DOCX OOXML parts, empty-state handling and forced
failure paths, plus a regression block covering templates, paper views, theme,
JSON export and the print stylesheet.

The application ships with no dependencies. `package.json` and `tests/` exist
only to run this suite; `node_modules/` is git-ignored, and opening `index.html`
requires no install and no build.

Being explicit about what has and has not been checked:

**Verified during development** (headless Chromium against the real files):

- Live preview updates, adding and removing entries in every repeatable section.
- All six templates render, and template switching preserves content —
  asserted across every template, including empty and multi-page resumes.
- Accent colour changes apply to the resume.
- Auto-save persists across a page reload; reset and sample loading work.
- Dark mode toggling, persistence, and OS-preference following.
- Paper views switch correctly, persist across reload, and are independent of the
  interface theme.
- HTML escaping: markup typed into a field renders as literal text.
- Print output: each template produces a single A4 page for the sample, and
  paginates correctly for a deliberately long resume.
- Packaging: archive structure, exclusions and naming convention (see
  [`PACKAGING.md`](docs/PACKAGING.md) §6).

**Deferred / not performed:**

- **JSON import/export acceptance testing has been deferred.** The feature is
  implemented and wired up, but cycling exported files back through import has
  not been acceptance-tested across browsers. Treat round-tripping as unverified
  and keep a JSON export as a backup.
- **Not all interactions with the paper-view functionality have been fully
  validated.** The individual behaviours listed above were checked, but
  combinations — for example changing the paper view with an imported resume
  loaded, or rapid switching while typing — have not been systematically tested.
- No cross-browser or cross-device acceptance pass has been run; testing used
  headless Chromium only.
- No accessibility audit (screen-reader or keyboard-only traversal) has been
  completed.

---

## Customising

**Add a field to the form** — add `data-path="personal.github"` to an input, then
use `state.personal.github` in `renderResume()`.

**Add a template** — duplicate a `.template-*` block in `style.css` under a new
name, then add an `<option>` to `#template-select` and a matching
`data-template-pick` card to `.template-gallery` inside the picker's `<details>`
element. Both controls write the same
`state.template` value, so nothing else needs wiring. Keep the layout single-flow
(no side-by-side body sections): the paginator only breaks pages in vertical gaps
between blocks.

**Add a whole new section** (e.g. Certifications) — register it in the `SECTIONS`
object in `app.js`, add a `renderX()` function, and call it from `renderResume()`.
[`DOCUMENTATION.md`](docs/DOCUMENTATION.md) walks through it.

**Change the sample resume** — edit `js/sample-data.js`; it is plain data with no
logic. The current sample loads the Sidebar template by default and reflects the
user's Senior Web Designer role, provided website, LinkedIn URL, exact professional
summary and categorized skills. Its education entry is B.Tech in Computer
Engineering at RK University, Rajkot, Gujarat, India. Unknown contact details and
experience highlights stay empty.

**Retune the dark theme** — every dark colour is in one block:
`:root[data-theme="dark"]` in `css/style.css`. Nothing else needs touching.

**Retune the paper or add a paper view** — the sheet's colours are the `--paper*`
tokens on `.resume`; each view is a short override block. Register the new name
in `PAPER_VIEWS`, add a button, and add it to the print reset selector. Full steps
in [`PAPER-VIEWS.md`](docs/PAPER-VIEWS.md) §5.

---

## Browser support

Anything current: Chrome, Edge, Firefox, Safari. Uses `details/summary`, CSS
custom properties, `color-mix()` (night view accent), `Blob` /
`URL.createObjectURL` and `localStorage` — all widely supported. No polyfills
required. Browsers older than 2023 may render the night view's accent at lower
contrast, because `color-mix()` is used to lighten it.

---

## License

Released under the [MIT License](LICENSE) — Copyright (c) 2026 Sagar Chandpa.
You may use, modify and redistribute this project, including commercially,
provided the copyright notice and licence text are kept with it. The software
is provided as is, without warranty of any kind.

---

## Ideas for the next version

- A third interface theme (pure-black OLED) — [`DARK-MODE.md`](docs/DARK-MODE.md) §6
  explains the steps.
- Drag-and-drop reordering of experience items.
- A skills tag input instead of comma-separated text.
- PDF export via a library (jsPDF / html2pdf) for exact page breaks.
- More template variations beyond the Sidebar layout.
- Share-by-link using URL-encoded data (no server needed for small resumes).
- Server-side storage and accounts — a separate project, not part of this build.


---

## Support This Project

If you find Resume Builder useful, consider supporting its continued development.

Your support helps me dedicate more time to improving this project and building new features.

<p align="center">
  <a href="https://buymeacoffee.com/sagarchandpa">
    <img src="docs/images/buy-me-a-coffee-black.png" alt="Buy Me a Coffee" width="260" />
  </a>
</p>

Every bit of support is appreciated. Thank you for being here!
