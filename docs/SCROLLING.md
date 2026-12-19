# Scrolling architecture

How the editor and the preview scroll independently, and the scrollbar styling.
Companion to `css/style.css` §2b (scrollbars) and §3b (the application shell).

---

## 1. The layout

The app fills the viewport and never page-scrolls on desktop. The editor and sheet
have two main scroll boundaries; when the Template picker is open, its tall gallery
gets a third, bounded scroll region so the lower row does not disappear below the
viewport:

```
body                     height: 100dvh, overflow: hidden, flex column
├─ .topbar               flex: 0 0 auto
└─ .layout               flex: 1 1 auto, min-height: 0   (grid, two columns)
   ├─ .form-panel        overflow-y: auto     <-- the editor scrolls here
   └─ .preview-panel     flex column, min-height: 0
      ├─ .preview-toolbar      flex: 0 0 auto  (pinned)
      ├─ .template-picker      flex: 0 0 auto  (pinned)
      │  └─ .template-gallery  max-height: min(70vh, 560px), overflow-y: auto
                                               <-- only while the picker is open
      └─ .paper-wrap      flex: 1 1 auto, min-height: 0, overflow-y: auto
                                               <-- the preview scrolls here
```

Below **900px** the panels stack, the body returns to normal page flow
(`height: auto; overflow: visible`) and both panels go `overflow: visible`. That
is **one natural page scroll** — two capped, independently scrolling panels on a
phone would mean two scrollbars and a scroll trap.

---

## 2. The rules that make it work

- **`min-height: 0` on every nested flex container.** A flex item defaults to
  `min-height: auto` — "never shrink below my content" — and with that default
  `overflow-y: auto` on the child never activates; the child just grows and the old
  page-level scroll comes back. This is the single most important line in the
  whole layout.
- **`.form-panel > * { flex: 0 0 auto; }`.** The cards are flex items and default
  to `flex-shrink: 1`, so without this they are *squashed* to fit the panel instead
  of overflowing it — a 900px card rendered at 199px, clipping every field.
- **`100dvh`, not `100vh`.** `vh` measures the viewport with mobile browser chrome
  retracted, so the bottom of the layout would sit off-screen.
- **`overscroll-behavior: contain`** on both panels stops a wheel gesture at the
  end of one panel from chaining into the other. The open template gallery uses
  the same rule to keep its scroll local.
- **The template gallery is bounded, not the picker.** `.template-gallery` uses
  `max-height: min(70vh, 560px)` with `overflow-y: auto`; the header stays pinned
  and every card can be reached without moving the sheet. At narrow widths the
  cards keep their existing horizontal strip layout.
- **`scrollbar-gutter: stable`** so content does not shift sideways when a bar
  appears.
- **`.paper-wrap` keeps `overflow-x: auto`.** Below roughly 1352px the 794px A4
  sheet is wider than the column; that is pre-existing and scrolls inside the
  panel rather than pushing a page-level scrollbar.
- **`@media print` undoes all of it** — `body { display: block; overflow: visible }`,
  `.paper-wrap { overflow: visible }` — so printing produces one continuous
  document rather than a viewport-locked column.

---

## 3. The scrollbar

One custom style covers the editor, the preview, textareas, the template gallery
and the preview overlay.

**Two mechanisms, deliberately not both at once:**

| Engine | Mechanism |
| --- | --- |
| Chromium / Safari | `::-webkit-scrollbar` — 10px, rounded |
| Firefox | `scrollbar-color` + `scrollbar-width: thin` |

The Firefox pair is wrapped in `@supports not selector(::-webkit-scrollbar)`. That
gate is **required, not cosmetic**: a Chromium that supports `scrollbar-color`
ignores `::-webkit-scrollbar` entirely and draws its own bar. Measured — with both
applied, it reserved its native 15px and painted nothing of a 24px test bar.

**Slim but grabbable:** the thumb carries a 2px transparent border painted in the
track colour, so the visible thumb is ~6px inside a full-width 10px hit area.

**Colours are tokens per theme**, so the bar follows light/dark rather than being
hardcoded dark:

```
--scroll-size: 10px      --scroll-radvidus: 999px
--scroll-track           --scroll-thumb
--scroll-thumb-hover     --scroll-thumb-active
```

Contrast of the thumb against its track: **1.56:1** (light) and **1.88:1** (dark)
at rest, rising to **3.1:1** while dragging. States are colour-only — no
gradients, glow or animation.

A browser that understands neither mechanism keeps its native scrollbar. That is
the intended fallback, not a failure.

---

## 4. Testing

`tests/regression.spec.js` → `scrolling` (6 tests): the two panels scroll
independently (verified by element coordinates, not just scroll offsets), the page
itself is locked on desktop, cards are never squashed, long resumes scroll inside
the preview, textareas keep their own scrolling, phones fall back to one page
scroll, and the custom 10px bar is the one in force.

**Limitation worth knowing:** headless Chromium painted no scrollbar pixels at
all — not even for a literal `red` test bar — so the bar's *appearance* is
verified by computed style, reserved width and token contrast, not by screenshot.
Firefox could not be tested; only Chromium is installed.
