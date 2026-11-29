# Resume Builder

A resume builder that runs entirely in the browser. You fill in a form on the
left, and a print-ready A4 resume updates live on the right. No backend, no
build step, no dependencies — plain **HTML, CSS and JavaScript**.

![Resume Builder — form and live preview](docs/screenshot.png)

Dark mode with the night paper (auto-selected on a dark system):

![Dark mode with the night paper](docs/screenshot-paper-night.png)

The paper control — glare reduction that never reaches the exported PDF:

| White (export) | Warm | Sepia | Night |
| --- | --- | --- | --- |
| ![White](docs/paper-white.png) | ![Warm](docs/paper-warm.png) | ![Sepia](docs/paper-sepia.png) | ![Night](docs/paper-night.png) |

| Modern | Classic | Compact |
| --- | --- | --- |
| ![Modern](docs/preview-modern.png) | ![Classic](docs/preview-classic.png) | ![Compact](docs/preview-compact.png) |

## Features

- **Live preview** — every keystroke re-renders the A4 page instantly.
- **Three templates** — Classic (serif, centred), Modern (accent bar, two-column
  skills), Compact (tight, packed for a single page). Switch any time.
- **Accent colour** — one colour picker drives the template highlight colour.
- **Repeatable sections** — add or remove any number of work experience,
  education, skill groups and projects.
- **Dark mode** — a top-bar switch with a full dark palette, remembered across
  visits and following your OS preference until you choose. `Ctrl/Cmd + Shift + D`
  toggles it. See [`DARK-MODE.md`](DARK-MODE.md).
- **Paper views** — a pure-white A4 sheet is the brightest thing on a backlit
  screen and causes glare. Four sheet presentations fix that: **White** (what
  prints), **Warm** (faint ivory, luminance 1.00 → 0.92), **Sepia**, and
  **Night** (dark page, auto-selected for dark-mode users). All four are
  **preview only** — export is always true white, verified pixel-identical.
  See [`PAPER-VIEWS.md`](PAPER-VIEWS.md).
- **Auto-save** — everything is stored in `localStorage`; closing the tab
  loses nothing. `Ctrl/Cmd + S` forces a save.
- **Export PDF** — `Download PDF` (or `Ctrl/Cmd + P`) opens the browser print
  dialog. The print stylesheet strips the whole UI, restores true-white paper
  regardless of the active paper view, and outputs a clean A4 page.
- **JSON backup** — export your resume to a `.json` file and import it back
  later, or move it between browsers.
- **Safe rendering** — all user text is escaped before it reaches the DOM, so a
  stray `<` in a job title cannot break the layout.

## Getting started

No installation is needed.

1. Download or clone the folder.
2. Open `index.html` in a browser.

Recommended — serve it on a local URL (needed if you add `fetch` or ES modules,
and it matches how a deployed site behaves):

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

## Project structure

```
resume-builder/
├── index.html              markup: top bar, form panel, preview panel
├── css/
│   └── style.css           all styling, including the A4 print rules
├── js/
│   ├── sample-data.js      sample resume object used by "Load sample"
│   └── app.js              state, rendering, events, autosave
├── tools/
│   ├── serve.py            dev server (no-cache, correct MIME types)
│   ├── build-preview.js    bundles everything into one file (optional)
│   └── package-project.py  builds the Full Project ZIP (see PACKAGING.md)
├── dist/                   generated, git-ignored, NOT packaged
│   └── resume-builder.html single-file build
├── docs/                   screenshots used by these docs
├── README.md
├── DOCUMENTATION.md        data model, function reference, extension guide
├── DARK-MODE.md            dark mode: how it works, line-by-line change map
├── PAPER-VIEWS.md          paper glare control: views, export guarantee, tests
├── PACKAGING.md            Full Project ZIP contract for the Windows importer
└── PROJECT_REPORT.md       aims, design decisions, testing, conclusions
```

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
trim the number of highlight lines — each line should ideally be one line long
on the page.

## Customising

**Add a field to the form** — add `data-path="personal.github"` to an input,
then use `state.personal.github` in `renderResume()`.

**Add a template** — duplicate a `.template-*` block in `style.css` under a new
name, then add an `<option>` to `#template-select`.

**Add a whole new section** (e.g. Certifications) — register it in the
`SECTIONS` object in `app.js`, add a `renderX()` function, and call it from
`renderResume()`. `DOCUMENTATION.md` walks through it.

**Change the sample resume** — edit `js/sample-data.js`; it is plain data with
no logic.

**Retune the dark theme** — every dark colour is in one block:
`:root[data-theme="dark"]` in `css/style.css`. Nothing else needs touching.

**Retune the paper or add a paper view** — the sheet's colours are the `--paper*`
tokens on `.resume`; each view is a ~12-line override block. Register the new
name in `PAPER_VIEWS`, add a button, and remember to add it to the print reset
selector. Full steps in [`PAPER-VIEWS.md`](PAPER-VIEWS.md) §5.

## Browser support

Anything current: Chrome, Edge, Firefox, Safari. Uses `details/summary`,
CSS custom properties, `Blob`/`URL.createObjectURL` and `localStorage` — all
widely supported. No polyfills required.

## Ideas for the next version

- A third theme (pure-black OLED) — `DARK-MODE.md` §6 explains the steps.
- Drag-and-drop reordering of experience items.
- A skills tag input instead of comma-separated text.
- PDF export via a library (jsPDF / html2pdf) for exact page breaks.
- Optional photo + two-column sidebar layout.
- Share-by-link using URL-encoded data (no server needed for small resumes).

## License

MIT — use it, change it, ship it.
