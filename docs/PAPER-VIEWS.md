# Paper Views — Glare Control for the Preview Sheet

Feature added: 28 November 2026
Applies to: Resume Builder v1.2
Files changed: `index.html`, `css/style.css`, `js/app.js`

---

## 1. The problem

A4 on screen at 96 dpi is `794 × 1123 px` of pure `#ffffff`. On a backlit
display that is the brightest object in the interface — relative luminance
**1.000**, against roughly 0.75 for a typical light UI surface. The eye adapts to
the brightest thing in the field of view, so a full-white sheet:

- creates glare and eye fatigue during long editing sessions;
- makes the form on the left feel dim and washed out by comparison;
- is especially uncomfortable at night, where it defeats the point of dark mode.

The obvious fix — "just make the paper dark" — breaks something important: the
screen must still tell the truth about what will be printed.

---

## 2. The decision

**Give the user four presentations of the paper, and guarantee that none of them
affects the export.**

The preview is a *rendering* of a document whose real colour is white. So the
app separates two questions that were previously the same thing:

| Question | Who answers it | Where it lives |
| --- | --- | --- |
| How should the sheet look **on my screen**? | The user, via a 4-way control | `paperView` + a class on `#resume`, `localStorage` |
| How should the sheet look **on paper / in the PDF**? | Nobody — it is always white | The print block in `style.css` §10 |

This is the same principle as a photo editor's "view" vs "export" separation, or
a code editor's syntax colour scheme: presentation is adjustable, the artefact is
not.

---

## 3. The four views

| View | Paper | Ink | Luminance | Body contrast | Purpose |
| --- | --- | --- | --- | --- | --- |
| **White** | `#ffffff` | `#1b1f26` | 1.000 | 16.4:1 | Default. Exactly what prints. |
| **Warm** | `#f8f5ef` | `#1e1c18` | 0.915 | 15.6:1 | The main glare fix. Faint ivory — removes the sting of pure white without the page reading as "tinted". |
| **Sepia** | `#f2e8d5` | `#2b2418` | 0.814 | 12.7:1 | Low-glare reading mode, for night or dim rooms. |
| **Night** | `#161a21` | `#e7eaf0` | 0.010 | 14.5:1 | Dark page for dark-mode users. |

Measured relative luminance (WCAG formula) drops from **1.000 → 0.915 → 0.814 →
0.010**. That is the actual glare reduction, not a guess. All four keep body
contrast well above WCAG AAA (7:1).

### Why "Warm" is the default suggestion for glare

Sepia and night are dramatic, and dramatic views stop the preview from matching
what you'll see when the resume is opened as a PDF by a recruiter. Warm is the
narrowest possible deviation: it cuts the glare by ~9% luminance while a reader
comparing the screen to the printed page would not notice a colour shift.

### Night view's accent handling

A user's accent (`#2563eb` by default) is chosen to sit on white. On `#161a21` it
drops to about 2.1:1 contrast — unreadable. The night view therefore mixes the
accent toward white:

```css
.resume.view-night {
  --paper-accent: color-mix(in srgb, var(--accent) 55%, #ffffff);
}
```

yielding `#8795f4`-style values at ~7:1. **This is a preview-only adjustment.**
The exported PDF uses the user's exact accent, because print resets
`--paper-accent: var(--accent)`.

---

## 4. How it works

### 4.1 Tokens instead of literals

The paper previously used hardcoded colours (`#fff`, `#1b1f26`, `#4b5363`,
`#d8dee9`, …) scattered across `.res-contact`, `.res-section-title`,
`.res-bullets` and each template. Those are now tokens declared on `.resume`:

```css
.resume {
  --paper: #ffffff;
  --paper-ink: #1b1f26;          /* body text           */
  --paper-ink-soft: #2b303a;     /* bullets, paragraphs */
  --paper-ink-mid: #4b5363;      /* contact, sub-lines  */
  --paper-ink-faint: #6b7484;    /* dates / meta        */
  --paper-rule: #d8dee9;         /* section underline   */
  --paper-rule-strong: #c9cfda;  /* classic rules       */
  --paper-rule-soft: #e3e8f1;    /* modern rules        */
  --paper-rule-compact: #cfd6e2;
  --paper-placeholder: #aab3c2;
  --paper-accent: var(--accent);
}
```

Each view overrides **only these variables**:

```css
.resume.view-warm  { --paper: #f8f5ef; --paper-ink: #1e1c18; … }
.resume.view-sepia { --paper: #f2e8d5; --paper-ink: #2b2418; … }
.resume.view-night { --paper: #161a21; --paper-ink: #e7eaf0; … }
```

**Consequence:** a view can never break the layout. Spacing, font sizes, page
width and template rules are untouched — only colour changes. Adding a fifth
view is ~12 lines of variables.

### 4.2 The switch

A single class on the paper element, driven by `setPaperView()`:

```js
els.resume.className =
  'resume template-' + state.template +
  (paperView !== 'white' ? ' view-' + paperView : '');
```

The segmented control in the preview toolbar has `data-paper-view="white|warm|sepia|night"`
on each button; `aria-pressed` marks the active one.

### 4.3 The export guarantee

The critical rule. In the print block, **the tokens themselves are reset** —
not just `background`/`color`. Resetting only those two would leave the rule
lines and body text in their sepia/night values:

```css
@media print {
  .resume,
  .resume.view-warm,
  .resume.view-sepia,
  .resume.view-night {
    --paper: #ffffff;
    --paper-ink: #1b1f26;
    --paper-ink-soft: #2b303a;
    --paper-ink-mid: #4b5363;
    --paper-ink-faint: #6b7484;
    --paper-rule: #d8dee9;
    --paper-rule-strong: #c9cfda;
    --paper-rule-soft: #e3e8f1;
    --paper-rule-compact: #cfd6e2;
    --paper-accent: var(--accent);
    background: #fff !important;
    color: #1b1f26 !important;
    color-scheme: light;
  }
}
```

Note the selector list. The view classes are `.resume.view-warm` (specificity
0,2,0) which *outranks* a bare `.resume` (0,1,0). Naming them explicitly is what
makes the reset win — this was a real bug found during development, where the
night paper leaked into the PDF.

---

## 5. Where to change things

| What | Where |
| --- | --- |
| **The paper palette (defaults)** | `css/style.css` — `.resume` block, `--paper*` tokens (~line 589) |
| **A view's colours** | `css/style.css` — `.resume.view-warm` (~626), `.view-sepia` (~641), `.view-night` (~656) |
| **The export reset** | `css/style.css` — print block, "THE EXPORT GUARANTEE" (~line 918) |
| **The buttons** | `index.html` — `.paper-controls` in `.preview-toolbar` (~line 145) |
| **The rules/logic** | `js/app.js` — §8 "Paper view", ~lines 745–790 |
| **Which views exist** | `js/app.js` — `PAPER_VIEWS` array (line 27) |
| **Persistence key** | `js/app.js` — `PAPER_VIEW_KEY` (line 23) |
| **Auto-pairing with dark mode** | `js/app.js` — boot section (~line 880) |

### Adding a fifth view ("draft", "blueprint", …)

1. Add the name to `PAPER_VIEWS` in `app.js`.
2. Add `.resume.view-draft { --paper: …; --paper-ink: …; }` in `style.css`.
3. Add the button in `index.html`:
   ```html
   <button type="button" data-paper-view="draft" aria-pressed="false">Draft</button>
   ```
4. Add a swatch: `.segmented button[data-paper-view="draft"] { --swatch: #eef2ff; }`
5. Add the class to the print reset selector list — **do not skip this.**

---

## 6. Behaviour details

### Persistence, and why it isn't in the JSON

The choice is saved under its own key:

```
resume-builder:paper-view   →  'white' | 'warm' | 'sepia' | 'night'
```

It is deliberately **not** part of the resume JSON. `state.paperView` exists in
memory only, and `normalize()` strips it from anything imported:

```js
delete merged.paperView;
```

Two reasons: a resume file should describe content, not the appearance of
someone's monitor; and a resume imported from a colleague must not repaint your
own editor. Verified — the exported JSON never contains `paperView`.

### First-visit auto-pairing

If the app opens on a dark system and the user has never chosen a paper view, it
selects **Night** automatically, so a dark-mode user isn't hit with a white
sheet. This only fires when no saved choice exists — once the user picks
anything, the app never overrides them again.

### What "at creating time" already means here

The choice is live during creation: switch views at any point, keep typing, and
the sheet stays in that view. It is not a post-hoc preview toggle applied to
finished output — there is only one document, always editable, rendered four
possible ways.

---

## 7. Testing

| # | Test | Expected | Result |
| --- | --- | --- | --- |
| 1 | Switch to each view | Correct class + paper colour | Pass |
| 2 | Warm luminance | `< 1.0`, visibly less glare | Pass (0.915) |
| 3 | Sepia luminance | Lower again | Pass (0.814) |
| 4 | Night paper/ink | Inverted, still readable | Pass (14.5:1) |
| 5 | Night accent | Mixed toward white, legible | Pass (`color-mix` → `#8795f4`) |
| 6 | Body contrast, all views | ≥ 7:1 (WCAG AAA) | Pass (12.7–16.4:1) |
| 7 | Layout unchanged by view | Same geometry | Pass |
| 8 | **Export from each of the 4 views** | **Pixel-identical PDFs** | Pass — 1 distinct hash |
| 9 | Exported PDF corner pixel | White | Pass `(255,255,255)` |
| 10 | View survives reload | Restored | Pass |
| 11 | `aria-pressed` tracking | Exactly one true | Pass |
| 12 | View absent from exported JSON | No `paperView` key | Pass |
| 13 | Dark OS, first visit | Auto-selects Night | Pass |
| 14 | Explicit choice vs dark OS | Choice wins | Pass |
| 15 | Console errors | None | Pass |

Test 8 is the one that matters. All four views were printed to PDF and the
rendered page image hashed:

```
white   px-hash=0cba118fe1e3ee60
warm    px-hash=0cba118fe1e3ee60
sepia   px-hash=0cba118fe1e3ee60
night   px-hash=0cba118fe1e3ee60   → 1 distinct render
```

The glare control is cosmetic on screen and invisible in the artefact.

---

## 8. Known limitations

- `color-mix()` (used by the night accent) needs a 2023+ browser. Where it is
  unsupported, `--paper-accent` falls back to the raw accent, which is legible
  but low-contrast on the night page.
- Separating "view" from "export" means a user *can* print from sepia and be
  surprised that the output is white. Mitigated by the persistent note beside
  the control — "Preview only — export stays white".
- The views adjust paper colour only. They do not dim the *screen*; that remains
  the OS/brightness control's job.
- If a user genuinely wants a tinted resume file, this app deliberately does not
  do it. That would be a template/style change, not a view — add it as its own
  template instead, so it is recorded in the document and appears in the export.

---

## 9. Summary of changes

| File | Change |
| --- | --- |
| `css/style.css` | `--paper*` token palette on `.resume` (~589); three view blocks `.view-warm` / `.view-sepia` / `.view-night` (~626–670); every paper-internal literal (`#4b5363`, `#2b303a`, `#d8dee9`, `#c9cfda`, `#e3e8f1`, `#cfd6e2`, `#aab3c2`, `#444a56`) replaced with tokens; `.paper-controls` + `.segmented` styles (~241); `transition` on `.resume`; print reset now targets the view classes too (~918). |
| `index.html` | Segmented paper control in `.preview-toolbar` (~145), with a live "export stays white" note. |
| `js/app.js` | `PAPER_VIEW_KEY` / `PAPER_VIEWS` constants (23, 27); `paperView` in the in-memory state only (70); `normalize()` strips it from imports (90); class composition in `renderResume()` (~373); paper-view module — `setPaperView()` + button wiring (§8, ~745–790); boot restore + dark-OS auto-pairing (~865–885). |
| `docs/images/paper-white.png` etc. | Four new screenshots, one per view. |
| `docs/images/screenshot-paper-warm.png` | Light UI + warm paper (the glare use case). |
| `docs/images/screenshot-paper-night.png` | Dark UI + night paper. |
