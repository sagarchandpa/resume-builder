# Photo support and the Sidebar template

How the profile photo is stored and displayed, how the two-column template divides
sections, and how those choices reach the exporters. Implementation: `js/app.js`,
`index.html`, `css/style.css`, and `js/export-core.js`.

---

## 1. Photo controls and privacy

The **Personal details** card has an **Add photo** control. Selecting an image
stores it in the resume as `state.photo`, a base64 data URL. The image is handled
in the browser: it is not uploaded to a server. The value travels with the resume
when it is autosaved to `localStorage` or exported/imported as JSON.

The upload accepts PNG, JPEG and WebP. It scales the image down to a maximum of
512 pixels on its longest side, then re-encodes it as WebP at quality 85. WebP
keeps transparency for cut-out portraits; PNG is the fallback if the browser
cannot encode WebP. The thumbnail and **Remove** control appear only while a photo
is present; **Change photo** opens the same file picker.

Loading a JSON file is not a way around validation. `normalize()` accepts only a
base64 `data:image/` URL with an allowed image subtype and a length no greater
than `MAX_PHOTO_CHARS` (1,200,000 characters). Invalid or oversized values are
replaced by the empty string. The upload path enforces the same size cap after
re-encoding.

### Sample data

**Load sample** includes the project owner's approved photo. It is stored as a
512-pixel WebP data URL in `js/sample-data.js`; this is intentional sample content,
not a remote image. The sample photo does **not** appear in the resume header by
default: the avatar setting is opt-in.

---

## 2. Avatar switch

The Design panel's **Header photo** control has Off and On buttons. It is disabled
until the resume has a photo. Off is the default, including for the sample, so
resumes that do not opt in keep the old header and the default exports stay
byte-identical. With the switch On, all five full-width templates draw a circular
64-pixel avatar in the header, with a ring in the resume accent colour.

Sidebar is the deliberate exception: its rail always shows the photo at 112
pixels, regardless of the Header photo switch. The switch remains available and
its state is retained when changing templates, so returning to a full-width
template restores the user's On/Off choice.

The setting is `state.design.showAvatar`, a strict boolean defaulting to `false`.
It is part of the resume data and is validated during `normalizeDesign()`; only
the literal `true` enables it. There is no additional localStorage key.

---

## 3. Sidebar layout

Sidebar is the sixth template. It has a fixed two-column split: a 210-pixel rail,
a 24-pixel gap, and the remaining width for the main column. The rail contains
the photo, name, title, contact information, Skills and Education. The main
column contains Summary, Experience and Projects.

The section membership is fixed, but ordering inside each column follows the
user's `sectionOrder`. Hidden sections are omitted from their assigned column;
hiding never deletes the data or moves a section to the other column. Personal
details are not part of `sectionOrder` and remain at the top of the rail.

This is an explicit layout family rather than a toggle that changes every
template. It keeps the existing five one-column designs intact and gives the
renderer a single predictable column split to maintain.

---

## 4. Rendering and export path

The normal templates render the photo only when both a valid photo exists and
`design.showAvatar` is true. Sidebar builds `.res-layout` with `.res-rail` and
`.res-main-col`; the rail calls the shared header renderer with the photo enabled.
The section filter applies ordering and visibility independently within each
column.

SVG serialization in `js/export-core.js` now supports image primitives. It emits
the data URL as an SVG `<image>`; circular portraits use a unique `clipPath` per
image and page. PNG and the programmatic PDF are derived from this SVG path, and
browser printing uses the rendered page directly. The image remains local to the
exported document; no network request is needed.

The Word exporter deliberately remains text-only. It does not add a photo to the
DOCX package, for either the avatar switch or Sidebar. Sidebar's content is still
included as linear text in the document; its visual two-column arrangement and
photo are not represented there. This is a documented format limitation, not a
failed export.

With the photo present but the avatar Off, the old DOM is unchanged. Pinned
baseline hashes in the export tests protect the default SVG, PNG and DOCX content
from accidental changes.

---

## 5. Data model

```js
{
  photo: "",                         // base64 image data URL; empty by default
  template: "sidebar",               // or one of the other five templates
  sectionOrder: [/* five body keys */],
  sectionHidden: [],
  design: {
    showAvatar: false                 // true only for opted-in full-width headers
  }
}
```

`photo` is resume content and accompanies JSON import/export. `showAvatar` is a
presentation choice saved inside `design`. Paper view and interface theme remain
separate UI preferences and are not affected by either feature.

---

## 6. Tests and limits

`tests/regression.spec.js` → `photo and sidebar template` (11 tests): blank
controls and disabled switch; sample photo and default Off; avatar persistence;
photo removal; downscaling and WebP encoding; invalid and oversized data; gallery
availability; fixed column membership; per-column ordering; and hidden sections.

`tests/export.spec.js` → `photo and sidebar in exports` (6 tests): default pinned
hashes with the photo present but Off; SVG image and clipping; PNG/PDF output;
DOCX's deliberate omission; valid Sidebar exports; and unique clip IDs on a long
multi-page resume.

The automated browser suite runs on Chromium. Other browser engines, touch-device
usability and print behavior outside Chromium have not been separately verified.
The photo is embedded in local browser storage and exports, so users should treat
resume files containing it as personal data.
