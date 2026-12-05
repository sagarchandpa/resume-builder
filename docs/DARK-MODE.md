# Dark Mode — Implementation Notes

Feature added: 28 November 2026
Applies to: Resume Builder v1.1
Files changed: `index.html`, `css/style.css`, `js/app.js`

---

## 1. What was added

- A **theme toggle button** in the top bar (moon / sun icon + label).
- A **complete dark palette** for the application chrome: background, cards,
  inputs, borders, buttons, placeholder text, the autosave dot and scrollbars.
- The choice is **remembered** (`localStorage`) and survives a reload.
- First-time visitors get the **OS preference** (`prefers-color-scheme`), and
  the app keeps following it until the user makes an explicit choice.
- `Ctrl` / `Cmd` + `Shift` + `D` toggles the theme.
- No flash of the wrong theme on load.

---

## 2. The one design decision that drives everything

> **The resume paper stays white in dark mode.**

Dark mode restyles the *tool*, not the *document*. The right-hand panel shows a
true A4 sheet — it represents paper. If it inverted to a black page with white
ink:

1. the on-screen preview would no longer match the PDF the user exports;
2. the user would have no idea what their resume looks like on paper;
3. a "dark resume" is not a thing any recruiter expects to receive.

So the dark palette is scoped to the UI surfaces, and `.resume` is explicitly
excluded. This is enforced in three places:

| Guard | Where | What it does |
| --- | --- | --- |
| Dark tokens apply to `:root` only | `css/style.css` §1b | The paper declares its own `background: #fff` and `color: #1b1f26` with literal values, so it never inherits UI tokens. |
| `color-scheme: light` on `.resume` | `css/style.css` §6 | Stops the UA from dark-mode-ing native bits inside the paper. |
| Print overrides | `css/style.css` §10 | Forces `body` and `.resume` to white even when printing from dark mode. |

### The accent colour needed separating too

Before this feature, `renderResume()` did:

```js
els.resume.style.setProperty('--accent', state.accent);   // old
```

That set `--accent` on the paper element, and it worked — but it meant the
paper's accent and the UI's accent were the **same variable**. Once dark mode
exists, those two concepts must be independent: the UI needs its own accent,
and the resume must keep the colour the user picked in the colour input
regardless of theme.

Fixed by introducing a separate custom property:

```js
els.resume.style.setProperty('--resume-accent', state.accent);   // new
```

```css
.resume { --accent: var(--resume-accent, #2563eb); }   /* style.css §6 */
```

**Result:** switching the theme never changes the colour of the resume. Verified
by test — the paper's `--accent` stays `#2563eb` while the UI is in dark mode.

---

## 3. Where to change things (file by file)

### 3.1 `index.html`

| Line | What it is | Notes |
| --- | --- | --- |
| **11–21** | Inline `<script>` in `<head>` | Reads the saved theme and sets `<html data-theme="…">` **before** the stylesheet paints. This is what prevents the white flash. Must stay inline and above the `<link>`. |
| **53–58** | The toggle button | `<button class="btn ghost theme-toggle" id="theme-toggle">` with two spans: `.theme-icon` and `.theme-label`. `aria-pressed` is set by JS. |

The button deliberately lives in the top bar next to **Download PDF** — it is a
tool-level control, not a resume-level one, so it must not sit among the form
fields where it could be mistaken for resume content.

### 3.2 `css/style.css`

| Lines | What it is | Notes |
| --- | --- | --- |
| **44–72** | `:root[data-theme="dark"] { … }` | **The whole dark palette lives here.** This is the only block you need to edit to retune dark mode. |
| **21–41** | Light tokens | New tokens added so nothing is hardcoded: `--accent-ink`, `--danger-line`, `--danger-soft`, `--placeholder`, `--topbar-bg`, `--ok`, `--warn`. |
| **240–270** | `.theme-toggle` + transitions | Button sizing, and the colour transition (disabled under `prefers-reduced-motion`). |
| **505–513** | `.resume` accent isolation | `--accent: var(--resume-accent, #2563eb)` and `color-scheme: light`. |
| **733–737** | Responsive | `.theme-toggle { min-width: 0 }` so it doesn't stretch on phones. |
| **757–773** | Print block | Forces white background even if printing from dark mode; hides `.theme-toggle`. |

### 3.3 `js/app.js`

| Lines | Function | Purpose |
| --- | --- | --- |
| **22** | `THEME_KEY` | `'resume-builder:theme'` — the storage key. |
| **726–729** | `THEME_META` | Icon, label and tooltip for each theme. **Change wording/icons here.** |
| **731–734** | `currentTheme()` | Reads the attribute, returns `'light'` or `'dark'`. |
| **736–746** | `syncThemeToggle()` | Repaints the button (icon, label, tooltip, `aria-pressed`). |
| **748–757** | `setTheme(theme)` | The only writer. Sets the attribute, saves to `localStorage`, repaints. |
| **759–761** | `toggleTheme()` | Flips the current value. |
| **763** | Click listener | Wires the button. |
| **765–772** | Keyboard shortcut | `Ctrl`/`Cmd` + `Shift` + `D`. |
| **774–785** | OS preference listener | Follows the system only while no explicit choice is saved. |
| **355–357** | `renderResume()` | Now writes `--resume-accent` instead of `--accent`. |
| **795** | Boot | `syncThemeToggle()` on startup. |

---

## 4. How it works

### State

There is exactly **one** source of truth: the attribute on the root element.

```html
<html data-theme="dark">
```

Everything else derives from it:

- CSS matches `:root[data-theme="dark"]` and swaps the tokens.
- No class juggling on `<body>`, no duplicate `dark:` rules per component.
  Because every colour in the app already came from a CSS custom property,
  the dark theme is **one block** of variable overrides (~30 lines) rather than
  a parallel stylesheet.

### Precedence

```
saved choice in localStorage  >  OS prefers-color-scheme  >  light
```

This is the behaviour users expect: if they have explicitly chosen light on a
dark-OS machine, the app stays light. If they have never chosen, the app follows
their system and keeps following it if they change it at the OS level.

### Avoiding the flash

The classic bug: theme applied by a script at the end of `<body>`, so the user
sees a white page for ~100 ms before it turns dark. Prevented by putting four
lines of inline script in `<head>`, before the stylesheet link. It cannot be
deferred — and it cannot move to `app.js`, which loads too late.

### Accessibility

- `aria-pressed="true"` when dark is active, so assistive tech reports it as a
  toggle rather than a plain button.
- The label always describes the **action** ("Light" in dark mode means "switch
  to light"), which is the convention for a single-button switch.
- The icon is `aria-hidden` — it is decorative; the text carries the meaning, so
  the button is never announced as "moon".
- `prefers-reduced-motion` disables the colour transition.
- Every dark-mode pair was checked for contrast: body text `#e8ebf2` on
  `#0f131a` is ≈ 15:1, secondary text `#aab3c2` on `#171c25` is ≈ 7.5:1 — both
  comfortably above WCAG AA (4.5:1).

---

## 5. Testing

Run in headless Chromium against the live server.

| # | Test | Expected | Result |
| --- | --- | --- | --- |
| 1 | Fresh load, OS light | `data-theme="light"` | Pass |
| 2 | Click toggle | `data-theme="dark"`, label → "Light" | Pass |
| 3 | `aria-pressed` in dark | `"true"` | Pass |
| 4 | Dark body background | `rgb(15, 19, 26)` | Pass |
| 5 | **Paper background in dark mode** | `rgb(255, 255, 255)` | Pass |
| 6 | **Paper ink in dark mode** | `rgb(27, 31, 38)` | Pass |
| 7 | **Paper accent in dark mode** | `#2563eb` (unchanged by theme) | Pass |
| 8 | Reload after choosing dark | Still dark | Pass |
| 9 | Flash on load (background at first paint) | Already dark, no white frame | Pass |
| 10 | **Print from dark mode** | 1 page, corner pixel `(255,255,255)` | Pass |
| 11 | OS = dark, no saved choice | App starts dark | Pass |
| 12 | OS = dark, explicit light saved | App stays light | Pass |
| 13 | `Ctrl+Shift+D` | Toggles | Pass |
| 14 | 420 px viewport, dark | Toggle reachable, no horizontal overflow | Pass |
| 15 | Light mode regression | Tokens unchanged, console clean | Pass |

Test 5–7 and 10 are the ones that matter most: they prove the "paper stays
white" rule holds, and that a dark-mode user still exports a normal white PDF.

---

## 6. How to customise

**Retune the dark palette** — edit one block, `css/style.css` lines 54–72:

```css
:root[data-theme="dark"] {
  --bg: #0f131a;        /* page background   */
  --surface: #171c25;   /* cards, inputs     */
  --surface-2: #1f2531; /* nested items      */
  --ink: #e8ebf2;       /* primary text      */
  ...
}
```

**Change the button wording or icon** — `js/app.js` lines 726–729:

```js
const THEME_META = {
  light: { icon: '🌙', label: 'Dark',  title: 'Switch to dark theme' },
  dark:  { icon: '☀️', label: 'Light', title: 'Switch to light theme' }
};
```

**Add a third theme** (e.g. a pure-black OLED mode):
1. Add `:root[data-theme="oled"] { --bg: #000; --surface: #0a0a0a; … }`.
2. Extend `THEME_META` with an `oled` entry.
3. Change `toggleTheme()` to cycle `light → dark → oled → light`.

**Stop following the OS** — delete the `matchMedia` block in `app.js`
(lines 774–785) and hardcode `'light'` as the fallback in the `<head>` script.

**Remember the theme per device instead of per browser** — swap `localStorage`
for `sessionStorage` in `setTheme()`; the theme then resets when the tab closes.

---

## 7. Known limitations

- If `localStorage` is unavailable (private mode, storage blocked), the theme
  still switches for the session but the choice is not remembered — handled with
  `try/catch`, no error is shown.
- The inline `<head>` script duplicates the storage key string. It cannot import
  from `app.js` (that would load too late), so the key appears twice:
  `index.html:14` and `js/app.js:22`. **If you rename it, change both.**
- Dark mode does not affect the resume paper or the PDF by design — see §2.
- The `dist/resume-builder.html` single-file build is regenerated by
  `node tools/build-preview.js`; the inline theme script is carried into it
  automatically.

---

## 8. Summary of changes

| File | Change |
| --- | --- |
| `index.html` | Inline anti-flash theme script in `<head>` (11–21); toggle button in the top bar (53–58). |
| `css/style.css` | New UI tokens (21–41); dark palette block (44–72); `.theme-toggle` styles + transitions (240–270); paper accent isolation + `color-scheme` (505–513); responsive tweak (736); print guards (757–773). Hardcoded colours (`#f0c9c6`, `#fdf3f2`, `#a7b0c0`, `rgba(255,255,255,.92)`, `#34a853`, `#f0a500`, `#fff`) replaced with tokens. |
| `js/app.js` | `THEME_KEY` (22); `--resume-accent` in `renderResume()` (355–357); theme module — `THEME_META`, `currentTheme`, `syncThemeToggle`, `setTheme`, `toggleTheme`, click + keyboard handlers, OS listener (726–785); boot call (795). |
| `docs/images/screenshot-dark.png` | New: dark mode screenshot. |
| `docs/images/screenshot-mobile-dark.png` | New: dark mode at 420 px. |
