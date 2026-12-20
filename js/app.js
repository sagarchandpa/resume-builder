/* ==========================================================================
   app.js — Resume Builder logic
   --------------------------------------------------------------------------
   How it works (in one paragraph):
   1. DATA     — one plain JS object `state` holds everything on the resume.
   2. INPUT    — form fields carry a `data-path` (e.g. "personal.email") and
                 write straight into `state` through a tiny get/set helper.
   3. RENDER   — `renderResume()` reads `state` and rebuilds the A4 preview.
   4. SAVE     — every change is stored in localStorage after a short delay.
   The repeatable sections (experience, education, skills, projects) are
   rendered from small "template" builders, so adding a new item is just
   one object pushed into an array.
   ========================================================================== */

(function () {
  'use strict';

  /* ----------------------------------------------------------------------
     0. Constants and element references
     ---------------------------------------------------------------------- */
  const STORAGE_KEY = 'resume-builder:data:v1';
  const THEME_KEY = 'resume-builder:theme';   // 'light' | 'dark'
  const PAPER_VIEW_KEY = 'resume-builder:paper-view';  // screen-only presentation

  /* Paper views reduce glare from the white sheet. 'white' is the true export
     appearance; the others are preview treatments and are stripped on export. */
  const PAPER_VIEWS = ['white', 'warm', 'sepia', 'night'];

  /* Known templates, in gallery order. Anything else in a loaded file (a
     hand-edit, or a file written by a future version) falls back to the blank
     resume's default rather than producing an unstyled sheet. */
  const TEMPLATES = ['modern', 'minimal', 'classic', 'creative', 'compact', 'sidebar'];

  const els = {
    form: document.querySelector('.form-panel'),
    resume: document.getElementById('resume'),
    templateSelect: document.getElementById('template-select'),
    templateChips: Array.prototype.slice.call(
      document.querySelectorAll('[data-template-pick]')
    ),
    templateCurrent: document.getElementById('template-current'),
    sectionCards: Array.prototype.slice.call(
      document.querySelectorAll('[data-section]')
    ),
    designCard: document.getElementById('design-card'),
    designFont: document.getElementById('design-font'),
    designBodySize: document.getElementById('design-body-size'),
    designHeadingSize: document.getElementById('design-heading-size'),
    designLineHeight: document.getElementById('design-line-height'),
    designSectionGap: document.getElementById('design-section-gap'),
    designItemGap: document.getElementById('design-item-gap'),
    designMargin: document.getElementById('design-margin'),
    designAccent: document.getElementById('design-accent'),
    designPalette: document.getElementById('design-palette'),
    designReset: document.getElementById('design-reset'),
    /* A list, not a single element: the control is two buttons, as the paper
       views already are. */
    designHeaderAlign: Array.prototype.slice.call(
      document.querySelectorAll('[data-header-align]')
    ),
    /* Header-photo switch: two buttons, like header alignment. */
    designAvatar: Array.prototype.slice.call(
      document.querySelectorAll('[data-avatar]')
    ),
    /* Photo controls in the Personal details card. */
    photoPick: document.getElementById('photo-pick'),
    photoFile: document.getElementById('photo-file'),
    photoPreview: document.getElementById('photo-preview'),
    photoClear: document.getElementById('photo-clear'),
    accentInput: document.getElementById('accent-input'),
    saveStatus: document.getElementById('save-status'),
    saveDot: document.getElementById('save-dot'),
    btnSample: document.getElementById('btn-sample'),
    btnReset: document.getElementById('btn-reset'),
    btnPrint: document.getElementById('btn-print'),
    btnExport: document.getElementById('btn-export'),
    btnImport: document.getElementById('btn-import'),
    importFile: document.getElementById('import-file'),
    themeToggle: document.getElementById('theme-toggle'),
    paperButtons: Array.prototype.slice.call(
      document.querySelectorAll('[data-paper-view]')
    ),
    paperNote: document.getElementById('paper-view-note'),
    experienceList: document.getElementById('experience-list'),
    educationList: document.getElementById('education-list'),
    skillsList: document.getElementById('skills-list'),
    projectsList: document.getElementById('projects-list')
  };

  const LIMITS = { summary: 450 };

  /* Upper bound for state.photo as a data URL (~900 KB of binary). The upload
     path re-encodes to 512 px WebP — the shipped sample is ~27K characters —
     so this cap is only reached by a hand-edited save or a hostile import, and
     exists so neither can blow the localStorage quota. */
  const MAX_PHOTO_CHARS = 1200000;

  /* ----------------------------------------------------------------------
     1. State
     ---------------------------------------------------------------------- */

  /* The resume sections, in the order the app has always used. `personal` is
     the header and is deliberately not part of the reorderable list: it renders
     as the name/contact block, not as a body section. */
  const DEFAULT_SECTION_ORDER = ['summary', 'experience', 'education', 'skills', 'projects'];

  /* The sidebar template's fixed column split: identity (the header with the
     photo) plus the quieter lists live in the rail, the narrative sections in
     the main column. The user's section order still decides order WITHIN each
     column, and hidden sections are omitted from either — both are applied by
     renderResume(), so this list only says which column a section belongs to. */
  const SIDEBAR_RAIL_SECTIONS = ['skills', 'education'];
  const SIDEBAR_MAIN_SECTIONS = ['summary', 'experience', 'projects'];

  /* ------------------------------------------------------------------------
     Design customization

     Everything here describes how the sheet LOOKS. It lives beside the content
     in `state.design` so it is saved and exported with the resume, but it never
     touches the sections themselves.

     The values are applied as inline custom properties on #resume (see
     applyDesign below), which is the same mechanism the accent already uses.
     Inline matters: it beats both `@media print` and `.resume.sheet-export`, so
     the printed page and the exported file get the same design as the preview.
     ------------------------------------------------------------------------ */

  /* Font stacks are system fonts on purpose — nothing is downloaded, so the app
     stays offline-capable and the vector exporters can resolve every family. */
  const DESIGN_FONTS = {
    template: { label: 'Template default', stack: '' },
    sans:     { label: 'Sans (system)', stack: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
    grotesk:  { label: 'Grotesk', stack: '"Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif' },
    serif:    { label: 'Serif', stack: 'Georgia, Cambria, "Times New Roman", Times, serif' },
    transitional: { label: 'Transitional serif', stack: 'Cambria, Georgia, "Times New Roman", serif' },
    slab:     { label: 'Slab', stack: 'Rockwell, "Roboto Slab", Georgia, serif' },
    mono:     { label: 'Mono', stack: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace' }
  };

  const DESIGN_PALETTES = [
    { label: 'Blue',     value: '#2563eb' },
    { label: 'Slate',    value: '#475569' },
    { label: 'Ink',      value: '#111827' },
    { label: 'Teal',     value: '#0f766e' },
    { label: 'Forest',   value: '#166534' },
    { label: 'Burgundy', value: '#9f1239' },
    { label: 'Plum',     value: '#6b21a8' }
  ];

  /* Ranges are chosen to stay inside the sheet: the smallest page margin still
     leaves the content column wide enough for long words, and the largest still
     fits a typical resume on one A4 page. */
  /* The original accent, so "Reset design" has something to return to. */
  const DESIGN_DEFAULTS_ACCENT = '#2563eb';

  const DESIGN_DEFAULTS = {
    font: 'template',
    bodySize: 13.5,      // px, 11–17
    headingSize: 11.5,   // px, 9–15
    lineHeight: 1.55,    // 1.2–1.9
    sectionGap: 18,      // px, 8–32
    itemGap: 12,         // px, 4–24
    margin: 54,         // px, 32–84
    /* 'template' follows whatever the template does with its header, which is
       what every resume did before this setting existed: Classic centres, the
       other four are left. 'center' forces centring on all five. There is no
       explicit 'left' — templates that are already left need no override, and
       adding one would force Classic away from its own design the moment the
       value is normalised. */
    headerAlign: 'template',
    /* Show the photo as a small avatar in the header of the five full-width
       templates. Off by default so a resume that has never touched a photo
       renders exactly as it did before photos existed; the sidebar template
       shows the photo in its rail regardless of this switch. */
    showAvatar: false
  };

  /* The two values the header control can write. 'template' is the default and
     means "leave the header as the template draws it"; only 'center' overrides. */
  const HEADER_ALIGNS = ['template', 'center'];

  const DESIGN_LIMITS = {
    bodySize: [11, 17],
    headingSize: [9, 15],
    lineHeight: [1.2, 1.9],
    sectionGap: [8, 32],
    itemGap: [4, 24],
    margin: [32, 84]
  };

  /** Clamp a numeric design value into its range, falling back to the default. */
  function designNumber(key, value) {
    const range = DESIGN_LIMITS[key];
    const fallback = DESIGN_DEFAULTS[key];
    const n = typeof value === 'string' ? parseFloat(value) : value;
    if (typeof n !== 'number' || !isFinite(n)) return fallback;
    return Math.min(range[1], Math.max(range[0], n));
  }

  /** Keep a loaded design usable: unknown font, out-of-range numbers, junk. */
  function normalizeDesign(design) {
    const source = design && typeof design === 'object' ? design : {};
    const out = {};
    out.font = Object.prototype.hasOwnProperty.call(DESIGN_FONTS, source.font)
      ? source.font : DESIGN_DEFAULTS.font;
    Object.keys(DESIGN_LIMITS).forEach(function (key) {
      out[key] = designNumber(key, source[key]);
    });
    /* Unknown or missing alignment falls back to the template's own behaviour,
       so a save written before this setting existed loads unchanged. */
    out.headerAlign = HEADER_ALIGNS.indexOf(source.headerAlign) === -1
      ? DESIGN_DEFAULTS.headerAlign : source.headerAlign;
    /* Strict: only the literal boolean true turns the avatar on, so a junk
       value in a hand-edited file can never switch a photo into view. */
    out.showAvatar = source.showAvatar === true;
    return out;
  }

  /** Blank resume — the starting point for "Reset". */
  function blankResume() {
    return {
      template: 'classic',
      accent: '#2563eb',
      personal: {
        fullName: '', jobTitle: '', email: '', phone: '',
        location: '', website: '', links: ''
      },

      /* Profile photo as a downscaled data URL (PNG/JPEG/WebP, re-encoded to
         512 px WebP on upload so a cut-out background keeps its alpha).
         Content like the name — it saves, exports to JSON and imports; the
         upload never leaves the device. */
      photo: '',
      // Screen-only presentation, deliberately NOT part of the exported JSON:
      // a resume file should describe content, never how someone's screen looks.
      paperView: 'white',
      summary: '',
      experience: [],
      education: [],
      skills: [],
      projects: [],

      /* Presentation order of the resume sections. Kept in the data so it is
         saved and exported with the resume, but it describes arrangement only —
         no section content lives here. */
      sectionOrder: DEFAULT_SECTION_ORDER.slice(),

      /* Sections hidden from the resume, by key. Keys only — never content — so
         hiding a section is structurally incapable of losing anything. An empty
         array is "everything visible", which is also what an older save means
         when it has no such key at all. */
      sectionHidden: []
    };
  }

  /** Fill in any key the loaded data is missing (keeps old saves working). */
  function normalize(data) {
    const base = blankResume();
    const merged = Object.assign({}, base, data || {});
    merged.personal = Object.assign({}, base.personal, data && data.personal);

    /* The template must be one this build knows. A blank resume's default is
       'classic'; the sample and every save ever written carry a real value, so
       this only ever fires on a hand-edited or future-version file. */
    merged.template = TEMPLATES.indexOf(merged.template) === -1
      ? base.template : merged.template;
    ['experience', 'education', 'skills', 'projects'].forEach(function (key) {
      if (!Array.isArray(merged[key])) merged[key] = [];
    });

    // paperView is a UI preference, so it must never come from imported data.
    // It is restored separately from its own storage key at boot.
    delete merged.paperView;

    /* Older saves and imports have no sectionOrder. Fill the default, drop any
       unknown key (a file written by a newer build), then append sections the
       order is missing so a resume can never lose a section by reordering. */
    merged.sectionOrder = sanitizeOrder(merged.sectionOrder);

    /* Hidden sections: same treatment. Unknown keys and duplicates are
       dropped, so a hand-edited file cannot smuggle one in. Absent means
       nothing is hidden — older saves need no migration. */
    merged.sectionHidden = sanitizeHidden(merged.sectionHidden);

    /* Older saves and imports have no design block at all; fill the defaults
       and repair anything out of range, so a hand-edited file or a save from an
       earlier version still loads with a sane design. */
    merged.design = normalizeDesign(merged.design);

    /* The photo must be a recognisable image data URL within the size cap;
       anything else (a file path, a remote URL, a giant blob) is dropped, so a
       hand-edited value can never smuggle markup or blow the quota. */
    merged.photo = sanitizePhoto(merged.photo);

    return merged;
  }

  /** Keep a photo only if it is a small, local image data URL. */
  function sanitizePhoto(value) {
    if (typeof value !== 'string') return '';
    if (!/^data:image\/(?:png|jpe?g|webp|gif);base64,/.test(value)) return '';
    if (value.length > MAX_PHOTO_CHARS) return '';
    return value;
  }

  /** Keep only known sections, de-duplicated, then fill in any that are missing. */
  function sanitizeOrder(order) {
    const seen = [];
    (Array.isArray(order) ? order : []).forEach(function (key) {
      if (DEFAULT_SECTION_ORDER.indexOf(key) !== -1 && seen.indexOf(key) === -1) {
        seen.push(key);
      }
    });
    DEFAULT_SECTION_ORDER.forEach(function (key) {
      if (seen.indexOf(key) === -1) seen.push(key);
    });
    return seen;
  }

  /** Keep only known section keys, de-duplicated. Never touches their content. */
  function sanitizeHidden(list) {
    const seen = [];
    (Array.isArray(list) ? list : []).forEach(function (key) {
      if (DEFAULT_SECTION_ORDER.indexOf(key) !== -1 && seen.indexOf(key) === -1) {
        seen.push(key);
      }
    });
    return seen;
  }

  /** True when the section should not appear on the resume. */
  function isHidden(key) {
    return (state.sectionHidden || []).indexOf(key) !== -1;
  }

  /** Accessible names and titles for the five visibility toggles. */
  const SECTION_LABELS = {
    summary: 'Summary',
    experience: 'Experience',
    education: 'Education',
    skills: 'Skills',
    projects: 'Projects'
  };

  /** Reflect state.sectionHidden onto the five cards. No re-render, no save. */
  function syncVisibilityToDom() {
    els.sectionCards.forEach(function (card) {
      const key = card.dataset.section;
      const hidden = isHidden(key);
      const label = SECTION_LABELS[key] || key;

      card.classList.toggle('is-hidden', hidden);

      const toggle = card.querySelector('[data-vis-toggle]');
      if (!toggle) return;
      toggle.setAttribute('aria-pressed', hidden ? 'true' : 'false');
      toggle.setAttribute('aria-label', (hidden ? 'Show ' : 'Hide ') + label);
      toggle.title = (hidden ? 'Show ' : 'Hide ') + label + ' on the resume';
    });
  }

  let state = blankResume();
  let saveTimer = null;

  /* ----------------------------------------------------------------------
     2. Small helpers
     ---------------------------------------------------------------------- */

  /** Read a deep value: getPath(state, 'personal.email') */
  function getPath(obj, path) {
    return path.split('.').reduce(function (acc, key) {
      return acc == null ? undefined : acc[key];
    }, obj);
  }

  /** Write a deep value. */
  function setPath(obj, path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    const target = keys.reduce(function (acc, key) {
      if (typeof acc[key] !== 'object' || acc[key] === null) acc[key] = {};
      return acc[key];
    }, obj);
    target[last] = value;
  }

  /** Escape user text before it goes into innerHTML. Prevents broken markup. */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** "  hello  " -> "hello"; anything falsy -> "" */
  function clean(value) {
    return String(value == null ? '' : value).trim();
  }

  /* The multiline fields that accept inline formatting and lists. Single-line
     fields are deliberately excluded: bolding an email address helps nobody, and
     the toolbar would end up in eighteen cramped inputs. */
  const RICH_FIELDS = ['summary', 'summary', 'details', 'description'];

  /** Render a rich field to sheet HTML. */
  function richHtml(text, opts) {
    return window.RichText.toHtml(text, opts);
  }

  /** Join non-empty parts with a separator: joinParts(['A','','B'], ' · ') */
  function joinParts(parts, sep) {
    return parts.map(clean).filter(Boolean).join(sep);
  }

  /** Build a date range like "Jul 2024 – Present". */
  function dateRange(start, end) {
    const from = clean(start);
    const to = clean(end);
    if (from && to) return from + ' – ' + to;
    return from || to;
  }

  /* ----------------------------------------------------------------------
     3. Persistence (localStorage, with a debounce so typing stays smooth)
     ---------------------------------------------------------------------- */

  function save() {
    els.saveDot.classList.add('saving');
    els.saveStatus.textContent = 'Saving…';

    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        els.saveDot.classList.remove('saving');
        els.saveStatus.textContent = 'Saved';
      } catch (err) {
        els.saveDot.classList.remove('saving');
        els.saveStatus.textContent = 'Could not save (storage full or blocked)';
        console.warn('Save failed:', err);
      }
    }, 400);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return blankResume();
      return normalize(JSON.parse(raw));
    } catch (err) {
      console.warn('Saved data was unreadable, starting fresh.', err);
      return blankResume();
    }
  }

  /* ----------------------------------------------------------------------
     4. Rendering the resume preview
     ---------------------------------------------------------------------- */

  /** Section wrapper. Returns '' when there is nothing to show. */
  function section(title, inner) {
    if (!inner) return '';
    return (
      '<section class="res-section">' +
        '<h2 class="res-section-title">' + esc(title) + '</h2>' +
        inner +
      '</section>'
    );
  }

  /** Does this look like a web address rather than an email? */
  function looksLikeUrl(value) {
    return /^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(value) && value.indexOf('@') === -1;
  }

  /** Turn one contact value into a span, as a link when it is a URL. */
  function contactItem(value) {
    const text = clean(value);
    if (!text) return '';

    if (looksLikeUrl(text)) {
      const href = /^https?:\/\//i.test(text) ? text : 'https://' + text;
      return '<span><a href="' + esc(href) + '" target="_blank" rel="noopener">' +
             esc(text) + '</a></span>';
    }
    return '<span>' + esc(text) + '</span>';
  }

  /**
   * Contact line.
   *
   * Only the website and links fields are comma-separated lists — they are the
   * two places where a user naturally pastes several addresses. Everything else
   * is a single value that may legitimately contain a comma ("Bhavnagar,
   * Gujarat, India"), so splitting those would break the location into pieces.
   */
  function renderContact(p) {
    const splitList = function (value) {
      return String(value || '')
        .split(/[,;]/)
        .map(function (part) { return part.trim(); })
        .filter(Boolean);
    };

    const single = function (value) {
      const text = clean(value);
      return text ? [text] : [];
    };

    const items = []
      .concat(single(p.email), single(p.phone), single(p.location))
      .concat(splitList(p.website), splitList(p.links));

    if (!items.length) return '';

    return (
      '<div class="res-contact">' +
        items.map(contactItem).join('') +
      '</div>'
    );
  }

  function renderExperience(list) {
    const items = list.filter(function (job) {
      return clean(job.role) || clean(job.company);
    });

    if (!items.length) return '';

    return items.map(function (job) {
      /* Highlights were always one bullet per line, so a line without a marker
         is still a bullet. `linesAreBullets` preserves that, which is what keeps
         an unformatted resume identical to earlier releases.

         With the entry's Bullets switch off, the same lines render as plain
         paragraphs instead — the text and any inline formatting are unchanged,
         only the dot goes away. '1.' lines stay a numbered list, because a number
         is not a bullet and the user asked for it explicitly. */
      const wantsBullets = job.bullets !== false;
      const bulletHtml = clean(job.summary)
        ? (wantsBullets
            ? richHtml(clean(job.summary), { linesAreBullets: true })
            : richHtml(clean(job.summary), {
                linesAreBullets: false,
                /* Each highlight stays its own line: a list of points should not
                   collapse into one flowing paragraph just because the dots are
                   gone. */
                oneLinePerBlock: true,
                /* Aligned with the bullet text so switching the marker off does
                   not move the words. */
                para: function (inner) {
                  return '<p class="res-para res-highlight">' + inner + '</p>';
                }
              }))
        : '';

      return (
        '<div class="res-item">' +
          '<div class="res-item-head">' +
            '<div>' +
              '<div class="res-item-title">' + esc(clean(job.role) || clean(job.company)) + '</div>' +
              '<div class="res-item-sub">' +
                esc(joinParts([job.company, job.location], ' · ')) +
              '</div>' +
            '</div>' +
            '<div class="res-item-meta">' + esc(dateRange(job.start, job.end)) + '</div>' +
          '</div>' +
          bulletHtml +
        '</div>'
      );
    }).join('');
  }

  function renderEducation(list) {
    const items = list.filter(function (edu) {
      return clean(edu.degree) || clean(edu.school);
    });

    if (!items.length) return '';

    return items.map(function (edu) {
      return (
        '<div class="res-item">' +
          '<div class="res-item-head">' +
            '<div>' +
              '<div class="res-item-title">' + esc(clean(edu.degree) || clean(edu.school)) + '</div>' +
              '<div class="res-item-sub">' +
                esc(joinParts([edu.school, edu.location], ' · ')) +
              '</div>' +
            '</div>' +
            '<div class="res-item-meta">' + esc(dateRange(edu.start, edu.end)) + '</div>' +
          '</div>' +
          (clean(edu.details) ? richHtml(clean(edu.details)) : '') +
        '</div>'
      );
    }).join('');
  }

  function renderSkills(list) {
    const items = list.filter(function (group) {
      return clean(group.category) || clean(group.items);
    });

    if (!items.length) return '';

    return (
      '<div class="res-skills">' +
        items.map(function (group) {
          const cat = clean(group.category);
          const items = clean(group.items);
          return '<div class="res-skill-row">' +
                   (cat ? '<b>' + esc(cat) + '</b>' : '') +
                   (cat && items ? ' ' : '') +
                   '<span>' + esc(items) + '</span>' +
                 '</div>';
        }).join('') +
      '</div>'
    );
  }

  function renderProjects(list) {
    const items = list.filter(function (project) {
      return clean(project.name) || clean(project.description);
    });

    if (!items.length) return '';

    return items.map(function (project) {
      return (
        '<div class="res-item">' +
          '<div class="res-item-head">' +
            '<div>' +
              '<div class="res-item-title">' + esc(clean(project.name)) + '</div>' +
              (clean(project.tech)
                ? '<div class="res-item-sub">' + esc(clean(project.tech)) + '</div>'
                : '') +
            '</div>' +
            '<div class="res-item-meta">' + esc(clean(project.link)) + '</div>' +
          '</div>' +
          (clean(project.description) ? richHtml(clean(project.description)) : '') +
        '</div>'
      );
    }).join('');
  }

  /** Rebuild the whole preview from `state`. */
  /* ------------------------------------------------------------------------
     applyDesign — turn state.design into the sheet's custom properties.

     Written INLINE on #resume, not into the stylesheet, for three reasons:
       1. It updates the preview on the very next paint, with no re-render.
       2. Inline custom properties beat the `@media print` and
          `.resume.sheet-export` token blocks, so print and export follow the
          design instead of silently reverting to the built-in rhythm.
       3. The export clone is a cloneNode, which copies inline style — so the
          vector exporters pick the design up with no exporter change.
     ------------------------------------------------------------------------ */
  function applyDesign() {
    if (!els.resume) return;
    const d = normalizeDesign(state.design);
    const style = els.resume.style;

    /* Only properties that differ from the defaults are written inline.
       Several of these tokens are re-declared on purpose by `.sheet-export`
       (the print rhythm the exporters use) and by `@media print`. An inline
       value always beats both, so writing every token would replace that
       tighter rhythm even when the user has changed nothing. Leaving a token
       unset keeps the screen/print split exactly as it was. */

    /* Font: setProperty is required — a stack holds quotes and commas. */
    const font = DESIGN_FONTS[d.font];
    if (font && font.stack) style.setProperty('--sheet-font', font.stack);
    else style.removeProperty('--sheet-font');          // template default

    /* Type scale. The sizes inside the sheet are `calc(<original px> * scale)`
       and the scale is exactly 1 at the defaults, so the untouched design stays
       pixel-exact rather than re-rounded. Body and heading scales are separate
       so the two controls stay independent. */
    style.setProperty('--sheet-scale', String(d.bodySize / DESIGN_DEFAULTS.bodySize));
    style.setProperty('--sheet-heading-scale',
      String(d.headingSize / DESIGN_DEFAULTS.headingSize));

    function setOrClear(name, value, isDefault) {
      if (isDefault) style.removeProperty(name);
      else style.setProperty(name, value);
    }

    setOrClear('--sheet-line', String(d.lineHeight),
      d.lineHeight === DESIGN_DEFAULTS.lineHeight);
    setOrClear('--sheet-section-gap', d.sectionGap + 'px',
      d.sectionGap === DESIGN_DEFAULTS.sectionGap);
    setOrClear('--sheet-item-gap', d.itemGap + 'px',
      d.itemGap === DESIGN_DEFAULTS.itemGap);

    /* One margin control drives all four sides. Unset means "keep the sheet's
       own padding" — 54px x 58px on screen, and the tighter print rhythm in the
       exported file. Any other value is applied evenly to every side. */
    setOrClear('--sheet-pad', d.margin + 'px',
      d.margin === DESIGN_DEFAULTS.margin);

    /* Header alignment. A class rather than a custom property: the override has
       to beat `.template-classic .res-header { text-align: center }`, which is a
       class-plus-element selector, and a custom property holding a keyword would
       still lose to that rule. The class is written on #resume, outside the
       sheet's inner markup, so it reaches the clone the exporters take but never
       lands in the resume content itself. Toggled every call, both ways, because
       this runs on each render and a stale class would stick. */
    els.resume.classList.toggle('align-header-center', d.headerAlign === 'center');
  }

  function renderResume() {
    const p = state.personal || {};
    const hasAnything = clean(p.fullName) || clean(state.summary) ||
      state.experience.length || state.education.length ||
      state.skills.length || state.projects.length;

    els.resume.className =
      'resume template-' + (state.template || 'classic') +
      (paperView && paperView !== 'white' ? ' view-' + paperView : '');
    // --resume-accent, not --accent: the resume keeps its own colour no matter
    // which UI theme is active (see style.css §6).
    els.resume.style.setProperty('--resume-accent', state.accent || '#2563eb');
    applyDesign();

    if (!hasAnything) {
      els.resume.innerHTML =
        '<div class="res-placeholder">' +
          '<p>Your resume will appear here.<br>' +
          'Start typing on the left, or click <b>Load sample</b>.</p>' +
        '</div>';
      return;
    }

    /* Build each section once, then emit them in the user's order. Keeping the
       order out of the markup means a template never has to know about it, and
       adding a section is one entry here plus one key in DEFAULT_SECTION_ORDER. */
    const parts = {
      summary: section('Summary', clean(state.summary)
        ? richHtml(clean(state.summary), {
            para: function (inner) { return '<p class="res-para">' + inner + '</p>'; }
          })
        : ''),
      experience: section('Experience', renderExperience(state.experience)),
      education: section('Education', renderEducation(state.education)),
      skills: section('Skills', renderSkills(state.skills)),
      projects: section('Projects', renderProjects(state.projects))
    };

    /* Hidden sections are omitted entirely rather than hidden with CSS: a
       .res-section left in place would still carry its margin-top and leave a
       gap. Omitting also means the exporters, which clone this element, cannot
       pick a hidden section up by accident. */
    const orderedBody = (state.sectionOrder || DEFAULT_SECTION_ORDER)
      .filter(function (key) { return !isHidden(key); })
      .map(function (key) { return parts[key] || ''; })
      .join('');

    /* Photo. The sidebar template always shows it in its rail; the other
       templates show a small header avatar only when the Design panel's
       Header photo switch is on, so an untouched resume's markup — and every
       export of it — stays exactly as it was before photos existed. */
    const photo = typeof state.photo === 'string' && state.photo ? state.photo : '';
    const headerHtml = function (withAvatar) {
      return '<header class="res-header' + (withAvatar ? ' has-avatar' : '') + '">' +
        (withAvatar
          ? '<img class="res-avatar" src="' + esc(photo) + '" alt="Profile photo">'
          : '') +
        '<h1 class="res-name">' + esc(clean(p.fullName) || 'Your Name') + '</h1>' +
        (clean(p.jobTitle) ? '<p class="res-role">' + esc(clean(p.jobTitle)) + '</p>' : '') +
        renderContact(p) +
      '</header>';
    };

    if ((state.template || 'classic') === 'sidebar') {
      /* Two columns, fixed split (SIDEBAR_RAIL_SECTIONS / SIDEBAR_MAIN_
         SECTIONS). The user's section order is applied inside each column by
         the same filter the flat templates use, and hidden sections never
         reach either column. The rail always has the header, so it can never
         collapse to an empty grid track. */
      const inColumns = function (keys) {
        return (state.sectionOrder || DEFAULT_SECTION_ORDER)
          .filter(function (key) { return keys.indexOf(key) !== -1 && !isHidden(key); })
          .map(function (key) { return parts[key] || ''; })
          .join('');
      };
      els.resume.innerHTML =
        '<div class="res-layout">' +
          '<div class="res-rail">' +
            headerHtml(!!photo) +
            inColumns(SIDEBAR_RAIL_SECTIONS) +
          '</div>' +
          '<div class="res-main-col">' +
            inColumns(SIDEBAR_MAIN_SECTIONS) +
          '</div>' +
        '</div>';
      return;
    }

    els.resume.innerHTML =
      headerHtml(!!photo && normalizeDesign(state.design).showAvatar) +
      orderedBody;
  }

  /* ----------------------------------------------------------------------
     5. Form: repeatable sections
     ---------------------------------------------------------------------- */

  /** Field config per repeatable section. */
  const SECTIONS = {
    experience: {
      listEl: els.experienceList,
      title: 'Experience',
      blank: function () {
        /* `bullets: false` turns each highlight line into a plain paragraph
           instead of a bullet dot. Absent means bullets, which is what every
           save written before this option existed means too. */
        return { role: '', company: '', location: '', start: '', end: '', summary: '', bullets: true };
      },
      label: function (item, index) {
        return clean(item.role) || 'Experience ' + (index + 1);
      },
      fields: function (item) {
        return (
          '<div class="repeat-row">' +
            field('Job title', 'role', item.role, 'Web Designer / Front-End Developer') +
            field('Company', 'company', item.company, 'Company name') +
          '</div>' +
          '<div class="repeat-row three">' +
            field('Location', 'location', item.location, 'Rajkot, Gujarat, India') +
            field('Start', 'start', item.start, 'Aug 2022') +
            field('End', 'end', item.end, 'Present') +
          '</div>' +
          '<label class="field">' +
            '<span>Highlights — one per line</span>' +
            '<textarea rows="4" data-index-field="summary" placeholder="What you built or improved in this role">' +
              esc(item.summary) +
            '</textarea>' +
          '</label>' +
          bulletToggle(item)
        );
      }
    },

    education: {
      listEl: els.educationList,
      title: 'Education',
      blank: function () {
        return { degree: '', school: '', location: '', start: '', end: '', details: '' };
      },
      label: function (item, index) {
        return clean(item.degree) || 'Education ' + (index + 1);
      },
      fields: function (item) {
        return (
          '<div class="repeat-row">' +
            field('Degree', 'degree', item.degree, 'B.Tech in Computer Engineering') +
            field('School', 'school', item.school, 'Institution name') +
          '</div>' +
          '<div class="repeat-row three">' +
            field('Location', 'location', item.location, 'Gujarat, India') +
            field('Start', 'start', item.start, '2019') +
            field('End', 'end', item.end, '2023') +
          '</div>' +
          field('Details (optional)', 'details', item.details, 'Grade or final-year project')
        );
      }
    },

    skills: {
      listEl: els.skillsList,
      title: 'Skill group',
      blank: function () { return { category: '', items: '' }; },
      label: function (item) { return clean(item.category) || 'Skill group'; },
      fields: function (item) {
        return (
          field('Category', 'category', item.category, 'Languages') +
          field('Skills (comma separated)', 'items', item.items, 'HTML, CSS, JavaScript')
        );
      }
    },

    projects: {
      listEl: els.projectsList,
      title: 'Project',
      blank: function () {
        return { name: '', tech: '', link: '', description: '' };
      },
      label: function (item) { return clean(item.name) || 'Project'; },
      fields: function (item) {
        return (
          '<div class="repeat-row">' +
            field('Project name', 'name', item.name, 'Resume Builder') +
            field('Tech used', 'tech', item.tech, 'HTML, CSS, JavaScript') +
          '</div>' +
          field('Link (optional)', 'link', item.link, 'github.com/you/project') +
          '<label class="field">' +
            '<span>Description</span>' +
            '<textarea rows="3" data-index-field="description" placeholder="What it does and what you learned">' +
              esc(item.description) +
            '</textarea>' +
          '</label>'
        );
      }
    }
  };

  /**
   * The per-entry "Bullets" switch under the highlights field.
   *
   * A checkbox, not a button: it is a persistent setting rather than an action,
   * so it should read its own state to a screen reader. Unchecked means the
   * highlight lines render as plain paragraphs.
   */
  function bulletToggle(item) {
    const on = item.bullets !== false;               // absent means bullets
    return (
      '<label class="field-inline">' +
        '<input type="checkbox" data-index-bool="bullets"' + (on ? ' checked' : '') + ' />' +
        '<span>Show highlights as bullet points</span>' +
      '</label>'
    );
  }

  /** One labelled text input, used by the builders above. */
  function field(label, fieldName, value, placeholder) {
    return (
      '<label class="field">' +
        '<span>' + esc(label) + '</span>' +
        '<input type="text" data-index-field="' + esc(fieldName) + '" ' +
               'value="' + esc(value) + '" ' +
               'placeholder="' + esc(placeholder || '') + '" />' +
      '</label>'
    );
  }

  /** Rebuild the whole form list for one section. */
  function renderSection(sectionKey) {
    const config = SECTIONS[sectionKey];
    const items = state[sectionKey];

    if (!items.length) {
      config.listEl.innerHTML =
        '<div class="empty-note">Nothing added yet.</div>';
      return;
    }

    config.listEl.innerHTML = items.map(function (item, index) {
      return (
        '<div class="repeat-item" data-index="' + index + '">' +
          '<div class="repeat-item-head">' +
            '<span class="repeat-item-title">' + esc(config.label(item, index)) + '</span>' +
            '<button type="button" class="btn icon" data-remove="' + sectionKey + '" ' +
                    'data-remove-index="' + index + '" title="Remove" ' +
                    'aria-label="Remove this item">×</button>' +
          '</div>' +
          config.fields(item) +
        '</div>'
      );
    }).join('');
  }

  function renderAllSections() {
    Object.keys(SECTIONS).forEach(renderSection);
  }

  /* ----------------------------------------------------------------------
     6. Form: fill the plain fields from state
     ---------------------------------------------------------------------- */

  /* The photo controls mirror state.photo: thumbnail when there is one, a
     Remove button only when there is one, and the pick button relabels. */
  function syncPhotoUi() {
    const has = typeof state.photo === 'string' && !!state.photo;
    if (els.photoPreview) {
      if (has) {
        els.photoPreview.src = state.photo;
        els.photoPreview.hidden = false;
      } else {
        els.photoPreview.removeAttribute('src');
        els.photoPreview.hidden = true;
      }
    }
    if (els.photoClear) els.photoClear.hidden = !has;
    if (els.photoPick) els.photoPick.textContent = has ? 'Change photo' : 'Add photo';
    if (window.ResumeDesign) window.ResumeDesign.sync();
  }

  function syncFormFromState() {
    // Every element with data-path shows the matching state value.
    document.querySelectorAll('[data-path]').forEach(function (input) {
      const value = getPath(state, input.dataset.path);
      input.value = value == null ? '' : value;
    });

    els.templateSelect.value = state.template || 'classic';
    syncTemplateChips();
    syncSectionOrderToDom();
    syncVisibilityToDom();
    if (window.ResumeDesign) window.ResumeDesign.sync();
    els.accentInput.value = state.accent || '#2563eb';
    syncPhotoUi();

    updateCounters();
    renderAllSections();
  }

  function updateCounters() {
    document.querySelectorAll('[data-counter-for]').forEach(function (counter) {
      const target = document.querySelector('[data-path="' + counter.dataset.counterFor + '"]');
      const limit = LIMITS[counter.dataset.counterFor];
      if (!target || !limit) return;
      const used = target.value.length;
      counter.textContent = used + ' / ' + limit + ' characters';
      counter.style.color = used > limit ? '#c2382f' : '';
    });
  }

  /* ----------------------------------------------------------------------
     7. Events
     ---------------------------------------------------------------------- */

  // --- plain fields (name, email, summary, ...) ---
  els.form.addEventListener('input', function (event) {
    const target = event.target;

    // A field inside a repeatable item
    /* Checkbox settings on a repeat item (currently just `bullets`). */
    if (target.dataset.indexBool) {
      const itemEl = target.closest('.repeat-item');
      if (!itemEl) return;
      const index = Number(itemEl.dataset.index);
      const key = itemEl.parentElement.id.replace('-list', '');
      if (!state[key] || !state[key][index]) return;

      state[key][index][target.dataset.indexBool] = target.checked;
      renderResume();
      save();
      return;
    }

    if (target.dataset.indexField) {
      const itemEl = target.closest('.repeat-item');
      if (!itemEl) return;
      const index = Number(itemEl.dataset.index);
      const key = itemEl.parentElement.id.replace('-list', '');
      if (!state[key] || !state[key][index]) return;

      state[key][index][target.dataset.indexField] = target.value;

      // Keep the item heading in step with the title field.
      const headLabel = itemEl.querySelector('.repeat-item-title');
      if (headLabel) {
        headLabel.textContent = SECTIONS[key].label(state[key][index], index);
      }

      renderResume();
      save();
      return;
    }

    // A plain field with data-path
    if (target.dataset.path) {
      setPath(state, target.dataset.path, target.value);
      if (LIMITS[target.dataset.path]) updateCounters();
      renderResume();
      save();
    }
  });

  /* Reflect the active template on the gallery chips. The <select> and the
     chips are two views of the same state.template value. */
  function syncTemplateChips() {
    els.templateChips.forEach(function (chip) {
      const on = chip.dataset.templatePick === (state.template || 'classic');
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');

      /* The visible name lives on the chip, so it never has to be duplicated
         in a map that could drift out of step with the markup. */
      if (on && els.templateCurrent) {
        const name = chip.querySelector('.tpl-name');
        if (name) els.templateCurrent.textContent = name.textContent.trim();
      }
    });
  }

  // --- template + accent ---
  els.templateSelect.addEventListener('change', function () {
    state.template = els.templateSelect.value;
    syncTemplateChips();
    renderResume();
    save();
  });

  /* Clicking a thumbnail is the same action as choosing from the <select>:
     set the value, mirror it into the select, then re-render. */
  els.templateChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      state.template = chip.dataset.templatePick;
      els.templateSelect.value = state.template;
      syncTemplateChips();
      renderResume();
      save();
    });
  });

  /* ----------------------------------------------------------------------
     Section reordering

     The five body sections can be arranged in any order. The order lives in
     state.sectionOrder and is applied by renderResume(), so it is shared by
     every template and survives a template switch.

     Dragging is bound to the grip in each card header rather than to the card,
     so a drag can never begin inside an input. Cards are moved in the DOM and
     the preview is re-rendered from the new order.
     ---------------------------------------------------------------------- */

  /** Read the current order from the DOM and persist it. */
  function commitSectionOrder() {
    const order = els.sectionCards
      .map(function (card) { return card.dataset.section; })
      .filter(function (key) { return DEFAULT_SECTION_ORDER.indexOf(key) !== -1; });

    state.sectionOrder = sanitizeOrder(order);
    syncSectionOrderToDom();
    renderResume();
    save();
  }

  /** Put the cards back in the order the state says, so a reload matches. */
  function syncSectionOrderToDom() {
    const parent = els.sectionCards.length ? els.sectionCards[0].parentNode : null;
    if (!parent) return;

    /* appendChild() removes and re-inserts a node, which blurs any focused
       element inside it. Doing that when the DOM already matches would steal
       focus from a field being typed in (or from the drag grip), so compare
       first and do nothing when there is nothing to move. */
    const current = els.sectionCards
      .filter(function (card) { return card.parentNode === parent; })
      .map(function (card) { return card.dataset.section; });
    if (current.join() === state.sectionOrder.join()) return;

    const focused = document.activeElement;

    state.sectionOrder.forEach(function (key) {
      const card = parent.querySelector('[data-section="' + key + '"]');
      if (card) parent.appendChild(card);
    });

    /* Reordering moves nodes, so restore focus if it was inside the form. */
    if (focused && focused !== document.activeElement && parent.contains(focused)) {
      focused.focus();
    }
  }

  /** Move a section by one position. Used by the keyboard path. */
  function moveSection(key, delta) {
    const order = sanitizeOrder(state.sectionOrder);
    const from = order.indexOf(key);
    const to = from + delta;
    if (from === -1 || to < 0 || to >= order.length) return false;

    order.splice(to, 0, order.splice(from, 1)[0]);
    state.sectionOrder = order;
    syncSectionOrderToDom();
    renderResume();
    save();
    return true;
  }

  let dragKey = null;

  els.sectionCards.forEach(function (card) {
    const grip = card.querySelector('[data-drag-handle]');
    if (!grip) return;

    /* Drag starts from the grip only — never from the form fields. */
    grip.addEventListener('dragstart', function (event) {
      dragKey = card.dataset.section;
      card.classList.add('is-dragging');
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        /* Firefox refuses to start a drag without any data set. */
        event.dataTransfer.setData('text/plain', dragKey);
      }
    });

    grip.addEventListener('dragend', function () {
      dragKey = null;
      els.sectionCards.forEach(function (c) {
        c.classList.remove('is-dragging', 'is-drop-target', 'drop-before', 'drop-after');
      });
    });

    card.addEventListener('dragover', function (event) {
      if (!dragKey || dragKey === card.dataset.section) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

      const box = card.getBoundingClientRect();
      const after = (event.clientY - box.top) > box.height / 2;
      card.classList.toggle('drop-after', after);
      card.classList.toggle('drop-before', !after);
      card.classList.add('is-drop-target');
    });

    card.addEventListener('dragleave', function () {
      card.classList.remove('is-drop-target', 'drop-before', 'drop-after');
    });

    card.addEventListener('drop', function (event) {
      /* Stop the drop from reaching the <details> default behaviour, which would
         otherwise toggle the card open or closed. */
      event.preventDefault();
      event.stopPropagation();

      const targetKey = card.dataset.section;
      const after = card.classList.contains('drop-after');
      card.classList.remove('is-drop-target', 'drop-before', 'drop-after');

      if (!dragKey || dragKey === targetKey) return;

      const order = sanitizeOrder(state.sectionOrder);
      const moving = order.splice(order.indexOf(dragKey), 1)[0];
      let index = order.indexOf(targetKey);
      if (after) index += 1;
      order.splice(index, 0, moving);

      state.sectionOrder = order;
      syncSectionOrderToDom();
      renderResume();
      save();
      dragKey = null;
    });

    /* Keyboard alternative: focus the grip and use the arrow keys. */
    grip.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const delta = event.key === 'ArrowUp' ? -1 : 1;
      if (moveSection(card.dataset.section, delta)) {
        grip.focus();
      }
    });
  });

  /* ----------------------------------------------------------------------
     Section visibility

     Each section can be hidden from the resume without touching its content.
     The list of hidden keys lives in state.sectionHidden; state.sectionOrder is
     never written here, so a hidden section keeps its place and comes back to
     exactly where it was.

     The toggle is a <button> inside the card's <summary>, so the click must not
     reach the summary — otherwise hiding a section would also expand or collapse
     its card. That is the same trap the drag grip deals with.
     ---------------------------------------------------------------------- */

  /** Hide or show one section, then re-render and save. */
  function setSectionHidden(key, hidden) {
    const list = sanitizeHidden(state.sectionHidden);
    const at = list.indexOf(key);

    if (hidden && at === -1) list.push(key);
    if (!hidden && at !== -1) list.splice(at, 1);

    state.sectionHidden = list;
    syncVisibilityToDom();
    renderResume();
    save();
  }

  els.sectionCards.forEach(function (card) {
    const toggle = card.querySelector('[data-vis-toggle]');
    if (!toggle) return;

    /* Keep the toggle from reaching <summary>: the card must not open or close
       just because its section was hidden or shown. */
    toggle.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      const key = card.dataset.section;
      setSectionHidden(key, !isHidden(key));
    });

    /* Space and Enter are handled by the browser for a real <button>; only the
       summary's own keyboard behaviour needs blocking. */
    toggle.addEventListener('keydown', function (event) {
      event.stopPropagation();
    });
  });

  syncVisibilityToDom();

  /* ----------------------------------------------------------------------
     Rich text: the formatting toolbar

     A floating toolbar that appears above the field being edited, so the panel
     does not fill up with one toolbar per textarea. It writes Markdown-style
     markers into the existing <textarea> through setRangeText(), which:

       * keeps the browser's own undo history working,
       * fires a native `input` event, so the existing save/render pipeline runs
         with no special case, and
       * leaves selection and caret where the user expects them.

     Nothing here stores HTML. See js/richtext.js for why that matters.
     ---------------------------------------------------------------------- */

  const RICH_SELECTOR = '[data-path="summary"], [data-index-field="summary"], ' +
    '[data-index-field="details"], [data-index-field="description"]';

  let richToolbar = null;
  let richField = null;

  function buildToolbar() {
    const bar = document.createElement('div');
    bar.className = 'rt-toolbar';
    bar.hidden = true;
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Text formatting');

    [
      { cmd: 'bold', label: 'B', title: 'Bold (Ctrl+B)', cls: 'rt-bold' },
      { cmd: 'italic', label: 'I', title: 'Italic (Ctrl+I)', cls: 'rt-italic' },
      { cmd: 'underline', label: 'U', title: 'Underline (Ctrl+U)', cls: 'rt-underline' },
      { sep: true },
      { cmd: 'ul', label: '• List', title: 'Bulleted list' },
      { cmd: 'ol', label: '1. List', title: 'Numbered list' }
    ].forEach(function (spec) {
      if (spec.sep) {
        const sep = document.createElement('span');
        sep.className = 'rt-sep';
        bar.appendChild(sep);
        return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rt-btn ' + (spec.cls || '');
      btn.dataset.rt = spec.cmd;
      btn.title = spec.title;
      btn.setAttribute('aria-label', spec.title);
      btn.textContent = spec.label;
      bar.appendChild(btn);
    });

    document.body.appendChild(bar);
    return bar;
  }

  /** Place the toolbar above the field that currently has focus. */
  function positionToolbar() {
    if (!richToolbar || !richField) return;
    const box = richField.getBoundingClientRect();
    const bar = richToolbar.getBoundingClientRect();
    const top = box.top - bar.height - 6;

    richToolbar.style.top = (top > 4 ? top : box.bottom + 6) + 'px';
    richToolbar.style.left = Math.min(box.left, window.innerWidth - bar.width - 8) + 'px';
  }

  /** Show the toolbar for a field, or hide it when nothing rich is focused. */
  function showToolbarFor(field) {
    if (!richToolbar) richToolbar = buildToolbar();
    richField = field;
    if (!field) { richToolbar.hidden = true; return; }
    richToolbar.hidden = false;
    positionToolbar();
    syncToolbarState();
  }

  /** Reflect the markers around the caret on the three toggle buttons. */
  function syncToolbarState() {
    if (!richField || !richToolbar) return;
    const value = richField.value;
    const at = richField.selectionStart;
    const before = value.slice(0, at);

    const active = {
      bold: (before.match(/\*\*/g) || []).length % 2 === 1,
      italic: (before.match(/(?<![\w*])\*(?!\*)/g) || []).length % 2 === 1,
      underline: (before.match(/__/g) || []).length % 2 === 1,
      ul: /^\s*-\s/m.test(value),
      ol: /^\s*\d+[.)]\s/m.test(value)
    };

    richToolbar.querySelectorAll('[data-rt]').forEach(function (btn) {
      const on = !!active[btn.dataset.rt];
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /**
   * Wrap the selection in `marker`, or unwrap it when it is already wrapped.
   * With no selection an empty pair is inserted and the caret placed between.
   */
  function toggleInline(field, marker) {
    const start = field.selectionStart;
    const end = field.selectionEnd;
    const value = field.value;
    const len = marker.length;

    const selected = value.slice(start, end);
    const outerStart = start - len;
    const outerEnd = end + len;

    /* Already wrapped inside or around the selection: remove the markers. */
    if (selected.startsWith(marker) && selected.endsWith(marker) && selected.length >= len * 2) {
      const inner = selected.slice(len, selected.length - len);
      field.setRangeText(inner, start, end, 'select');
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (outerStart >= 0 && value.slice(outerStart, start) === marker &&
        value.slice(end, outerEnd) === marker) {
      field.setRangeText(selected, outerStart, outerEnd, 'select');
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    field.setRangeText(marker + selected + marker, start, end, 'select');
    /* With nothing selected, put the caret between the markers so typing works. */
    if (start === end) {
      field.setSelectionRange(start + len, start + len);
    } else {
      field.setSelectionRange(start + len, end + len);
    }
    field.dispatchEvent(new Event('input', { bubbles: true }));
    syncToolbarState();
  }

  /** Turn the caret's line(s) into list items, or strip the marker again. */
  function toggleLinePrefix(field, mode) {
    const value = field.value;
    const start = field.selectionStart;
    const end = field.selectionEnd;

    /* Expand the range to whole lines. */
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = value.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = value.length;

    const chunk = value.slice(lineStart, lineEnd);
    const lines = chunk.split('\n');
    const bulletRe = /^\s*-\s+/;
    const numberRe = /^\s*\d+[.)]\s+/;

    const already = lines.every(function (line) {
      return mode === 'ul' ? bulletRe.test(line) : numberRe.test(line);
    });

    const next = lines.map(function (line, i) {
      const bare = line.replace(bulletRe, '').replace(numberRe, '');
      if (already) return bare;                                  // toggle off
      return (mode === 'ul' ? '- ' : (i + 1) + '. ') + bare;     // toggle on / switch
    }).join('\n');

    field.setRangeText(next, lineStart, lineEnd, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    syncToolbarState();
  }

  /* --- show, hide and reposition the toolbar --- */
  document.addEventListener('focusin', function (event) {
    const field = event.target;
    if (field.matches && field.matches(RICH_SELECTOR)) {
      showToolbarFor(field);
    } else if (richField) {
      showToolbarFor(null);
    }
  });

  /* Selection changes move the "which marker am I inside" state. */
  ['click', 'keyup', 'select'].forEach(function (type) {
    document.addEventListener(type, function (event) {
      if (richField && event.target === richField) syncToolbarState();
    });
  });

  window.addEventListener('scroll', positionToolbar, true);
  window.addEventListener('resize', positionToolbar);

  if (richToolbar === null) richToolbar = buildToolbar();

  richToolbar.addEventListener('mousedown', function (event) {
    /* Keep focus (and therefore the selection) in the textarea. */
    event.preventDefault();
  });

  richToolbar.addEventListener('click', function (event) {
    const btn = event.target.closest('[data-rt]');
    if (!btn || !richField) return;
    const cmd = btn.dataset.rt;

    if (cmd === 'bold') toggleInline(richField, '**');
    else if (cmd === 'italic') toggleInline(richField, '*');
    else if (cmd === 'underline') toggleInline(richField, '__');
    else toggleLinePrefix(richField, cmd);

    richField.focus();
    syncToolbarState();
  });

  /* Shortcuts, bound only while a rich field has focus. Ctrl/Cmd only — plain
     letters stay available for typing. */
  document.addEventListener('keydown', function (event) {
    if (!richField || event.target !== richField) return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

    const key = event.key.toLowerCase();
    if (key === 'b') { event.preventDefault(); toggleInline(richField, '**'); }
    else if (key === 'i') { event.preventDefault(); toggleInline(richField, '*'); }
    else if (key === 'u') { event.preventDefault(); toggleInline(richField, '__'); }
  });

  els.accentInput.addEventListener('input', function () {
    state.accent = els.accentInput.value;
    renderResume();
    save();
  });

  // --- add / remove repeatable items (event delegation) ---
  document.addEventListener('click', function (event) {
    const addBtn = event.target.closest('[data-add]');
    if (addBtn) {
      const key = addBtn.dataset.add;
      state[key].push(SECTIONS[key].blank());
      renderSection(key);
      // Focus the first input of the new card so typing can start immediately.
      const lastCard = SECTIONS[key].listEl.lastElementChild;
      const firstInput = lastCard && lastCard.querySelector('input, textarea');
      if (firstInput) firstInput.focus();
      renderResume();
      save();
      return;
    }

    const removeBtn = event.target.closest('[data-remove]');
    if (removeBtn) {
      const key = removeBtn.dataset.remove;
      const index = Number(removeBtn.dataset.removeIndex);
      state[key].splice(index, 1);
      renderSection(key);
      renderResume();
      save();
    }
  });

  // --- toolbar buttons ---
  els.btnSample.addEventListener('click', function () {
    if (state.personal.fullName && !confirm('Replace the current resume with the sample?')) return;
    state = normalize(window.SAMPLE_RESUME);
    syncFormFromState();
    renderResume();
    save();
    flash('Sample resume loaded');
  });

  els.btnReset.addEventListener('click', function () {
    if (!confirm('Clear all fields and start a blank resume?')) return;
    state = blankResume();
    syncFormFromState();
    renderResume();
    save();
  });

  // --- photo (a data URL on state.photo; downscaled so it fits localStorage) ---
  if (els.photoPick && els.photoFile && els.photoClear) {
    els.photoPick.addEventListener('click', function () {
      els.photoFile.click();
    });

    els.photoClear.addEventListener('click', function () {
      state.photo = '';
      syncPhotoUi();
      renderResume();
      save();
      flash('Photo removed');
    });

    els.photoFile.addEventListener('change', function () {
      const file = els.photoFile.files && els.photoFile.files[0];
      if (!file) return;
      els.photoFile.value = '';
      if (['image/png', 'image/jpeg', 'image/webp'].indexOf(file.type) === -1) {
        alert('Please choose a PNG, JPEG or WebP image.');
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          /* Downscale to 512 px on the long side, then re-encode as WebP so a
             cut-out background keeps its alpha while the payload stays small
             enough for localStorage. PNG is the fallback if the browser ever
             refuses to encode WebP. */
          const max = 512;
          const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.max(1, Math.round(img.naturalWidth * scale));
          const h = Math.max(1, Math.round(img.naturalHeight * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          let url = canvas.toDataURL('image/webp', 0.85);
          if (url.indexOf('data:image/webp') !== 0) url = canvas.toDataURL('image/png');
          if (url.length > MAX_PHOTO_CHARS) {
            alert('That image is too large even after resizing.');
            return;
          }
          state.photo = url;
          syncPhotoUi();
          renderResume();
          save();
          flash('Photo added');
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  els.btnPrint.addEventListener('click', function () {
    window.print();
  });

  // --- JSON export / import (a simple backup) ---
  els.btnExport.addEventListener('click', function () {
    const data = JSON.stringify(state, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const name = clean(state.personal.fullName).toLowerCase().replace(/\s+/g, '-') || 'resume';
    link.href = url;
    link.download = name + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    flash('JSON downloaded');
  });

  els.btnImport.addEventListener('click', function () {
    els.importFile.click();
  });

  els.importFile.addEventListener('change', function () {
    const file = els.importFile.files && els.importFile.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function () {
      try {
        state = normalize(JSON.parse(String(reader.result)));
        syncFormFromState();
        renderResume();
        save();
        flash('Resume imported');
      } catch (err) {
        alert('That file could not be read as resume JSON.');
      }
      els.importFile.value = '';
    };
    reader.readAsText(file);
  });

  // Keyboard shortcut: Ctrl/Cmd + P is handled by the browser, but we add
  // Ctrl/Cmd + S as a friendly "save now" that never hits a server.
  document.addEventListener('keydown', function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      clearTimeout(saveTimer);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        flash('Saved');
      } catch (err) { /* ignore */ }
    }
  });

  /** Show a short message in the autosave row. */
  function flash(message) {
    const original = 'Saved';
    els.saveStatus.textContent = message;
    setTimeout(function () { els.saveStatus.textContent = original; }, 1600);
  }

  /* ----------------------------------------------------------------------
     8. Paper view (screen glare control)

     Four presentations of the same sheet:
       white  true white — identical to the exported PDF
       warm   faint ivory, removes glare without looking "tinted"
       sepia  low-glare reading mode
       night  dark page, for dark-mode users

     The layout never changes; only the paper's colour tokens do (style.css
     §6b). A class on #resume is the switch, so the print rules can reset it
     wholesale — see the "export guarantee" block in style.css §10.
     ---------------------------------------------------------------------- */

  let paperView = 'white';

  function setPaperView(view, opts) {
    const options = opts || {};
    const next = PAPER_VIEWS.indexOf(view) === -1 ? 'white' : view;
    paperView = next;

    if (options.save !== false) {
      try { localStorage.setItem(PAPER_VIEW_KEY, next); } catch (err) { /* ignore */ }
    }

    els.paperButtons.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.paperView === next));
    });

    if (els.paperNote) {
      els.paperNote.textContent = next === 'white'
        ? 'Export stays white'
        : 'Preview only — export stays white';
    }

    renderResume();
  }

  els.paperButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setPaperView(btn.dataset.paperView);
    });
  });

  /* ----------------------------------------------------------------------
     9. Theme (dark mode)

     The <html data-theme="..."> attribute is the single switch; all colours
     for the UI live in the :root[data-theme="dark"] block in style.css.
     This block only decides WHICH value that attribute holds and keeps the
     button's label in sync.

     Precedence: saved choice > OS preference > light.
     ---------------------------------------------------------------------- */

  const THEME_META = {
    light: { icon: '🌙', label: 'Dark',  title: 'Switch to dark theme' },
    dark:  { icon: '☀️', label: 'Light', title: 'Switch to light theme' }
  };

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  /** Paint the button to match the active theme (icon, label, a11y state). */
  function syncThemeToggle() {
    const theme = currentTheme();
    const meta = THEME_META[theme];

    els.themeToggle.querySelector('.theme-icon').textContent = meta.icon;
    els.themeToggle.querySelector('.theme-label').textContent = meta.label;
    els.themeToggle.setAttribute('title', meta.title);
    // aria-pressed reflects the state the button controls (dark = on).
    els.themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  /** Apply a theme, remember it, and repaint the button. */
  function setTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (err) {
      // Private mode / storage blocked: the theme still works for this session.
    }
    syncThemeToggle();
  }

  function toggleTheme() {
    setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  }

  els.themeToggle.addEventListener('click', toggleTheme);

  // Keyboard shortcut: Ctrl/Cmd + Shift + D
  document.addEventListener('keydown', function (event) {
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'd') {
      event.preventDefault();
      toggleTheme();
    }
  });

  // Follow the OS only while the user has not made an explicit choice.
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemChange = function (event) {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (err) { /* ignore */ }
    if (!saved) {
      document.documentElement.setAttribute('data-theme', event.matches ? 'dark' : 'light');
      syncThemeToggle();
    }
  };
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onSystemChange);
  } else if (typeof media.addListener === 'function') {
    media.addListener(onSystemChange);   // older Safari
  }

  /* ----------------------------------------------------------------------
     10. Boot
     ---------------------------------------------------------------------- */
  state = load();

  // Restore the paper view before the first render so there is no flash of
  // white for a user who prefers the sepia or night sheet.
  try {
    paperView = localStorage.getItem(PAPER_VIEW_KEY) || 'white';
  } catch (err) {
    paperView = 'white';
  }
  if (PAPER_VIEWS.indexOf(paperView) === -1) paperView = 'white';

  syncFormFromState();          // also renders the sections
  setPaperView(paperView, { save: false });
  syncThemeToggle();            // the theme itself was applied by the inline <head> script

  /* Auto-pair the paper with the UI theme on FIRST VISIT only. Someone who
     opens the app on a dark system shouldn't be hit with a full-white sheet.
     Once the user picks a paper view themselves, this never touches it again. */
  try {
    if (!localStorage.getItem(PAPER_VIEW_KEY) && currentTheme() === 'dark') {
      setPaperView('night', { save: false });
    }
  } catch (err) { /* ignore */ }

  /* ------------------------------------------------------------------------
     11b. Preview overlay

     Shows the resume at real A4 size in the same window. The sheet is copied
     from the already-rendered #resume, so the overlay can never drift from the
     preview: it is the same nodes, same template class, same inline accent.

     Deliberately not a new window or tab — that is a popup, gets blocked, and
     leaves the app behind. This is a fixed layer inside the page.

     A copy rather than moving the real sheet keeps the live preview intact and
     avoids any re-measure when the overlay closes (the vector exporters measure
     #resume directly).
     ------------------------------------------------------------------------ */
  (function initPreview() {
    var overlay = document.getElementById('preview-overlay');
    var btn = document.getElementById('btn-preview');
    var source = els.resume;
    var target = document.getElementById('preview-resume');
    var printBtn = document.getElementById('pov-print');
    var scroller = overlay && overlay.querySelector('.pov-scroll');
    if (!overlay || !btn || !source || !target) return;

    var lastFocused = null;

    function isOpen() {
      return !overlay.hasAttribute('hidden');
    }

    function open() {
      /* Mirror the live sheet exactly, including the template class and the
         paper view, then strip the screen-only view so the overlay always
         shows the printable paper. */
      target.className = source.className;
      target.style.cssText = source.style.cssText;
      target.innerHTML = source.innerHTML;

      lastFocused = document.activeElement;
      overlay.removeAttribute('hidden');
      document.body.classList.add('preview-open');

      if (scroller) {
        scroller.scrollTop = 0;
        scroller.scrollLeft = 0;
        scroller.focus();
      }
    }

    function close() {
      if (!isOpen()) return;
      overlay.setAttribute('hidden', '');
      document.body.classList.remove('preview-open');

      /* Hand focus back to whatever opened it. */
      if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
      lastFocused = null;
    }

    btn.addEventListener('click', open);

    /* Every [data-preview-close] closes: the backdrop and the ✕ button. */
    Array.prototype.forEach.call(
      overlay.querySelectorAll('[data-preview-close]'),
      function (el) { el.addEventListener('click', close); }
    );

    /* Esc closes from anywhere while it is open. */
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen()) {
        event.preventDefault();
        close();
      }
    });

    /* Keep tabbing inside the overlay while it is open. */
    overlay.addEventListener('keydown', function (event) {
      if (event.key !== 'Tab') return;

      var focusable = overlay.querySelectorAll('button, [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;

      var first = focusable[0];
      var last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    /* The overlay's own Download PDF: close, then run the existing export. */
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        close();
        var main = document.getElementById('btn-print');
        if (main) main.click();
      });
    }

    /* "P" opens it too, but never while typing in a field. */
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'p' && event.key !== 'P') return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      var el = document.activeElement;
      var tag = el && el.tagName ? el.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (el && el.isContentEditable)) return;
      if (isOpen()) return;

      event.preventDefault();
      open();
    });
  })();

  /* ------------------------------------------------------------------------
     11c. Design panel

     Every control writes into state.design and re-renders. The values reach the
     page through applyDesign(), so the preview updates on the same frame and the
     exporters — which clone the sheet and read computed style — follow without
     knowing this panel exists.

     The accent deliberately stays in state.accent, where it always was: the
     palette buttons and the colour input here drive the same single value as
     the top-bar picker, so the app never develops two competing accents.
     ------------------------------------------------------------------------ */
  (function initDesign() {
    if (!els.designFont) return;

    /* [control key, design key, unit, readout element id] */
    const SLIDERS = [
      ['designBodySize', 'bodySize', ' px', 'design-body-size-out'],
      ['designHeadingSize', 'headingSize', ' px', 'design-heading-size-out'],
      ['designLineHeight', 'lineHeight', '', 'design-line-height-out'],
      ['designSectionGap', 'sectionGap', ' px', 'design-section-gap-out'],
      ['designItemGap', 'itemGap', ' px', 'design-item-gap-out'],
      ['designMargin', 'margin', ' px', 'design-margin-out']
    ];

    /** Write the design into the form controls (boot, Reset, import). */
    function syncDesignForm() {
      const d = normalizeDesign(state.design);
      els.designFont.value = d.font;

      SLIDERS.forEach(function (row) {
        const el = els[row[0]];
        const label = document.getElementById(row[3]);
        if (el) el.value = d[row[1]];
        if (label) label.textContent = String(d[row[1]]) + row[2];
      });

      if (els.designAccent) els.designAccent.value = state.accent || '#2563eb';
      const accentOut = document.getElementById('design-accent-out');
      if (accentOut) accentOut.textContent = String(state.accent || '#2563eb').toLowerCase();

      syncHeaderAlign();
      syncAvatar();
      syncPalette();
    }

    /** Mark whichever header alignment is active. */
    function syncHeaderAlign() {
      const current = normalizeDesign(state.design).headerAlign;
      els.designHeaderAlign.forEach(function (btn) {
        btn.setAttribute('aria-pressed',
          btn.dataset.headerAlign === current ? 'true' : 'false');
      });
    }

    /** Mark the header-photo switch, and disable it while there is no photo
        to show — an enabled switch with nothing behind it is a dead control. */
    function syncAvatar() {
      const hasPhoto = typeof state.photo === 'string' && !!state.photo;
      const current = normalizeDesign(state.design).showAvatar ? 'on' : 'off';
      els.designAvatar.forEach(function (btn) {
        btn.setAttribute('aria-pressed',
          btn.dataset.avatar === current ? 'true' : 'false');
        btn.disabled = !hasPhoto;
        if (!hasPhoto) btn.title = 'Add a photo in Personal details first';
      });
    }

    /** Mark the swatch that matches the current accent, if any. */
    function syncPalette() {
      if (!els.designPalette) return;
      const current = String(state.accent || '').toLowerCase();
      Array.prototype.forEach.call(
        els.designPalette.querySelectorAll('[data-palette]'),
        function (btn) {
          btn.setAttribute('aria-pressed',
            btn.dataset.palette.toLowerCase() === current ? 'true' : 'false');
        }
      );
    }

    /** Commit a design change: preview now, save a moment later. */
    function commit() {
      renderResume();
      save();
    }

    els.designFont.addEventListener('change', function () {
      state.design.font = els.designFont.value;
      commit();
    });

    els.designHeaderAlign.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.design.headerAlign = btn.dataset.headerAlign;
        syncHeaderAlign();
        commit();
      });
    });

    /* Header photo on/off for the full-width templates. The sidebar template
       ignores this switch — its rail always shows the photo. */
    els.designAvatar.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.design.showAvatar = btn.dataset.avatar === 'on';
        syncAvatar();
        commit();
      });
    });

    SLIDERS.forEach(function (row) {
      const el = els[row[0]];
      if (!el) return;
      el.addEventListener('input', function () {
        const value = designNumber(row[1], el.value);
        state.design[row[1]] = value;
        const label = document.getElementById(row[3]);
        if (label) label.textContent = String(value) + row[2];
        commit();
      });
    });

    /* Accent: keep the top-bar picker, the panel picker and the data in step. */
    function setAccent(value) {
      state.accent = value;
      if (els.accentInput) els.accentInput.value = value;
      if (els.designAccent) els.designAccent.value = value;
      const label = document.getElementById('design-accent-out');
      if (label) label.textContent = String(value).toLowerCase();
      syncPalette();
      commit();
    }

    if (els.designAccent) {
      els.designAccent.addEventListener('input', function () {
        setAccent(els.designAccent.value);
      });
    }

    if (els.designPalette) {
      Array.prototype.forEach.call(
        els.designPalette.querySelectorAll('[data-palette]'),
        function (btn) {
          btn.addEventListener('click', function () {
            setAccent(btn.dataset.palette);
          });
        }
      );
    }

    if (els.designReset) {
      els.designReset.addEventListener('click', function () {
        state.design = normalizeDesign(DESIGN_DEFAULTS);
        state.accent = DESIGN_DEFAULTS_ACCENT;
        if (els.accentInput) els.accentInput.value = state.accent;
        syncDesignForm();
        commit();
      });
    }

    /* Keep the panel in step when the top-bar accent picker is used instead. */
    if (els.accentInput) {
      els.accentInput.addEventListener('input', function () {
        if (els.designAccent) els.designAccent.value = els.accentInput.value;
        const label = document.getElementById('design-accent-out');
        if (label) label.textContent = els.accentInput.value.toLowerCase();
        syncPalette();
      });
    }

    syncDesignForm();
    window.ResumeDesign = { sync: syncDesignForm, defaults: DESIGN_DEFAULTS };
  })();

  /* ------------------------------------------------------------------------
     12. Export (PDF / Word / SVG / PNG)

     The building blocks live in js/export-*.js. This only supplies the
     current state and the rendered sheet, and reports progress back into the
     existing "Saved" status line plus the export row's own status text.

     Kept last on purpose: everything above must be defined before an export
     can run, and an export must never be able to break app start-up.
     ------------------------------------------------------------------------ */
  (function initExport() {
    if (!window.ResumeExport || !window.ResumeExport.ui) return;

    var statusEl = document.getElementById('export-status');
    var busyLabel = '';

    function setStatus(text, tone) {
      if (!statusEl) return;
      statusEl.textContent = text || '';
      if (tone) statusEl.setAttribute('data-tone', tone);
      else statusEl.removeAttribute('data-tone');
    }

    try {
      window.ResumeExport.ui.init({
        getState: function () { return state; },
        getResume: function () { return els.resume; },
        onStart: function (format) {
          busyLabel = 'Preparing ' + (window.ResumeExport.ui.LABELS[format] || format) + '…';
          setStatus(busyLabel);
          flash(busyLabel);
        },
        onDone: function (format, result, message) {
          setStatus(message, 'ok');
          flash(message);
          /* Leave the filename visible long enough to read or copy. */
          window.setTimeout(function () {
            if (statusEl && statusEl.textContent === message) setStatus('');
          }, 6000);
        },
        onError: function (message) {
          setStatus(message, 'error');
          flash('Export failed');
        }
      });
    } catch (err) {
      /* An export failure must never stop the editor from working. */
      if (window.console && console.error) console.error('Export init failed', err);
    }
  })();
})();
