# Changelog — what to replace in your project

> **Packaging changed in v1.3.** The Full Project ZIP is now produced by
> `tools/package-project.py` and follows a fixed contract for the Windows
> PowerShell importer: `resume-builder-agent-update-YYYYMMDD-HHmmss.zip`, a
> single `resume-builder/` root, forward-slash paths, a generated
> `UPDATE-CHANGELOG.md`, and hard exclusions for `.git/`, `.env*`,
> `node_modules/`, logs and backups. The old `resume-builder.zip` name is no
> longer produced. See [`PACKAGING.md`](docs/PACKAGING.md).

---

## v1.19.10 — use one dark README screenshot

The README now shows one main application screenshot: the current sample with both
the interface and resume page in dark mode, including the Night paper view. The
separate light-mode main screenshot has been removed.

| File | Change | Why |
| --- | --- | --- |
| `README.md` | Keep one main screenshot and describe its Night paper view | Avoid duplicate light/dark app captures |
| `docs/README.md` | Document the single current main screenshot | Keep the image index accurate |
| `docs/images/screenshot-dark.png` | Recapture the current sample with dark UI and Night paper | Make both the interface and resume page dark |
| `docs/images/screenshot.png` | Remove the duplicate light-mode main screenshot | Keep only one main-page capture |
| `CHANGELOG.md` | Record the update | Release history |

---

## v1.19.9 — refresh sample documentation and README screenshots

The README and technical reference now describe the current Load sample summary and
RK University education details. The README's light and dark screenshots have been
captured again from the current sample so the front-page images no longer show the
old resume content.

| File | Change | Why |
| --- | --- | --- |
| `README.md` | Document the current sample details and identify the updated screenshots | Keep the project front page accurate |
| `docs/DOCUMENTATION.md` | Specify the B.Tech/RK University education entry and the 416-character default summary | Keep the sample-data reference current |
| `docs/README.md` | Note that the README screenshots show current sample data | Keep the docs index accurate |
| `docs/images/screenshot.png`, `docs/images/screenshot-dark.png` | Replace the stale light and dark captures with fresh current-sample screenshots | Show the present Load sample values |
| `CHANGELOG.md` | Record the documentation and image update | Release history |

---

## v1.19.8 — update the sample professional summary

Load sample now uses the user-provided professional summary verbatim, replacing the previous summary text. Its 416-character length remains within the existing 450-character limit.

| File | Change | Why |
| --- | --- | --- |
| `js/sample-data.js` | Replace the sample summary with the supplied text | Use the requested default wording |
| `tests/regression.spec.js` | Assert the exact summary and character count | Guard the Load sample default |
| `tests/export.spec.js` | Refresh sample SVG, PNG, and DOCX hashes | Reflect the changed exported summary |
| `CHANGELOG.md` | Record the update | Release history |

---

## v1.19.7 — add RK University to sample education

Load sample now includes the user's college, RK University in Rajkot, in the
existing B.Tech education entry. No dates, grades, or additional credentials
were added.

| File | Change | Why |
| --- | --- | --- |
| `js/sample-data.js` | Set the education school to RK University and its location to Rajkot, Gujarat, India | Add the confirmed college details |
| `tests/regression.spec.js` | Verify the saved education data and rendered university/location | Guard the Load sample defaults |
| `docs/DOCUMENTATION.md` | Update the sample-data description | Reflect the confirmed school information |
| `CHANGELOG.md` | Record the update | Release history |

---

## v1.19.6 — use Sidebar as the sample default

Load sample now opens in the Sidebar layout shown in the user's reference image.
The page/paper theme remains unchanged; only the resume template selection changes.

| File | Change | Why |
| --- | --- | --- |
| `js/sample-data.js` | Set the sample's `template` to `sidebar` and correct the photo note | Match the requested default layout |
| `tests/regression.spec.js` | Assert Sidebar is active after loading the sample; preserve header-avatar tests with an explicit Modern fixture | Guard default and isolate unrelated behavior |
| `tests/export.spec.js` | Update Sidebar sample export pins; verify the rail photo and keep full-width avatar export tests on Modern | Cover template-specific photo behavior |
| `README.md`, `docs/DOCUMENTATION.md` | Document Sidebar as the Load sample default | Keep behavior clear |
| `CHANGELOG.md` | Record the update | Release history |

---

## v1.19.5 — reorganize the sample skills

The Load sample's skills are now grouped into the six categories supplied by the
user, with each technology assigned to the requested group.

| File | Change | Why |
| --- | --- | --- |
| `js/sample-data.js` | Replace the old four skill groups with Front-End, Frameworks, Libraries, Backend, Databases and Programming | Match the user's requested categorization |
| `tests/regression.spec.js`, `tests/export.spec.js` | Assert the full skill categories and their exported labels | Keep data and output aligned |
| `README.md`, `docs/DOCUMENTATION.md` | Note that the sample uses categorized skills | Keep documentation accurate |
| `CHANGELOG.md` | Record the update | Release history |

---

## v1.19.4 — add the sample LinkedIn profile

The Load sample's professional links now include the supplied LinkedIn profile path,
while retaining the existing GitHub profile.

| File | Change | Why |
| --- | --- | --- |
| `js/sample-data.js` | Add `linkedin.com/in/sagarchandpa` to the comma-separated profile links | Include the user's LinkedIn profile without removing GitHub |
| `tests/regression.spec.js`, `tests/export.spec.js` | Assert the link is stored and preserved in export text | Guard contact data and output |
| `README.md`, `docs/DOCUMENTATION.md` | Note the LinkedIn URL in the sample description | Keep documentation current |
| `CHANGELOG.md` | Record the update | Release history |

---

## v1.19.3 — update the sample professional summary

The Load sample resume now uses the user-provided professional summary verbatim.
The summary is 405 characters, so the advisory counter limit is raised to 450 to
keep the supplied text within the non-warning range.

| File | Change | Why |
| --- | --- | --- |
| `js/sample-data.js` | Replace the old summary with the supplied wording | Keep the sample profile current and faithful to user-provided text |
| `js/app.js`, `index.html` | Raise the summary counter hint from 400 to 450 characters | Avoid flagging the 405-character supplied summary |
| `tests/regression.spec.js`, `tests/export.spec.js` | Assert the exact summary, counter state and export text | Guard sample content and rendering |
| `docs/DOCUMENTATION.md`, `README.md` | Document the provided summary and new advisory limit | Keep guidance accurate |
| `CHANGELOG.md` | Record the update | Release history |

---

## v1.19.2 — update the sample resume profile

The Sample resume now reflects the user's current Senior Web Designer position at
RKIT Software Pvt. Ltd. in Rajkot, starting August 2023, and includes the website
URL supplied by the user. Email and experience highlights remain blank because no
values were provided; export hash pins were refreshed for this confirmed sample data.

| File | Change | Why |
| --- | --- | --- |
| `js/sample-data.js` | Update the current job title, employer, location, dates and website; clear the placeholder email and unspecified highlights | Keep the sample grounded in user-provided information |
| `tests/regression.spec.js` | Verify the updated sample fields and empty unknown fields | Guard the profile data |
| `tests/export.spec.js` | Update expected sample text, use explicit test-only bullet fixtures, and refresh pinned hashes | Preserve coverage without inventing resume content |
| `docs/DOCUMENTATION.md`, `docs/SECTION-VISIBILITY.md`, `README.md` | Correct the sample-data description and the sample-specific visibility-test example | Keep usage notes accurate |
| `CHANGELOG.md` | Record the profile update | Release history |

---

## v1.19.1 — scrollable template gallery

Opening the Template picker on a shorter viewport could leave the lower template
row clipped, with no scroll region to reach it. The gallery is now height-bounded and
scrolls internally; the sheet remains stationary while all template cards stay
accessible.

| File | Change | Why |
| --- | --- | --- |
| `css/style.css` | Cap `.template-gallery` at `min(70vh, 560px)` and enable contained vertical scrolling | Keep the pinned picker usable without pushing the sheet offscreen |
| `tests/regression.spec.js` | Regression test for gallery scroll extent, last-card reachability and an unchanged sheet scroll position | Prevent the clipping bug from returning |
| `README.md`, `docs/SCROLLING.md`, `docs/DOCUMENTATION.md` | Document the gallery's internal scroll boundary | Keep the usage notes and scroll model current |

---

## v1.19 — photo support and sidebar template

A resume can now carry a locally stored profile photo, with an opt-in avatar for the
five full-width templates and a fixed photo rail in a new Sidebar template. The
sample resume includes the project owner's approved photo. DOCX intentionally stays
text-only; the other image-capable exports include the photo when the layout calls
for it.

| File | Change | Why |
| --- | --- | --- |
| `js/app.js` | Photo upload, resize/validation, persisted `photo`, avatar control and Sidebar's fixed section split | Keep image handling local and the layout membership predictable |
| `js/sample-data.js` | Approved 512px WebP photo added to sample data | Makes the feature demonstrable without a remote asset |
| `index.html` | Photo controls, avatar switch and Sidebar gallery/select option | Expose the feature through existing panels |
| `css/style.css` | Photo UI, avatar treatments and two-column Sidebar styling | Keep the new layout scoped and responsive |
| `js/export-core.js` | SVG `<image>` primitive with per-image circular clipping | PNG and programmatic PDF inherit photo support from the shared SVG path |
| `tests/regression.spec.js` | 11 new tests | Upload, validation, avatar, fixed columns, ordering and visibility |
| `tests/export.spec.js` | 6 new tests | Photo SVG/PNG/PDF, text-only DOCX, Sidebar exports and baseline hashes |
| `docs/PHOTOS-AND-SIDEBAR.md` | New feature guide | Data, privacy, rendering, export limits and test coverage |
| `README.md`, `CHANGELOG.md`, `docs/README.md`, `docs/DOCUMENTATION.md`, `docs/DESIGN-CUSTOMIZATION.md`, `docs/PROJECT_REPORT.md` | Feature/index/reference updates | Keep the documentation set consistent with the shipped behavior |

The avatar remains **Off by default**. With a photo present but the avatar Off, the
preview and pinned default SVG, PNG and DOCX content remain unchanged. The Sidebar
rail always shows its photo; its fixed split is Skills/Education on the rail and
Summary/Experience/Projects in the main column, with user ordering honored within
each column and hidden sections omitted.

---

## v1.18 — header alignment control

Every template decided the resume header's alignment on its own: Classic centred it,
the other four left it. The Design panel now has a **Header alignment** switch, so the
name, job title and contact line can be centred on any template.

| File | Change | Why |
| --- | --- | --- |
| `js/app.js` | `design.headerAlign` defaulting to `template`; normalized on load; segmented control wiring; the class is applied in `applyDesign()` | One more design value, stored exactly like the others |
| `index.html` | Two-button segmented control in the Design panel's Typography group, with alignment icons | Reuses the existing `.segmented` component |
| `css/style.css` | The scoped `.align-header-center` override, plus a re-flow for Compact's flex header | Display only; no token and no markup change |
| `js/export-docx.js` | `w:jc` on the Name, Role and Contact paragraphs when centring is on | Word has no stylesheet to inherit from |
| `tests/regression.spec.js` | 10 new tests | Default, switching, restoring, all five templates, persistence, back-compat, content safety, reset |
| `tests/export.spec.js` | 6 new tests | SVG, DOCX, PDF, PNG, print, and the unchanged default hashes |
| `docs/DESIGN-CUSTOMIZATION.md` | Header alignment documented, including why it is a class rather than a custom property | |
| `README.md` | Design bullet mentions header alignment | |

**Default behaviour is unchanged.** `"template"` means "however the template draws its
header", so an untouched resume renders exactly as before — verified by the pinned
SVG, PNG and DOCX hashes, which still match.

---

## v1.17a — per-entry bullet switch

Experience highlights were always one bullet per line with no way out. Each job
entry now has a **"Show highlights as bullet points"** checkbox, so a role can keep
its dots while another reads as plain lines.

| File | Status | What changed |
| --- | --- | --- |
| `js/app.js` | changed | `bullets: true` on a blank experience entry; `bulletToggle()` renders the switch under the highlights field; a `data-index-bool` branch in the input handler writes it to state; `renderResume()` passes `linesAreBullets` and `oneLinePerBlock` according to the setting |
| `js/richtext.js` | changed | New `oneLinePerBlock` option, so switching bullets off keeps one paragraph per line instead of collapsing the highlights into a single flowing paragraph |
| `js/export-docx.js` | changed | The entry's setting decides whether bare lines become `Bullet` list items or plain `Body` paragraphs |
| `css/style.css` | changed | `.field-inline` for the checkbox; `.res-para.res-highlight` carries the same 16px left padding the bullet text had, so the words do not move |
| `tests/regression.spec.js` | changed | New `bullet switch` group of six tests |
| `tests/export.spec.js` | changed | New `bullet switch in exports` group of two tests |
| `docs/RICH-TEXT.md` | changed | New §5 on the switch, and the scope noted in Limits |
| `README.md`, `docs/DOCUMENTATION.md` | changed | Feature bullet, state key and function reference |
| `CHANGELOG.md` | changed | This section |

Three details that mattered:

- **Absent means on.** `bullets !== false` is the test everywhere, so every save
  written before this option existed loads with bullets and needs no migration.
- **Off is one paragraph per line, not one paragraph.** A list of points should not
  collapse into prose because the dots went away — hence `oneLinePerBlock` on the
  parser.
- **A Word bug caught by measuring.** The first version assigned the `Bullet` style
  to every block in the fallback branch, so Word still drew dots while the sheet
  showed plain text. The style is now chosen by block type. This is exactly the
  kind of divergence that reading the code would not have shown.

The text does not move: measured at an identical left edge (637px) with the switch
on and off, and a `1. ` line stays a numbered list because a number is not a bullet.

---

## v1.17 — rich text and bullet formatting

Bold, italic, underline, bulleted lists and numbered lists in the four multiline
fields, driven by a compact toolbar that follows the field being edited. The stored
resume stays **plain text**: formatting is Markdown-style markers, so every existing
save is already valid and no data migration exists to get wrong.

| File | Status | What changed |
| --- | --- | --- |
| `js/richtext.js` | **added** | The marker parser: escapes first, then matches `**bold**`, `*italic*`/`_italic_`, `__underline__`, `- ` bullets and `1. ` numbered items, and emits only `<strong>`, `<em>`, `<u>`, `<ul>`, `<ol>`, `<li>` and `.res-num`. `linesAreBullets` reproduces the old one-bullet-per-line behaviour of experience highlights |
| `js/app.js` | changed | `RICH_FIELDS` and `richHtml()`; the summary, highlights, education details and project description now render through the parser (the now-unused `toBullets()` was removed); a floating formatting toolbar with wrap/unwrap, list conversion and `Ctrl`/`Cmd`+B/I/U, all applied with `setRangeText()` so native undo and the existing `input` pipeline keep working |
| `index.html` | changed | `js/richtext.js` loaded before `js/app.js` |
| `css/style.css` | changed | `.rt-toolbar` and its buttons, including the `[hidden]` override the flex display needs; `.res-bullets strong/em/u` and paragraph equivalents; `.res-bullets-num` with the same 16px indent as bullets |
| `js/export-core.js` | changed | `underline` added to the inline spec and to the SVG serialiser; the hardcoded bullet circle is skipped for `list-style-type: decimal`, because a numbered list draws its number as real text |
| `js/export-docx.js` | changed | `runsFromHtml()` walks the parser's tags into `<w:b/>`, `<w:i/>`, `<w:u/>` runs; `pushRichBlocks()` emits all four rich fields as paragraphs and real lists; a decimal `abstractNum` emitted **only** when a numbered list exists |
| `tests/regression.spec.js` | changed | New `rich text formatting` group of nine tests |
| `tests/export.spec.js` | changed | New `rich text in exports` group of six tests |
| `docs/RICH-TEXT.md` | added | The feature document |
| `docs/README.md`, `docs/DOCUMENTATION.md`, `README.md` | changed | Index entries, function reference, feature bullet and project tree |
| `CHANGELOG.md` | changed | This section |

**Bold, italic and underline reached SVG for free.** `collectTokens()` already
descended into inline children and `specOf()` already read `font-weight` and
`font-style`, so `<strong>` and `<em>` were captured with no exporter change.
Underline was the only missing piece. PDF and PNG rasterise the SVG, so all three
followed from one serializer.

**Numbered markers are real inline text, not `::marker`.** The vector walker
captures ordinary text nodes; `::marker` would have been invisible to it, and the
numbers would have vanished from SVG, PNG and PDF while still looking right in the
preview.

**Two bugs found by measurement:**

- `runsFromHtml`'s predecessor re-scanned the raw text for asterisks, but by then
  the parser had already converted them to `<strong>` — so Word received
  `&lt;strong&gt;bold&lt;/strong&gt;` as literal text. Walking the parsed tags fixed
  it and handles nesting correctly.
- The decimal `abstractNum` was initially unconditional, which changed
  `word/numbering.xml` for every resume. It is now emitted only when a numbered
  list exists, so a plain export keeps its byte-identical package.

**A false alarm worth recording:** the numbered list *looked* misaligned against
the bullets, and measuring proved the markers sit at exactly the same x (delta
0.0) — the visual gap was the number's own width. The padding was still matched to
16px, but no negative `text-indent` was added: the SVG walker lays text out from the
box's content edge, so a hanging indent would look right in the preview and wrong
in every export.

**Backward compatibility is measured, not asserted.** The new renderer was compared
against the old one on ten inputs (empty, plain, multiline, prefixed, `•`/`*`
prefixes, mixed, entities, leading and trailing blanks) — 10/10 byte-identical. The
default export hashes for SVG, PNG, `word/document.xml` **and**
`word/numbering.xml` are pinned as regression tests.

---

## v1.16 — section visibility

Every resume section can now be hidden from the resume without deleting anything.
The eye in a section header toggles it; the card stays in the editor, dimmed but
fully editable, and comes back to its original position when shown again.

| File | Status | What changed |
| --- | --- | --- |
| `js/app.js` | changed | `sectionHidden: []` on a blank resume and in `normalize()`, repaired by a new `sanitizeHidden()`; `isHidden()`; `renderResume()` filters hidden keys out of the ordered body; `syncVisibilityToDom()` reflects the state onto the five cards; `setSectionHidden()` is the single path behind both hide and show; the toggle is wired up beside the ordering module, with `stopPropagation()` so the click never reaches the card's `<summary>`; `syncFormFromState()` re-syncs the cards after an import |
| `index.html` | changed | One eye `<button>` added to each of the five section card headers, beside the existing drag grip, carrying `aria-pressed` and an open/struck-through eye |
| `css/style.css` | changed | `.vis-toggle` geometry and the stacked-glyph swap; `.card.is-hidden` — dimmed header, dashed left edge, `HIDDEN` badge, background tint, body left at full contrast; `grid-area` goes on the spans, not the svg (see below) |
| `js/export-docx.js` | changed | The section-order loop skips hidden keys; the `Nothing to export` guard is documented as unreachable, because the header block is always emitted |
| `tests/regression.spec.js` | changed | New `section visibility` group of nine tests |
| `tests/export.spec.js` | changed | New `section visibility in exports` group of five tests |
| `docs/SECTION-VISIBILITY.md` | added | The feature document |
| `docs/README.md`, `docs/DOCUMENTATION.md`, `README.md` | changed | Index entries, the data model, the function reference, and a feature bullet |
| `CHANGELOG.md` | changed | This section |

**Nothing is ever deleted to hide a section.** `sectionHidden` holds keys, not
content, and `sectionOrder` is never written by this feature — so a hidden section
keeps its index and returns to it. That is asserted in both the preview and the
exported Word file.

**Why removal beats hiding.** `.res-section` carries a top margin, so a section left
in the DOM with `display: none` would keep its margin and leave a hole. Filtering it
out gives no element, no margin, no gap — measured: the gaps between sections are
`[18, 18, 18, 18]` before hiding one and `[18, 18, 18]` after.

**Two bugs found while building it**, both by existing measurements rather than by
reading the code:

- The eye's two `<span>` glyphs stacked as separate grid rows because `grid-area`
  was on the `<svg>` rather than on the spans. The button reported 45px of content
  in a 24px box and pushed the collapsed Projects card 8px past its own height —
  caught by the existing `cards are never squashed by the panel` test.
- `syncVisibilityToDom()` was first declared inside the wiring block, where
  `syncFormFromState()` could not see it, so an import would not have updated the
  cards. It is now declared with the other state helpers.

**Three test-writing traps**, recorded because each produced a false failure:
section titles are uppercased by CSS (the SVG contains `>EXPERIENCE<`);
"Front-End Developer" is also the applicant's job title, so it is a false positive
when asserting a section is gone; and saving is debounced, so any assertion reading
`localStorage` straight after an action must poll.

---

## v1.15b — documentation folder restructure

The documentation had drifted into two places: nine feature documents sat at the
repository root while `docs/` held only screenshots. Everything explanatory now
lives under `docs/`, and the screenshots moved to `docs/images/` to leave the
folder's top level for the documents themselves.

```
resume-builder/
├── README.md                 front door — GitHub renders this from the root
├── CHANGELOG.md              release history — conventional root location
├── UPDATE-CHANGELOG.md       generated per ZIP by the packager
└── docs/
    ├── README.md             index of the set
    ├── DOCUMENTATION.md      …nine more documents
    └── images/               19 screenshots
```

`README.md` and `CHANGELOG.md` stay at the root deliberately: GitHub only renders
a repository README from the root by default, and `UPDATE-CHANGELOG.md` is written
there by `tools/package-project.py` on every build.

| File | Status | What changed |
| --- | --- | --- |
| `DARK-MODE.md` → `docs/DARK-MODE.md` | **moved** | Documentation now lives in one folder |
| `DESIGN-CUSTOMIZATION.md` → `docs/DESIGN-CUSTOMIZATION.md` | **moved** | Documentation now lives in one folder |
| `DOCUMENTATION.md` → `docs/DOCUMENTATION.md` | **moved** | Documentation now lives in one folder |
| `EXPORTS.md` → `docs/EXPORTS.md` | **moved** | Documentation now lives in one folder |
| `PACKAGING.md` → `docs/PACKAGING.md` | **moved** | Documentation now lives in one folder |
| `PAPER-VIEWS.md` → `docs/PAPER-VIEWS.md` | **moved** | Documentation now lives in one folder |
| `PREVIEW.md` → `docs/PREVIEW.md` | **moved** | Documentation now lives in one folder |
| `PROJECT_REPORT.md` → `docs/PROJECT_REPORT.md` | **moved** | Documentation now lives in one folder |
| `SCROLLING.md` → `docs/SCROLLING.md` | **moved** | Documentation now lives in one folder |
| `SECTION-ORDERING.md` → `docs/SECTION-ORDERING.md` | **moved** | Documentation now lives in one folder |
| `docs/header-before-after.png` → `docs/images/header-before-after.png` | **moved** | Screenshots out of the way of the documents |
| `docs/header-dark.png` → `docs/images/header-dark.png` | **moved** | Screenshots out of the way of the documents |
| `docs/header-light.png` → `docs/images/header-light.png` | **moved** | Screenshots out of the way of the documents |
| `docs/header-mobile-dark.png` → `docs/images/header-mobile-dark.png` | **moved** | Screenshots out of the way of the documents |
| `docs/header-mobile-light.png` → `docs/images/header-mobile-light.png` | **moved** | Screenshots out of the way of the documents |
| `docs/paper-controls.png` → `docs/images/paper-controls.png` | **moved** | Screenshots out of the way of the documents |
| `docs/paper-night.png` → `docs/images/paper-night.png` | **moved** | Screenshots out of the way of the documents |
| `docs/paper-sepia.png` → `docs/images/paper-sepia.png` | **moved** | Screenshots out of the way of the documents |
| `docs/paper-warm.png` → `docs/images/paper-warm.png` | **moved** | Screenshots out of the way of the documents |
| `docs/paper-white.png` → `docs/images/paper-white.png` | **moved** | Screenshots out of the way of the documents |
| `docs/preview-classic.png` → `docs/images/preview-classic.png` | **moved** | Screenshots out of the way of the documents |
| `docs/preview-compact.png` → `docs/images/preview-compact.png` | **moved** | Screenshots out of the way of the documents |
| `docs/preview-modern.png` → `docs/images/preview-modern.png` | **moved** | Screenshots out of the way of the documents |
| `docs/screenshot-dark.png` → `docs/images/screenshot-dark.png` | **moved** | Screenshots out of the way of the documents |
| `docs/screenshot-mobile-dark.png` → `docs/images/screenshot-mobile-dark.png` | **moved** | Screenshots out of the way of the documents |
| `docs/screenshot-mobile.png` → `docs/images/screenshot-mobile.png` | **moved** | Screenshots out of the way of the documents |
| `docs/screenshot-paper-night.png` → `docs/images/screenshot-paper-night.png` | **moved** | Screenshots out of the way of the documents |
| `docs/screenshot-paper-warm.png` → `docs/images/screenshot-paper-warm.png` | **moved** | Screenshots out of the way of the documents |
| `docs/screenshot.png` → `docs/images/screenshot.png` | **moved** | Screenshots out of the way of the documents |
| `docs/README.md` | added | Index of the documentation set, plus the conventions it follows |
| `README.md` | changed | Project tree redrawn for the new layout; every doc link and image path repointed; the sticky-note features now link to `docs/` |
| `CHANGELOG.md` | changed | This section, and image paths repointed to `docs/images/` |
| `docs/DARK-MODE.md`, `docs/PAPER-VIEWS.md`, `docs/PROJECT_REPORT.md` | changed | Image and tree paths repointed to `docs/images/` |
| `docs/DOCUMENTATION.md` | changed | Feature-document index repointed; one prose path corrected |
| `docs/PACKAGING.md` | changed | Package-layout illustration now shows `docs/*.md` and `docs/images/*.png` |
| `tools/package-project.py` | changed | Docstring describes the new layout. **No logic changed** — the packager already collected `docs/` recursively and follows `.gitignore`, so nothing needed repointing |

**Every relative link was repointed, not guessed.** A resolver was run over all 13
markdown files, resolving each link and image from that file's own directory:
42 relative targets, 0 broken. It caught one that a search-and-replace alone would
have missed — `CHANGELOG.md` stays at the root, so its link to `PACKAGING.md`
needed a `docs/` prefix while its sibling documents did not.

---

## v1.15a — feature documentation

The three features added since the last documentation pass had no file of their
own: they existed only inside `CHANGELOG.md` and `DOCUMENTATION.md`. Every other
sizeable feature in this project (dark mode, paper views, exports, packaging) has
its own document, so these now match.

| File | Status | What changed |
| --- | --- | --- |
| `SECTION-ORDERING.md` | added | `sectionOrder` and its repair rule, the `parts` map in `renderResume()`, the drag/keyboard interaction, the focus trap in `syncSectionOrderToDom()`, and why DOCX is the only exporter needing order code |
| `SCROLLING.md` | added | The viewport shell and both scroll boundaries, the `min-height: 0` and `flex: 0 0 auto` traps, the scrollbar token set, and the `::-webkit-scrollbar` vs `scrollbar-color` engine split |
| `PREVIEW.md` | added | Why the preview is an in-page layer, how the sheet is copied, focus handling, and the print hide-list |
| `README.md` | changed | Project tree lists the four feature documents; the ordering, scrolling and preview bullets link to them |
| `DOCUMENTATION.md` | changed | A feature-document index so the set is discoverable from one place |
| `CHANGELOG.md` | changed | This section |

No application code changed. `DARK-MODE.md`, `PAPER-VIEWS.md`, `EXPORTS.md`,
`PACKAGING.md` and `PROJECT_REPORT.md` are untouched.

---

## v1.15 — resume design customization

A **Design** panel controls the sheet's typography, colour and spacing, with the
preview updating on every keystroke and all four exports following.

| File | Status | What changed |
| --- | --- | --- |
| `index.html` | changed | A collapsed `Design` card above Personal details: three fieldsets (Typography, Colour, Spacing & layout) with a font `<select>`, six range sliders each with a live readout, seven palette swatches, an accent colour input and a Reset design button |
| `js/app.js` | changed | `DESIGN_FONTS`, `DESIGN_PALETTES`, `DESIGN_DEFAULTS`, `DESIGN_LIMITS`, `designNumber()` and `normalizeDesign()`; a `design` block in `blankResume()` normalised on load; `applyDesign()` writes inline custom properties on `#resume` from `renderResume()`; a design-panel module wiring every control, keeping the palette, panel picker and top-bar picker on one shared `state.accent`, and Reset design |
| `css/style.css` | changed | The 36 sheet `font-size` declarations became `calc(<original px> * var(--sheet-scale, 1))` and the section titles `calc(<original px> * var(--sheet-heading-scale, 1))`; the five templates' line heights became `var(--sheet-line, <their own default>)`; Classic's serif stack became `var(--sheet-font, Georgia, …)`; `.resume` gained `font-family: var(--sheet-font, inherit)`. New design-panel styling |
| `js/export-docx.js` | changed | `readDesign()`, `WORD_FONTS`, and design-driven `STYLES`/`DOCUMENT`: the document defaults now carry the family, body size and line spacing, and `w:pgMar` follows the margin control — all scaled from Word's original baselines so the default output is unchanged |
| `tests/regression.spec.js` | changed | New `design customization` group of six tests |
| `tests/export.spec.js` | changed | New `design customization in exports` group of three tests, including a pin on the pre-feature export hashes |
| `DESIGN-CUSTOMIZATION.md` | added | How the panel works, the token mechanism, and the traps below |
| `README.md`, `CHANGELOG.md`, `DOCUMENTATION.md` | changed | Feature bullet, this section, and the new state keys |

Three traps, all found by measuring:

- **`em` was the wrong unit.** Sizes converted to `em` compound through nesting, so
  Creative's item meta rendered at 11.07px instead of 11.00px. Multiplying each
  original px literal by one unitless scale cannot compound, and the scale is
  exactly 1 at the default, so PDF/SVG/PNG stay byte-identical until the user
  actually changes something.
- **Inline custom properties beat `.sheet-export`.** The exporters re-declare the
  spacing tokens for a tighter print rhythm; writing every token inline replaced
  that rhythm even at the defaults. `applyDesign()` now writes a property only when
  it differs from its default.
- **Word's baselines are not the sheet's.** Deriving `w:sz`/`w:line` from px values
  changed every existing Word export. Both now scale from Word's own originals
  (21 half-points, 276 line), so an untouched design reproduces the old file.

---

## v1.14 — full-screen preview

A **Preview** button in the top bar shows the resume at real A4 size in the same
window. No new tab, no popup window, nothing downloaded.

| File | Status | What changed |
| --- | --- | --- |
| `index.html` | changed | `#btn-preview` in the header actions, and a `.preview-overlay` layer before the scripts: a backdrop, a `role="dialog"` panel with a title/note/actions bar, and a `.pov-scroll` area holding an empty `#preview-resume` article |
| `js/app.js` | changed | New `initPreview()` module. On open it copies `#resume` — class, inline accent and innerHTML — into the overlay, so the sheet can never drift from the live preview. Esc, `[data-preview-close]` (backdrop and ✕) and the focus-trap are handled here, plus a `P` shortcut that stays inert while typing in a field |
| `css/style.css` | changed | `1c. Preview overlay` block: fixed full-window layer above the sticky topbar, dialog capped at the viewport height with the sheet scrolling inside it, and the copied sheet forced back to `zoom: 1` so it is true A4. The overlay's scroll area joins the shared scrollbar rules. A near-full-screen layout under 560px, and `.preview-overlay` added to the print hide-list |
| `tests/regression.spec.js` | changed | New `preview overlay` group: it opens without navigating, a second window or a download; it reflects the selected template and current edits; it closes three ways with focus restored; and printing with it open still emits one resume |
| `README.md` | changed | Preview feature bullet |
| `CHANGELOG.md` | changed | This section |
| `DOCUMENTATION.md` | changed | The overlay documented in the file map and the function reference |

Why a layer and not `window.open`: a popup is blocked by default in most browsers,
and an in-page layer keeps the editor one keystroke away. The overlay is a *copy* of
the sheet rather than a moved node, so the live preview and the vector exporters —
which measure `#resume` directly — are untouched. PDF, SVG and PNG output is
byte-identical to the previous build.

---

## v1.13 — custom scrollbars and independent panel scrolling

The editor and the preview now scroll independently inside a viewport-height shell,
and every scrollable surface uses one custom, theme-aware scrollbar.

| File | Status | What changed |
| --- | --- | --- |
| `css/style.css` | changed | New scrollbar tokens for both themes (`--scroll-size`, `--scroll-track`, `--scroll-thumb`, hover/active) and a `2b. Scrollbars` block applying them to the editor, the preview, textareas and the template gallery. New `3b. Application shell` section: `body` is a viewport-height flex column (`100dvh`, `overflow: hidden`), `.layout` is the flex child with `min-height: 0`, `.form-panel` and `.paper-wrap` are the two scroll boundaries with `overscroll-behavior: contain` and `scrollbar-gutter: stable`. `.preview-panel` changed from `position: sticky` to a flex column so its toolbar and template picker stay pinned above the scrolling sheet. The ≤900 px block now resets the shell to a single page scroll, a short-viewport block trims chrome under 640 px height, and `@media print` undoes the shell entirely |
| `tests/regression.spec.js` | changed | New `scrolling` group: the two panels scroll independently, cards are never squashed, long resumes scroll inside the preview, textareas keep their own scrolling, stacked phones fall back to one page scroll, and the custom 10px scrollbar is the one in force |
| `README.md` | changed | Independent-scrolling feature bullet |
| `CHANGELOG.md` | changed | This section |
| `DOCUMENTATION.md` | changed | The scrolling hierarchy and the `::-webkit-scrollbar` / `scrollbar-color` split documented |

Two traps this had to clear, both measured rather than assumed:

- **`min-height: 0`.** A flex child defaults to `min-height: auto`, so
  `overflow-y: auto` on a nested panel never activates — the panel just grows and the
  old page scroll returns. Every scroll container here is therefore also a flex item
  with `min-height: 0`.
- **`scrollbar-color` beats `::-webkit-scrollbar`.** A Chromium build that supports
  the standard properties ignores the webkit pseudo-elements entirely and falls back
  to its own bar. Setting both therefore discarded the custom scrollbar; the standard
  pair is now gated behind `@supports not selector(::-webkit-scrollbar)` so it applies
  to Firefox only.

The editor's cards also needed `flex: 0 0 auto`. As flex items they default to
`flex-shrink: 1`, which compressed a 900px card to 199px instead of letting the panel
scroll — every field in it was clipped.

Export output is untouched: PDF, SVG and PNG are byte-identical to the previous
build, and every DOCX part is identical except `docProps/core.xml`, whose timestamp
changes on every export regardless of styling.

---

## v1.12 — custom section order

Summary, Experience, Education, Skills and Projects can be arranged in any order.
The order is stored on the resume, not in the markup, so every template follows it
and so does the Word export.

| File | Status | What changed |
| --- | --- | --- |
| `js/app.js` | changed | Adds `DEFAULT_SECTION_ORDER`, a `sectionOrder` key on a blank resume, and `sanitizeOrder()` (dedupe, drop unknown keys, append missing ones) called from `normalize()`. `renderResume()` now builds each section into a `parts` map and joins them in the configured order. New reordering module: `commitSectionOrder()`, `syncSectionOrderToDom()` and `moveSection()`, plus `dragstart`/`dragover`/`drop` handlers bound to each card and an ↑ / ↓ keyboard handler on the grip |
| `js/export-docx.js` | changed | The five inline section blocks in `buildDocument()` became five builders (`pushSummary`, `pushExperience`, `pushEducation`, `pushSkills`, `pushProjects`) run in `state.sectionOrder`, falling back to the default order for older data |
| `index.html` | changed | `data-section` on the five cards and a `.drag-grip` button in each header, `draggable` and labelled. Personal details is deliberately left without one |
| `css/style.css` | changed | `.drag-grip` styling with hover and focus-visible states, `.is-dragging` for the dragged card, and `.is-drop-target` plus `drop-before` / `drop-after` carets |
| `tests/regression.spec.js` | changed | Three tests: the order drives the preview in all five templates, a drop reorders and keeps the content, and the order survives a reload |
| `tests/export.spec.js` | changed | New group that reads the heading order out of `word/document.xml` and asserts it follows `sectionOrder` |
| `README.md` | changed | Reorderable-sections feature bullet |
| `CHANGELOG.md` | changed | This section |
| `DOCUMENTATION.md` | changed | `sectionOrder` documented as part of the saved state |

Why it stays small: the order is a list of five keys sitting beside the content,
not a position baked into any template. PDF, SVG and PNG exporters measure the live
DOM, so they needed no change at all; only the Word export, which re-authors the
resume from `state` rather than copying the rendered sheet, had to be taught the
order explicitly.

Drag starts from a grip in the card header rather than from the card, so a drag can
never begin inside a form field. The keyboard path is equivalent: focus the grip and
press ↑ / ↓.

---

## v1.11 — multi-template system

Five resume templates instead of three, switchable from a thumbnail gallery or
the existing dropdown, with the resume data untouched by the choice.

| File | Status | What changed |
| --- | --- | --- |
| `css/style.css` | changed | Two new template blocks in §7 — `.template-minimal` (no rules or borders, letterspaced small-caps labels, generous whitespace, ink-only) and `.template-creative` (full-width accent header band with reversed text, oversized name, accent rule down each section, three-column skills) — plus a `.template-picker` disclosure that draws one miniature per layout in pure CSS: a compact collapsed row (27px) that expands to a five-card grid, and scrolls sideways below 1400px |
| `index.html` | changed | Template picker above the sheet: a native `<details>` disclosure, collapsed by default, whose summary shows the title and the active layout's name, holding five `[data-template-pick]` cards with CSS-drawn page miniatures; `<option>` labels renamed to **Modern Professional**, **Minimal / Clean**, **Traditional / Corporate**, **Creative / Designer**, **Compact (dense)** |
| `js/app.js` | changed | Caches the picker cards and the current-template label, adds `syncTemplateChips()` to mirror `state.template` onto `aria-pressed` and the header label, and a click handler that sets the template and updates the `<select>` so all three stay in step |
| `tests/regression.spec.js` | changed | Template-switch test now covers all five; adds a content-preservation test across every template, a picker-drives-the-select test, and a test that the picker starts collapsed and expands on demand |
| `README.md` | changed | Template feature bullet rewritten for five layouts, gallery mentioned, "add a template" steps extended, testing status corrected |
| `CHANGELOG.md` | changed | This section |

Why it is small: the exporters were already presentation-independent.
`export-core.js` measures the live DOM with `getComputedStyle` and
`getBoundingClientRect`, so PDF, SVG and PNG pick up any CSS template without
changes to a single `export-*.js` module. **No export code was modified** and the
resume schema is unchanged.

New layouts are constrained to a single vertical flow. The paginator only cuts
pages in gaps *between* blocks, so side-by-side body sections would risk splitting
content across pages; the difference between templates comes from the header,
section rhythm, rules, spacing and type instead.

---

## v1.10 — documentation catch-up

**No code changed.** Documentation only: two earlier changes had no written
record, and the developer reference still described the app as it was before the
export work.

| File | Status | What changed |
| --- | --- | --- |
| `DOCUMENTATION.md` | changed | §2 lists the seven `export-*.js` modules; §7b documents the second PDF route and how the exports measure the sheet; §8.6/§8.7 explain adding a format and changing printed spacing; §9 gains export checks; §10 records the real PDF/pagination limits |
| `CHANGELOG.md` | changed | This section, plus backfilled entries for v1.8.1 and v1.8.2 below |

---

## v1.9 — four export formats

Adds one-click **PDF, Word (.docx), SVG and PNG** export alongside the existing
print-to-PDF path. The exported files are produced in the browser: no server, no
libraries, no build step.

| File | Status | What changed |
| --- | --- | --- |
| `js/export-core.js` | **added** | Measures an offscreen clone of `#resume` into drawing primitives, paginates at safe boundaries, serialises to SVG |
| `js/export-file.js` | **added** | Filename rules and the Blob download helper |
| `js/export-svg.js` | **added** | SVG export |
| `js/export-png.js` | **added** | PNG export, 192 dpi, one file per page |
| `js/export-pdf.js` | **added** | Minimal PDF 1.4 writer; multi-page |
| `js/export-docx.js` | **added** | OOXML `.docx` writer with a minimal ZIP implementation |
| `js/export-ui.js` | **added** | The Export resume controls: progress, success and error reporting |
| `index.html` | changed | Adds the Export resume row and the seven new script tags |
| `js/app.js` | changed | Wires the export controller at start-up. Rendering untouched |
| `css/style.css` | changed | Export row styles; sheet rhythm moved into `--sheet-*` tokens shared by `@media print` and the exporter |
| `tools/build-preview.js` | changed | Inlines all nine scripts in order instead of two |
| `package.json`, `playwright.config.js`, `tests/` | **added** | Dev-only automated tests. The app itself still has zero dependencies |
| `EXPORTS.md` | **added** | Export architecture, guarantees and limitations |
| `.gitignore` | changed | Ignores `node_modules/`, `package-lock.json` and test output |

Nothing was removed or renamed. The header's `Download PDF` button and the print
stylesheet behave exactly as before; the print route remains the way to get a
PDF with selectable text.

### If you are replacing files

Copy the seven `js/export-*.js` files, then `index.html`, `js/app.js`,
`css/style.css` and `tools/build-preview.js`. Rebuild the single-file preview
with `node tools/build-preview.js` if you use it. `package.json` and `tests/`
are optional — they are only needed to run `npm test`.

---

## v1.8.2 — default location changed to Rajkot

The sample resume's Personal Details location is now `Rajkot, Gujarat, India`, and
the Location input placeholder reads `Rajkot, Gujarat`.

| File | Status | What changed |
| --- | --- | --- |
| `js/sample-data.js` | changed | `personal.location`: `Bhavnagar, Gujarat, India` → `Rajkot, Gujarat, India` |
| `index.html` | changed | Location placeholder → `Rajkot, Gujarat` |

Only `personal.location` changed. The `Bhavnagar, India` values in the
`experience` and `education` arrays are separate records and were left alone.

---

## v1.8.1 — favicon 404 fixed

`index.html` declared no icon at all, so browsers probed `/favicon.ico` and logged
a 404. Two assets and two `<link>` elements fix it.

| File | Status | What changed |
| --- | --- | --- |
| `favicon.svg` | **added** | The header's document mark (white sheet, folded corner, three text lines) on the brand gradient |
| `favicon.ico` | **added** | Multi-resolution 16/32/48 fallback for `/favicon.ico` probes and browsers that reject SVG icons |
| `index.html` | changed | Two `<link rel="icon">` elements in `<head>` |

---

## v1.8 — plan generator removed from the public project

**No application files changed.** Tooling and documentation only.

| File | Status | What changed |
| --- | --- | --- |
| `tools/commit-plan.py` | **deleted** | The commit-plan generator is no longer part of the public project |
| `tools/package-project.py` | changed | No longer imports or requires a generator; accepts an externally prepared plan via `--plan FILE.md` and injects it at `.release-internal/commit-plan-*.md` |
| `README.md` | changed | `tools/` tree no longer lists the generator; documents `--plan` |
| `PACKAGING.md` | changed | §4c states the plan is injected from an external file and that no generator is published |
| `CHANGELOG.md` | changed | This section |

The archive layout, naming convention and exclusion rules are unchanged. The
public repository still ships `tools/package-project.py`, which remains
responsible for building the Full Project ZIP and injecting the plan.

---

## v1.7 — internal commit plan moved inside the archive

**No application files changed.** Packaging and documentation only.

| File | Status | What changed |
| --- | --- | --- |
| `tools/commit-plan.py` | changed | Now renders the plan in memory (`render()`); writes nothing to disk. Subject and description are derived from the real diff. Git commands rewritten for PowerShell 5.1 with a single-line commit. |
| `tools/package-project.py` | changed | Injects the plan at `resume-builder/.release-internal/commit-plan-YYYYMMDD-HHmmss.md`; `verify()` permits exactly that reserved path |
| `.gitignore` | changed | Adds `commit-plan-*.md` and `.release-internal/` so the newer filenames stay unstaged |
| `PACKAGING.md` | changed | §4c rewritten: the plan is now archive-only, not excluded |
| `README.md` | changed | Tree and packaging notes updated |
| `CHANGELOG.md` | changed | This section |

The separate-download commit plan is retired: it is no longer produced beside the
ZIP, is not written into the project directory, and `.release-internal/` is never
created on disk.

---

## v1.6 — header & brand identity redesign

**Visual-only change to the header.** No JavaScript was modified.

| File | Status | What changed |
| --- | --- | --- |
| `index.html` | changed | Header markup restructured into brand / document-settings / actions groups; inline SVG document logo replaces the "R" square |
| `css/style.css` | changed | New `--hdr-*` and `--logo-*` tokens in both palettes; header block rewritten as a three-part grid; group cards, refined controls, quiet Reset, responsive rules at 1020px and 560px |
| `docs/images/header-light.png`, `header-dark.png`, `header-mobile-light.png`, `header-mobile-dark.png`, `header-before-after.png` | added | Header screenshots and a before/after strip |
| `docs/images/screenshot.png`, `screenshot-dark.png` | changed | Re-captured with the new header |

Every existing control ID, `data-*` attribute, class hook (including
`.theme-icon` / `.theme-label`, which `syncThemeToggle()` writes to) and event
listener is unchanged. Verified: the A4 preview and the exported PDF are
pixel-identical to the previous build in both themes.

---

## v1.5 — documentation and release-management pass

**No application files changed.** Documentation, tooling and release artifacts.

| File | Status | What changed |
| --- | --- | --- |
| `README.md` | changed | Project tree now lists `tools/commit-plan.py`; `downloads/` described as holding internal commit plans too |
| `PACKAGING.md` | changed | New §4c documents why the commit plan is excluded from archives |
| `tools/commit-plan.py` | added | Generates the internal commit plan into `downloads/` |
| `.gitignore` | changed | Commit-plan pattern unanchored so it matches inside `downloads/` as well as the root |
| `CHANGELOG.md` | changed | This section |

Verified in this pass: README documents all ten required features, the paper-view
behaviour set and the packaging pages; the MIT statement and License section are
absent; no `LICENSE` file exists; all Markdown is UTF-8 without BOM. The commit
plan is absent from the ZIP and from the project root, and is git-ignored at both
the root and inside `downloads/`.

---

## v1.4 — `dist/` excluded, `.gitignore` enforced

**No application files changed.** Packaging and docs only.

| File | Status | What changed |
| --- | --- | --- |
| `tools/package-project.py` | changed | `dist/` added to `EXCLUDED_DIRS`; new `.gitignore` evaluator; archive verified against ignore rules; `--explain` flag; withheld-paths table in the changelog |
| `PACKAGING.md` | changed | Contract updated; `.gitignore` inspection section with validation results |
| `README.md` | changed | Notes that `dist/` is not shipped |
| `CHANGELOG.md` | changed | This section |

`dist/resume-builder.html` is no longer packaged — it is generated output and
git-ignored. `tools/build-preview.js` remains included, so it can be regenerated:

```bash
node tools/build-preview.js
```

---

## v1.3 — Packaging contract

**No application files changed.** This release only affects how the project is
packaged and documented.

| File | Status | What changed |
| --- | --- | --- |
| `tools/package-project.py` | new | Builds the contract-compliant Full Project ZIP |
| `PACKAGING.md` | new | The contract, exclusions, verification results, PowerShell notes |
| `downloads.html` | changed | Full Project button now points at the timestamped archive |
| `README.md`, `DOCUMENTATION.md` | changed | Package command + tool documentation |
| `CHANGELOG.md` | changed | This section |
| Application source (`index.html`, `css/`, `js/`, `dist/`) | **unchanged** | — |

Everything below is cumulative: the final zip already contains all of it.

---

## v1.2 — Paper views (glare control)

**Files to replace: `index.html`, `css/style.css`, `js/app.js`**

| File | Status | What changed |
| --- | --- | --- |
| `index.html` | **changed** | Paper control added to `.preview-toolbar` (~line 145) |
| `css/style.css` | **changed** | `--paper*` token palette; `.view-warm` / `.view-sepia` / `.view-night`; segmented-control styles; print reset |
| `js/app.js` | **changed** | Paper-view state + `setPaperView()`; `normalize()` drops `paperView` from imports |
| `PAPER-VIEWS.md` | new | Full spec of this feature |
| `docs/paper-*.png` | new | One screenshot per view |

Nothing else needs touching. `js/sample-data.js` is unchanged since v1.1, and
`tools/`, `dist/` are optional extras.

---

## v1.1 — Dark mode + your details

**Files to replace: `index.html`, `css/style.css`, `js/app.js`, `js/sample-data.js`**

| File | Status | What changed |
| --- | --- | --- |
| `index.html` | **changed** | Inline anti-flash theme script (11–21); `#theme-toggle` button (53–58) |
| `css/style.css` | **changed** | Dark palette `:root[data-theme="dark"]` (44–72); new UI tokens; paper accent isolation |
| `js/app.js` | **changed** | Theme module; `--resume-accent` instead of `--accent` |
| `js/sample-data.js` | **changed** | Your name, email, GitHub/LinkedIn (`sagarchandpa`) |
| `DARK-MODE.md` | new | Dark mode implementation notes |
| `docs/images/screenshot-dark.png` | new | Dark mode screenshot |

Bug fixed in this version: `renderContact()` was splitting the location field on
commas, so `Bhavnagar, Gujarat, India` broke into three contact items.

---

## v1.0 — Initial build

Everything: `index.html`, `css/style.css`, `js/app.js`, `js/sample-data.js`,
`README.md`, `DOCUMENTATION.md`, `PROJECT_REPORT.md`.

---

## If you only want the changed files

If your local project already matches an earlier version, replace **just these
three** and you are current:

```
index.html
css/style.css
js/app.js
```

Plus `js/sample-data.js` if you want the corrected sample resume.

---

## If you want the whole thing fresh

Unzip `resume-builder.zip` over your folder (or into an empty one) and you have
the complete project, including docs, screenshots and the dev server.

Verify after copying — open the app and check:

- [ ] The **Paper** control appears in the preview toolbar (v1.2)
- [ ] The 🌙 **Dark** button appears in the top bar (v1.1)
- [ ] `Load sample` fills in **Sagar Chandpa** (v1.1)
- [ ] The location reads `Bhavnagar, Gujarat, India` on one line (v1.1 bug fix)
