# Documentation

Everything explanatory lives in this folder. [`../README.md`](../README.md) is the
front door — what the app is, how to run it, and the screenshots — and
[`../CHANGELOG.md`](../CHANGELOG.md) is the release history. The rest is here.

---

## Start with these

| Document | Read it when you want to… |
| --- | --- |
| [`DOCUMENTATION.md`](DOCUMENTATION.md) | understand the whole app: data model, function reference, render pipeline, export pipeline, and the extension guide |
| [`PROJECT_REPORT.md`](PROJECT_REPORT.md) | read the aims, the design decisions behind them, and the conclusions |

## Feature documents

One file per sizeable feature, each covering what the user can do, the data model,
**how it works and why it is built that way**, the traps that were measured and
ruled out, how it is tested, and what was not verified.

| Document | Feature |
| --- | --- |
| [`DESIGN-CUSTOMIZATION.md`](DESIGN-CUSTOMIZATION.md) | The Design panel: fonts, sizes, palettes, spacing, page margin, header alignment and photo switch |
| [`PHOTOS-AND-SIDEBAR.md`](PHOTOS-AND-SIDEBAR.md) | Photo storage, avatar behavior, the Sidebar split and export limitations |
| [`SECTION-ORDERING.md`](SECTION-ORDERING.md) | Dragging or keying the five body sections into any order |
| [`SECTION-VISIBILITY.md`](SECTION-VISIBILITY.md) | Hiding a section from the resume without deleting its content |
| [`RICH-TEXT.md`](RICH-TEXT.md) | Bold, italic, underline and lists in the description fields |
| [`SCROLLING.md`](SCROLLING.md) | The viewport shell, both scroll boundaries, and the custom scrollbar |
| [`PREVIEW.md`](PREVIEW.md) | The full-screen A4 preview layer |
| [`DARK-MODE.md`](DARK-MODE.md) | The interface theme, and what dark mode deliberately does not touch |
| [`PAPER-VIEWS.md`](PAPER-VIEWS.md) | White, warm, sepia and night paper, and the guarantee that paper never reaches an export |
| [`EXPORTS.md`](EXPORTS.md) | PDF, Word, SVG and PNG: how each is produced, and its limits |

## Reference

| Document | Covers |
| --- | --- |
| [`PACKAGING.md`](PACKAGING.md) | The Full Project ZIP contract, and how the packaging tool applies it |

`images/` holds every screenshot these documents use. The main README has one
full-page screenshot, `screenshot-dark.png`, captured from the current Load sample
with both the interface and the resume paper in Night mode. It includes the
supplied professional summary and RK University education entry.

---

## Conventions

These documents follow a few rules, so they stay useful rather than decorative:

- **The mechanism and its reasons, not just the behaviour.** A document that only
  restates what the UI does is worth nothing six months later. Where an obvious
  approach was tried and abandoned, it is recorded with the measurement that ruled
  it out — that is the part which stops the next person repeating it.
- **Limits are stated.** "Not verified in Firefox", "headless Chromium painted no
  scrollbar pixels" — anything unconfirmed is labelled rather than written up as if
  it had passed.
- **Paths are relative to this folder**, and repo paths in prose are written from
  the repository root in backticks (`` `docs/DESIGN-CUSTOMIZATION.md` ``).
- **No private tooling.** Release metadata and commit planning live inside the
  delivery ZIP under `.release-internal/`, never in this folder.
