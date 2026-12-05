# Project Report — Resume Builder

| | |
| --- | --- |
| **Project title** | Resume Builder — a browser-based resume generator with live A4 preview |
| **Technologies** | HTML5, CSS3, JavaScript (ES6) |
| **Type** | Front-end only; no backend, no database, no build tools |
| **Author** | Sagar Chandpa |
| **Date** | 28 November 2026 |
| **Version** | 1.2 |

---

## 1. Abstract

Writing a good resume normally involves two unrelated jobs: writing the content,
and then fighting a word processor to keep the formatting consistent. This
project separates them. The user enters details into a structured form; the
application renders a print-ready A4 resume from those details instantly, and
the layout never breaks because the user cannot accidentally change it.

The result is a small, dependency-free web application — five source files and
about 1,750 lines in total — that runs from a plain folder on disk, stores
everything locally in the browser, and exports a clean one-page PDF using the
browser's own print engine.

---

## 2. Objectives

1. Build a working resume generator using only HTML, CSS and JavaScript, so the
   whole codebase stays readable to a student or a single developer.
2. Provide **instant visual feedback** — the resume must update as the user
   types, not after a "generate" click. Crucially, that feedback must be
   comfortable to look at: a full-white A4 sheet on a backlit screen is the
   brightest object in the interface and causes glare, so the preview needs its
   own appearance controls that do not compromise what gets exported.
3. Guarantee **consistent output**: three professional templates, one accent
   colour, identical structure everywhere.
4. Produce a **real A4 PDF** without pulling in a PDF library.
5. Persist work automatically so nothing is lost on an accidental refresh.
6. Keep the data portable — an export/import path that does not depend on this
   app surviving.

---

## 3. Scope

### Included
- Personal details, professional summary, work experience, education, skills and
  projects sections.
- Unlimited entries in every repeatable section, add and remove at will.
- Three templates (Classic, Modern, Compact) and a free choice of accent colour.
- Light and dark themes for the interface, following the OS by default and
  remembered once chosen.
- Four paper presentations (White, Warm, Sepia, Night) to control screen glare
  from the sheet, with a guarantee that none of them affects the export.
- Live A4 preview at true proportions (794 × 1123 px at 96 dpi).
- Print / Save-as-PDF with a dedicated print stylesheet.
- Auto-save to `localStorage`, plus JSON export and import.
- Responsive layout down to phone width.

### Deliberately excluded (v1)
- User accounts, cloud storage, or sharing links.
- Multiple resumes per user.
- Photo upload and sidebar layouts.
- AI-generated bullet points.
- Server-side PDF rendering with exact manual pagination.

These are listed again in §10 as next steps. The exclusion is intentional: each
one either requires a backend or would triple the code size, and none is needed
to prove the core idea.

---

## 4. System design

### 4.1 Architecture

The app is a single page with a one-way data flow:

```
   ┌──────────────┐   data-path    ┌───────────────┐
   │  Form panel  │ ─────────────► │  state object │
   └──────────────┘   data-index-  └───────┬───────┘
                       field              │
                                          ├──► renderResume() ──► A4 preview
                                          │
                                          └──► localStorage (debounced 400 ms)
```

Three consequences follow from this shape, and they are the reason it was
chosen:

1. **No synchronisation bugs.** The preview is never edited directly; it is
   rebuilt from `state`. The form and the preview cannot disagree.
2. **The state is portable.** `state` is plain JSON, so saving, exporting,
   importing and (later) a PDF library all consume the same object.
3. **Every input works the same way.** An input carrying `data-path` needs no
   bespoke event handler — one delegated listener on the form handles all of
   them, including fields added to the DOM later.

### 4.2 Rendering approach

Rendering is plain string composition: each `render*()` function returns an HTML
string, `renderResume()` concatenates the non-empty sections, and the result is
assigned to `#resume.innerHTML`. For documents of this size this is faster to
write and easier to read than a virtual DOM, and it keeps the project
framework-free.

The trade-off — rebuilding the whole node tree on each keystroke — is not a
problem here: the resume is a few hundred nodes, and re-rendering measured well
under one frame on a laptop. Because of this, the preview does **not** preserve
caret position or text selection inside the document itself; all editing happens
on the left, in a form that is never re-rendered while typing.

### 4.3 Data model

```js
{
  template, accent,
  personal: { fullName, jobTitle, email, phone, location, website, links },
  summary,
  experience: [{ role, company, location, start, end, summary }],
  education:  [{ degree, school, location, start, end, details }],
  skills:     [{ category, items }],
  projects:   [{ name, tech, link, description }]
}
```

Two decisions worth recording:

- **Highlights are one string, not an array.** `experience[].summary` is a
  textarea where each line becomes one bullet. Typing is natural, and the
  renderer strips leading `-`/`•`/`*`. Storing an array would force the UI to
  manage a growing list of sub-inputs for no benefit.
- **`normalize()` always runs on load.** Loaded data is merged over a blank
  resume, so a save made by an earlier version (missing `projects`, say) still
  opens correctly. The storage key is versioned (`…:data:v1`) so a genuinely
  incompatible change can be handled by bumping the key rather than guessing.

### 4.4 Print pipeline

`Download PDF` calls `window.print()`. It works because of three rules:

1. The print stylesheet hides the entire UI — toolbar, form, preview chrome.
2. `@page { size: A4; margin: 0 }` plus padding in `mm` on `.resume` gives
   predictable margins in every browser.
3. `print-color-adjust: exact` is required, or Chrome silently drops the accent
   bar and coloured headings.

No PDF library is involved. The browser's print engine already produces text
-selectable, correctly sized A4 output, which is exactly what a resume needs.

---

## 5. Implementation summary

| File | Lines (approx.) | Role |
| --- | --- | --- |
| `index.html` | 225 | Shell, form cards, preview + paper controls, theme bootstrap |
| `css/style.css` | 984 | Tokens, light + dark palettes, paper palette + views, layout, three templates, responsive, print |
| `js/app.js` | 878 | State, renderers, events, persistence, theme, paper view |
| `js/sample-data.js` | 91 | Sample resume data |
| `tools/build-preview.js` | 38 | Optional single-file bundler |
| `tools/serve.py` | 62 | Dev server (no-cache, correct MIME types) |
| **Total** | **2,278** | |

Notable implementation details:

- **Delegated events.** Both add and remove use one listener each on `document`,
  so cards created at runtime need no re-binding.
- **Escaping.** Every user value passes through `esc()` before insertion. This is
  not decoration: the app accepts imported JSON, and unescaped markup in a
  company name would break the page.
- **Debounced save.** Writing to `localStorage` on every keystroke causes
  measurable jank on slower machines; a 400 ms debounce removes it while staying
  invisible to the user.
- **Scaling the preview.** The page is always laid out at true A4 width. Screen
  scaling uses CSS `zoom`, not `transform: scale()`, because `zoom` shrinks the
  element's real layout box — a transform would leave a full-width empty gap
  below a visually smaller page. Print explicitly resets it.
- **Print density.** Screen spacing is generous; the print block tightens
  section rhythm slightly so a typical two-role resume lands on one page.

---

## 6. Testing

### 6.1 Method

Automated checks were run in headless Chromium (Playwright) against the real
files, plus a DOM-level unit pass in jsdom, plus manual review of rendered
screenshots and generated PDFs.

### 6.2 Results

| # | Test | Expected | Result |
| --- | --- | --- | --- |
| 1 | Blank start | Placeholder shown, no empty headings | Pass |
| 2 | Type name | Preview updates on first keystroke | Pass |
| 3 | Add experience entry | Card appears, cursor in first field | Pass |
| 4 | Remove middle item | Correct item removed, others intact | Pass |
| 5 | Summary > 400 chars | Counter turns red past limit | Pass |
| 6 | Switch template | Layout changes, content preserved | Pass |
| 7 | Change accent | Preview colour updates | Pass |
| 8 | Reload page | Data restored from `localStorage` | Pass |
| 9 | Reset | Blank state, placeholder returns | Pass |
| 10 | Inject `<img onerror>` in a field | Rendered as literal text, no node created | Pass |
| 11 | Print to PDF, all 3 templates | One A4 page each | Pass (1 / 1 / 1 pages) |
| 12 | 420 px viewport | Preview scaled, form usable, no overflow | Pass |
| 13 | Console errors during a full session | None | Pass |
| 14 | Toggle dark mode | UI darkens, label reflects the action | Pass |
| 15 | Paper colours in dark mode | White background, dark ink | Pass |
| 16 | Resume accent in dark mode | `#2563eb` — unchanged by the theme | Pass |
| 17 | Reload after choosing a theme | Choice persists, no white flash | Pass |
| 18 | Print from dark mode | 1 white A4 page, corner pixel `(255,255,255)` | Pass |
| 19 | OS dark, no saved choice | App starts dark | Pass |
| 20 | OS dark, explicit light saved | App stays light | Pass |
| 21 | `Ctrl/Cmd + Shift + D` | Toggles the theme | Pass |
| 22 | 420 px viewport in dark mode | Toggle reachable, no horizontal overflow | Pass |
| 23 | Switch between the four paper views | Colour changes, layout identical | Pass |
| 24 | Paper luminance per view | 1.000 / 0.915 / 0.814 / 0.010 | Pass |
| 25 | Body contrast, all views | ≥ 7:1 | Pass (12.7–16.4:1) |
| 26 | Night-view accent legibility | Mixed toward white | Pass (~7:1) |
| 27 | **Export from each of the four views** | **Pixel-identical PDFs** | Pass — one distinct hash |
| 28 | Paper view survives reload | Restored | Pass |
| 29 | `paperView` absent from exported JSON | No such key | Pass |
| 30 | Dark OS, first visit | Night paper auto-selected | Pass |

The print test was verified at the file level, not just by eye: each template was
rendered to PDF and the page count and text coverage inspected (1,760–1,793
characters on a single page). The first run produced **two** pages — the projects
section spilled over — which led directly to the reduced print padding and
tighter print rhythm described in §5.

### 6.3 Known issues

- Dark mode and the paper view are UI preferences only and are intentionally
  absent from the exported JSON, so a resume shared between users is identical
  regardless of the sender's theme or sheet presentation.
- Paper views reduce glare but do not dim the display; screen brightness remains
  the operating system's job.
- `color-mix()`, used to lighten the accent on the night paper, requires a
  2023-or-later browser. Older engines fall back to the raw accent, which is
  legible but lower contrast.
- A very long resume (four or more roles with many bullets) will still need two
  pages. `break-inside: avoid` keeps entries from splitting, but the browser
  decides the break point, so a page can end with visible white space.
- `localStorage` is per browser and per origin. Opening the file directly
  (`file://`) versus through a local server gives two separate saves; the JSON
  export is the way to move between them.

---

## 7. Results

All six objectives were met:

- The application runs from a folder with no install, no build step and no
  network access.
- The preview updates live and the three templates are visually distinct while
  sharing one data model.
- `Download PDF` produces a genuine one-page A4 document with selectable text
  and preserved accent colour.
- Refreshing, closing the tab, or even resetting the app loses nothing that was
  exported.

The finished codebase is about 2,280 lines across six files, two-fifths of which
is CSS — small enough to read end to end in one sitting, which was an explicit objective.

---

## 8. Design decisions and trade-offs

| Decision | Alternative rejected | Why |
| --- | --- | --- |
| Vanilla JS, string rendering | React / Vue | Zero tooling; the whole app is auditable. String composition is fine at this scale. |
| `localStorage` | IndexedDB, backend | Simplest storage that survives a refresh; no schema or server to maintain. |
| Browser print for PDF | jsPDF / html2pdf | No dependency, real text, correct A4. Libraries win only when exact manual pagination is required. |
| `data-path` attributes | A handler per input | Adding a field is markup-only, and one listener covers every field. |
| `zoom` for screen scaling | `transform: scale()` | Avoids the phantom gap a transform leaves behind. |
| Versioned storage key | Migrating old saves | Cheaper; a format change is a one-line bump. |
| `data-theme` attribute + tokens | A parallel dark stylesheet | Because every colour is already a custom property, dark mode is one block of ~30 variable overrides instead of a duplicate stylesheet with a `dark:` rule per component. |
| Paper stays white in dark mode | Inverting the whole preview | The paper represents the printed sheet; inverting it would make the on-screen preview disagree with the exported PDF. The UI darkens, the document does not. |
| Separate `--resume-accent` | One shared `--accent` | The resume's colour is content; the UI's accent is chrome. Sharing one variable let a theme change alter the user's chosen resume colour. |
| Inline theme script in `<head>` | Applying the theme in `app.js` | Only an inline, pre-stylesheet script can set the attribute early enough to avoid a white flash. |
| Paper views (screen) vs fixed white export | Letting the view reach the PDF, or tinting the document itself | Tinting the artefact would make the resume indistinguishable from a design choice. View state and document state are separated so the user can dim the sheet without lying to themselves about the output. |
| `--paper*` token palette for the sheet | Per-view component overrides | A view becomes ~12 lines of variables, cannot break layout, and can be reset wholesale in one print rule. |

---

## 9. Learning outcomes

- Structuring a UI around **one state object** removes an entire class of
  synchronisation bugs, and makes export, import and persistence nearly free.
- Delegated event handling pays for itself the moment content is generated
  dynamically.
- Print CSS is its own discipline: `@page`, `print-color-adjust` and
  `break-inside` behave differently from screen CSS, and the only reliable test
  is to generate a PDF and count pages.
- Escaping at the boundary is cheaper than auditing every render path — the
  XSS test in §6.2 passes because `esc()` sits in one place.
- Small performance choices (debounced writes, no per-keystroke DOM churn in the
  form) matter even in a tiny app.

---

## 10. Future work

1. A third theme (pure-black OLED), which only requires a new token block and a
   three-way cycle in `toggleTheme()`. The same pattern applies to adding a
   fifth paper view.
2. A companion **dark paper template** — a genuine two-column dark resume
   design, for the niche case where a dark document is wanted in the artefact
   itself rather than only on screen.
3. **Drag-and-drop reordering** of experience, education and projects.
4. **Tag-style skills input** so skills can be reordered individually.
5. **Exact pagination** via a PDF library, for resumes that legitimately need
   two pages with controlled breaks.
6. **Photo and sidebar templates**, plus a two-column layout family.
7. **Share by URL** — encode the state into the fragment; a small resume fits
   comfortably.
8. **Multiple saved resumes** with names, using IndexedDB.
9. **Accessibility pass** — `aria-expanded` on the collapsible cards, a
   screen-reader audit, and keyboard-visible focus on every generated control.

---

## 11. Conclusion

The project set out to show that a genuinely useful document tool does not need
a framework, a server or a dependency tree. It needs a clear data model, a
rendering function that trusts that model, and a stylesheet that understands
paper. The Resume Builder meets every objective set in §2 in under 2,300
lines of HTML, CSS and JavaScript, and its structure leaves room for each of the
extensions in §10 without a rewrite.

---

## Appendix A — Running the project

```bash
# Simplest: open index.html in a browser.

# Recommended while developing (matches how a deployed site behaves):
python3 tools/serve.py            # → http://localhost:8000
npx serve .                       # any static server also works

# Optional single-file build:
node tools/build-preview.js       # → dist/resume-builder.html
```

## Appendix B — Files submitted

```
resume-builder/
├── index.html
├── css/style.css
├── js/app.js
├── js/sample-data.js
├── tools/serve.py
├── tools/build-preview.js
├── docs/                       (documentation + images/, light and dark)
├── README.md
├── DOCUMENTATION.md
├── DARK-MODE.md                dark mode implementation notes
├── PAPER-VIEWS.md              paper glare control and export guarantee
└── PROJECT_REPORT.md           (this document)
```
