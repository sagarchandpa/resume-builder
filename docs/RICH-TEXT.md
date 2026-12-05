# Rich text & bullet formatting

Bold, italic, underline, bulleted lists and numbered lists in the description
fields — with the stored resume staying plain text. Companion to
`js/richtext.js`, the floating toolbar in `js/app.js`, and `js/export-core.js`.

---

## 1. The decision this feature rests on

The editor is built on `<textarea>`. A true WYSIWYG editor (`contenteditable`)
would mean replacing the field layer, storing HTML, sanitising every paste, and
migrating every existing save — while putting every existing form interaction at
risk. So formatting is written as **Markdown-style markers in the existing
textarea**, and the live preview is the styled view.

```
I built **responsive** layouts and _tested_ them.
- Reduced load time by 40%
- Led a team of 3
1. First numbered point
2. Second numbered point
```

| Marker | Result |
| --- | --- |
| `**text**` | **bold** |
| `*text*` or `_text_` | *italic* |
| `__text__` | underlined |
| `- text` at line start | bulleted list |
| `1. text` at line start | numbered list |

What this buys, concretely:

- **The stored value is still a plain string**, so every resume saved before this
  feature is already valid. No migration, no version field, no new storage key.
- **The textarea is still a textarea**, so undo history, IME, paste, selection and
  the existing `input` handlers keep working untouched — nothing to re-implement.
- **The markup is produced by one module**, not typed by the user.

---

## 2. Fields in scope

Multiline description fields only:

| Field | State key |
| --- | --- |
| Professional summary | `summary` |
| Experience highlights | `experience[].summary` |
| Education details | `education[].details` |
| Project description | `projects[].description` |

Single-line fields (name, email, company, dates, links) stay plain. Bolding an
email address helps nobody, and the toolbar would end up in eighteen cramped
inputs.

---

## 3. Safety

**Input is escaped first, then markers are matched on the escaped text.** The only
tags `js/richtext.js` can emit are `<strong>`, `<em>`, `<u>`, `<ul>`, `<ol>`,
`<li>` and `<span class="res-num">`. No fragment of user input can become a tag or
an attribute, so there is no sanitiser whose allow-list could drift and no XSS
surface to reason about.

```
input :  <script>alert(1)</script> and **bold**
output:  &lt;script&gt;alert(1)&lt;/script&gt; and <strong>bold</strong>
```

Verified by typing `<script>window.__pwned = 1</script>` and
`<img src=x onerror=...>` into a real field and asserting that nothing executed,
no `<script>` or `<img>` exists in the sheet, and the text renders literally.

Unbalanced or stray markers render as literal characters — `5 * 3 = 15` and a
half-typed `**unfinished` are not formatting.

---

## 4. The toolbar

One floating bar, positioned above whichever rich field has focus, rather than one
toolbar under every textarea. It is `position: fixed` and placed with the field's
`getBoundingClientRect()`.

- **B / I / U** wrap the selection; pressing the same button again **unwraps** it.
  That is what satisfies "allow users to remove formatting" without a separate
  clear button.
- With no selection, an empty `****` pair is inserted and the caret placed between
  the markers, so typing continues in bold.
- **• List / 1. List** convert the selected lines, and pressing the active one turns
  it back into plain paragraphs. Switching from bullets to numbers rewrites the
  prefix rather than nesting a second list.
- With a collapsed caret the list buttons act on **that line only**, which is what
  every word processor does. Select several lines to convert several.
- `mousedown` on the toolbar is prevented so the textarea never loses its
  selection.

**Shortcuts** (`Ctrl`/`Cmd` + `B`, `I`, `U`) are bound only while a rich field has
focus, so they do not hijack the browser elsewhere. Lists have no shortcut —
browsers and the OS claim most of the letters that would make sense.

Every operation goes through `setRangeText()`, which preserves native undo history
**and** fires a native `input` event — so the existing save/render pipeline runs
with no special case.

---

## 5. Rendering

- Blocks: consecutive `- ` lines become one `<ul>`, consecutive `1. ` lines one
  `<ol>`, other lines a paragraph. Paragraphs and lists coexist in a single field.
- Numbered markers are a real inline `<span class="res-num">1.</span>`, **not**
  `::marker`. The vector walker captures ordinary inline text, so the numbers
  survive into SVG, PNG and PDF; `::marker` would have been invisible to it.
  The literal number the user typed is preserved, so `1. 1. 1.` stays as written.
- Styling uses the same `--sheet-scale` tokens as everything else, so all five
  templates stay consistent.
- A numbered list uses the **same 16px padding-left** as a bullet list, measured to
  sit on the same vertical line. There is deliberately **no** negative
  `text-indent` for a hanging indent: the SVG walker lays text out from the box's
  content edge, so a negative indent would look right in the preview and wrong in
  every export.

---

## 6. Exports

| Format | How formatting reaches it | Code changed |
| --- | --- | --- |
| SVG | `specOf()` already read weight and italic per inline token; underline added to the spec and serialiser | `js/export-core.js` |
| PNG | Rasterises the SVG | **None** |
| PDF | Rasterises the SVG, so it inherits weight, italic, underline and the numbers | **None** |
| DOCX | `runsFromHtml()` walks the parser's tags into real `<w:b/>`, `<w:i/>`, `<w:u/>` runs; a decimal `abstractNum` for numbered lists | `js/export-docx.js` |

The PDF is an image of the SVG — that was already true, and it is why formatting
"just works" there. The standing limitation is unchanged: **PDF text is not
selectable**. Use the browser's own print dialog when the text layer matters.

### Why `runsFromHtml()` walks tags, not markers

The first version re-scanned the raw text for asterisks. By that point the parser
had already converted them to `<strong>`, so Word received the tags **as literal
text** — `<w:t>&lt;strong&gt;bold&lt;/strong&gt;</w:t>`. Walking the parsed tags
fixed it and gets nesting right for free.

### `numbering.xml` stays conditional

The decimal `abstractNum` and its `numId`s are emitted **only when a numbered list
exists**. Without that condition, every Word export would have carried an unused
definition and the package would no longer match the previous release byte for
byte.

---

## 7. Backward compatibility, and how it is guaranteed

Old saves are plain text with no markers. The parser runs on them, finds nothing,
and reproduces the previous output exactly. Two details made that true:

- **Experience highlights were always one bullet per line**, marker or not. A
  `linesAreBullets` option reproduces that instead of requiring `- ` prefixes.
  Checked against the old renderer on ten inputs — empty, plain, multiline,
  prefixed, bullet characters, mixed, entities, trailing and leading blank lines —
  **10/10 byte-identical**.
- **Summary, education details and project descriptions** use the parser's
  paragraph output, which is the same `<div class="res-para">` wrapper the old code
  emitted.

Pinned regression tests assert the default output is unchanged: SVG, PNG,
`word/document.xml` **and** `word/numbering.xml` all match the hashes from before
this feature existed.

There is one deliberate difference: a stray line beginning `1. ` inside
**highlights** now renders as a numbered item rather than a bullet. That is the
feature, and it only triggers on text that already looked numbered.

---

## 8. Limits

- **No colour, size or font controls in the text.** The Design panel owns those;
  two systems fighting over appearance is how a resume ends up looking like a
  ransom note.
- **No nested lists.** One level, matching what a resume actually needs.
- **No bold on the name or job title** — they are single-line fields, styled by the
  template and the Design panel.
- The editor shows markers rather than styled text; the preview beside it is the
  formatted view. That is the trade this whole design is built on.
- Undo is the browser's own; the toolbar does not keep a separate history.
- Not tested with a screen reader, and not tested in Firefox or Safari — only
  Chromium is installed.
