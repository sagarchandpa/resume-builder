/* ==========================================================================
   export-docx.js — editable Word document
   --------------------------------------------------------------------------
   Builds a genuine .docx: an OOXML package (ZIP + WordprocessingML), opened
   natively by Word, LibreOffice and Google Docs, with real headings, real
   bold runs and real bullet lists. It is NOT an image of the resume and NOT
   HTML renamed to .doc — every line stays editable text.

   Why not reuse the measured SVG geometry here? A vector snapshot would be
   pixel-faithful but useless to edit. A Word document has its own layout
   engine, so this module reads the same `state` object the preview renders
   from and expresses it as paragraphs, styles and numbering. It is the one
   export that is intentionally re-authored rather than measured.

   The ZIP writer below is minimal but correct: stored (uncompressed) entries
   with CRC-32, which Word accepts. Avoiding DEFLATE keeps it dependency-free
   and simple; these documents are small.
   ========================================================================== */
(function (global) {
  'use strict';

  var api = global.ResumeExport = global.ResumeExport || {};

  /* ------------------------------------------------------------- zip ---- */

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(text) {
    if (global.TextEncoder) return new global.TextEncoder().encode(text);
    var out = [];
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }

  function dosDateTime(date) {
    var time = ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) |
      (Math.floor(date.getSeconds() / 2) & 31);
    var day = (((date.getFullYear() - 1980) & 127) << 9) |
      (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31);
    return { time: time, date: day };
  }

  /* files: [{ name, data: Uint8Array }] */
  function zip(files, when) {
    var stamp = dosDateTime(when || new Date());
    var locals = [];
    var centrals = [];
    var offset = 0;

    files.forEach(function (file) {
      var nameBytes = utf8(file.name);
      var crc = crc32(file.data);
      var size = file.data.length;

      var local = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);          // version needed
      lv.setUint16(6, 0, true);           // flags
      lv.setUint16(8, 0, true);           // stored
      lv.setUint16(10, stamp.time, true);
      lv.setUint16(12, stamp.date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);

      locals.push(local, file.data);

      var central = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);          // version made by
      cv.setUint16(6, 20, true);          // version needed
      cv.setUint16(8, 0, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, stamp.time, true);
      cv.setUint16(14, stamp.date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);

      centrals.push(central);
      offset += local.length + size;
    });

    var centralSize = centrals.reduce(function (sum, c) { return sum + c.length; }, 0);

    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    var all = locals.concat(centrals, [end]);
    var total = all.reduce(function (sum, part) { return sum + part.length; }, 0);
    var out = new Uint8Array(total);
    var at = 0;
    all.forEach(function (part) { out.set(part, at); at += part.length; });
    return out;
  }

  /* ------------------------------------------------------------ XML ---- */

  function xml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function hex(colour) {
    var value = String(colour || '#2563eb').replace('#', '');
    if (value.length === 3) {
      value = value.split('').map(function (c) { return c + c; }).join('');
    }
    return /^[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : '2563EB';
  }

  /* A run of text. `opts` may set bold/size/colour/italic/allCaps. */
  function run(text, opts) {
    var o = opts || {};
    var props = [];
    if (o.italic) props.push('<w:i/>');
    if (o.underline) props.push('<w:u w:val="single"/>');
    if (o.allCaps) props.push('<w:caps/>');
    if (o.bold) props.push('<w:b/>');
    if (o.colour) props.push('<w:color w:val="' + hex(o.colour) + '"/>');
    if (o.size) props.push('<w:sz w:val="' + Math.round(o.size * 2) + '"/><w:szCs w:val="' + Math.round(o.size * 2) + '"/>');
    if (o.spacing) props.push('<w:spacing w:val="' + Math.round(o.spacing * 20) + '"/>');
    var rPr = props.length ? '<w:rPr>' + props.join('') + '</w:rPr>' : '';
    return '<w:r>' + rPr + '<w:t xml:space="preserve">' + xml(text) + '</w:t></w:r>';
  }

  /* Turn a parsed rich line into Word runs.
   *
   * Takes the parser's HTML rather than the raw markers: by this point the
   * markers are already resolved into <strong>/<em>/<u>, so re-scanning for
   * asterisks would emit the tags as literal text. Walking the tags also gets
   * nesting right for free, which marker-toggling does not.
   */
  function runsFromHtml(html, base) {
    var o = base || {};
    var src = String(html == null ? '' : html);
    var out = '';
    var bold = false, italic = false, underline = false;
    var buffer = '';

    function flush() {
      if (!buffer) return;
      var opts = { size: o.size, colour: o.colour };
      if (bold) opts.bold = true;
      if (italic) opts.italic = true;
      if (underline) opts.underline = true;
      out += run(buffer, opts);
      buffer = '';
    }

    /* Only the tags the parser can emit are recognised; anything else is text,
       because the parser already escaped it. */
    var TAG = /<(\/?)(strong|em|u)>/g;
    var last = 0;
    var m;

    function unescape(text) {
      return text.replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    }

    while ((m = TAG.exec(src)) !== null) {
      buffer += unescape(src.slice(last, m.index));
      flush();
      var on = m[1] !== '/';
      if (m[2] === 'strong') bold = on;
      else if (m[2] === 'em') italic = on;
      else underline = on;
      last = TAG.lastIndex;
    }
    buffer += unescape(src.slice(last));
    flush();

    return out;
  }

  /* Emit one rich field as a sequence of paragraphs and real Word lists.
     `linesAreBullets` mirrors the sheet: every line is a bullet unless it is
     visibly numbered, which is how experience highlights have always behaved. */
  function pushRichBlocks(blocks, text, opts) {
    var o = opts || {};
    var parsed = window.RichText.parse(text, !!o.linesAreBullets);

    parsed.forEach(function (block) {
      block.items.forEach(function (item) {
        var runs = runsFromHtml(item.html, { size: o.size || 10 });

        if (block.type === 'p') {
          blocks.push(para(runs, { style: o.style || 'Body' }));
        } else {
          var numId = block.type === 'ol' ? o.numBase + 40 : o.numBase;
          blocks.push(para(runs, { style: 'Bullet', numId: numId }));
        }
      });
    });
  }

  /* A paragraph. `opts` may set style, align, spacingBefore/After, border. */
  function para(runs, opts) {
    var o = opts || {};
    var props = [];

    if (o.style) props.push('<w:pStyle w:val="' + o.style + '"/>');
    if (o.align) props.push('<w:jc w:val="' + o.align + '"/>');
    if (o.numId) {
      props.push('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="' + o.numId + '"/></w:numPr>');
    }
    if (o.spacingBefore || o.spacingAfter) {
      props.push('<w:spacing' +
        (o.spacingBefore ? ' w:before="' + o.spacingBefore + '"' : '') +
        (o.spacingAfter ? ' w:after="' + o.spacingAfter + '"' : '') + '/>');
    }
    if (o.border) {
      props.push('<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="' + hex(o.border) + '"/></w:pBdr>');
    }

    var pPr = props.length ? '<w:pPr>' + props.join('') + '</w:pPr>' : '';
    return '<w:p>' + pPr + (runs || '') + '</w:p>';
  }

  /* ------------------------------------------------- customization ----
     The Word export is a semantic re-author, so it cannot copy the sheet's CSS.
     It reads the same `state.design` the panel writes and translates the parts
     Word understands: family, page margins, body/heading size and line spacing.

     Sizes in the sheet are px at A4 96dpi (1px = 0.75pt = 1.5 half-points), and
     `w:sz` is in half-points, so px -> half-points is simply px * 1.5.

     The screen font stack is mapped to a font Word will actually have: a single
     family name, with a serif/sans companion for the complex-script slot. */

  var DESIGN_DEFAULTS = {
    font: 'template',
    bodySize: 13.5,
    headingSize: 11.5,
    lineHeight: 1.55,
    margin: 54
  };

  var WORD_FONTS = {
    template:     { ascii: 'Calibri',   cs: 'Calibri' },
    sans:         { ascii: 'Calibri',   cs: 'Calibri' },
    grotesk:      { ascii: 'Segoe UI',  cs: 'Segoe UI' },
    serif:        { ascii: 'Georgia',   cs: 'Georgia' },
    transitional: { ascii: 'Cambria',   cs: 'Cambria' },
    slab:         { ascii: 'Rockwell',  cs: 'Rockwell' },
    mono:         { ascii: 'Consolas',  cs: 'Consolas' }
  };

  /** Read the design block defensively; older data simply has none. */
  function readDesign(state) {
    var d = (state && state.design) || {};
    var num = function (value, fallback) {
      var n = typeof value === 'string' ? parseFloat(value) : value;
      return typeof n === 'number' && isFinite(n) ? n : fallback;
    };
    return {
      font: WORD_FONTS[d.font] ? d.font : DESIGN_DEFAULTS.font,
      bodySize: num(d.bodySize, DESIGN_DEFAULTS.bodySize),
      headingSize: num(d.headingSize, DESIGN_DEFAULTS.headingSize),
      lineHeight: num(d.lineHeight, DESIGN_DEFAULTS.lineHeight),
      margin: num(d.margin, DESIGN_DEFAULTS.margin),
      /* Only 'center' is an override; anything else leaves the header as Word
         lays it out, which is what every DOCX produced before this key existed
         looked like. */
      headerAlign: d.headerAlign === 'center' ? 'center' : 'template'
    };
  }

  /** px -> twips (1px = 15 twips at 96dpi). */
  function twips(px) { return Math.round(px * 15); }

  /** px -> half-points, the unit w:sz uses. */
  function halfPoints(px) { return Math.round(px * 1.5); }

  /* ---------------------------------------------------- document body ---- */

  function buildDocument(state, accent, design) {
    var p = state.personal || {};
    var blocks = [];
    var numId = 1;

    /* The header block is the only thing the alignment setting is allowed to
       touch. Word has no equivalent of a template's stylesheet, so the choice
       arrives as an explicit w:jc on these three paragraphs rather than being
       inherited from a style; section headings and body paragraphs are never
       given one. Undefined on 'template', so a default document keeps the
       style-driven layout and its bytes stay exactly as before. */
    var headerAlign = design && design.headerAlign === 'center' ? 'center' : undefined;

    /* ---- header: name, role, contact ---- */
    blocks.push(para(run((p.fullName || 'Your Name'), { bold: true, size: 20 }), {
      style: 'Name', align: headerAlign, spacingAfter: 60
    }));

    if (p.jobTitle) {
      blocks.push(para(run(p.jobTitle, { size: 11, colour: accent }), {
        style: 'Role', align: headerAlign, spacingAfter: 40
      }));
    }

    var contact = [p.email, p.phone, p.location].filter(function (v) {
      return v && String(v).trim();
    }).map(function (v) { return String(v).trim(); });

    [p.website, p.links].forEach(function (list) {
      String(list || '').split(/[,;]/).forEach(function (part) {
        var t = part.trim();
        if (t) contact.push(t);
      });
    });

    if (contact.length) {
      blocks.push(para(run(contact.join('  ·  '), { size: 9, colour: '#4B5363' }), {
        style: 'Contact', align: headerAlign, spacingAfter: 120
      }));
    }

    function heading(title) {
      blocks.push(para(run(String(title).toUpperCase(), { bold: true, size: 10.5, spacing: 1 }),
        { style: 'SectionHeading', border: '#C9CFDA', spacingBefore: 220, spacingAfter: 60 }));
    }

    /* Each section is built by its own function so the order can come from
       state.sectionOrder — the same key the preview uses. Templates never enter
       into it: DOCX is a semantic re-author, not a copy of the rendered sheet. */
    function pushSummary() {
      if (!state.summary || !String(state.summary).trim()) return;
      heading('Summary');
      pushRichBlocks(blocks, String(state.summary).trim(), { size: 10.5, numBase: 1 });
    }

    function pushExperience() {
      var experience = (state.experience || []).filter(function (job) {
        return (job.role && job.role.trim()) || (job.company && job.company.trim());
      });
      if (!experience.length) return;

      heading('Experience');
      experience.forEach(function (job) {
        blocks.push(para(
          run(job.role || job.company || '', { bold: true, size: 10.5 }) +
          (job.start || job.end
            ? run('\t' + [job.start, job.end].filter(Boolean).join(' – '), { size: 9, colour: '#6B7484' })
            : ''),
          { style: 'ItemTitle', spacingBefore: 100 }
        ));

        var sub = [job.company, job.location].filter(function (v) { return v && v.trim(); }).join(' · ');
        if (sub) blocks.push(para(run(sub, { size: 9.5, colour: '#4B5363' }), { style: 'ItemSub' }));

        /* Rich highlights: a "1." line becomes a real numbered list, a bare or
           "-" line a bullet, matching what the sheet shows. */
        /* The entry's Bullets switch decides whether bare lines are list items.
           With it off they are plain paragraphs, matching the sheet. */
        var wantsBullets = job.bullets !== false;
        var rich = window.RichText ? window.RichText.parse(job.summary, wantsBullets) : null;
        var bulletId = numId;

        if (rich) {
          rich.forEach(function (block) {
            if (block.type === 'ol') {
              block.items.forEach(function (item) {
                var runs = runsFromHtml(item.html, { size: 10 });
                blocks.push(para(runs, { style: 'Bullet', numId: bulletId + 40 }));
              });
              numId += 1;
            } else {
              /* A plain-paragraph block (Bullets switch off) must NOT carry the
                 Bullet style or a numId — that is what drew a dot in Word while
                 the sheet showed plain text. */
              block.items.forEach(function (item) {
                var runs = runsFromHtml(item.html, { size: 10 });
                if (block.type === 'ul') {
                  blocks.push(para(runs, { style: 'Bullet', numId: bulletId }));
                } else {
                  blocks.push(para(runs, { style: 'Body' }));
                }
              });
            }
          });
          numId += 1;
        } else {
          String(job.summary || '').split('\n').forEach(function (line) {
            var text = line.trim().replace(/^[-•*]\s*/, '');
            if (!text) return;
            if (wantsBullets) {
              blocks.push(para(run(text, { size: 10 }), { style: 'Bullet', numId: numId }));
            } else {
              blocks.push(para(run(text, { size: 10 }), { style: 'Body' }));
            }
          });
          numId += 1;
        }
      });
    }

    function pushEducation() {
      var education = (state.education || []).filter(function (edu) {
        return (edu.degree && edu.degree.trim()) || (edu.school && edu.school.trim());
      });
      if (!education.length) return;

      heading('Education');
      education.forEach(function (edu) {
        blocks.push(para(
          run(edu.degree || edu.school || '', { bold: true, size: 10.5 }) +
          (edu.start || edu.end
            ? run('\t' + [edu.start, edu.end].filter(Boolean).join(' – '), { size: 9, colour: '#6B7484' })
            : ''),
          { style: 'ItemTitle', spacingBefore: 100 }
        ));

        var sub = [edu.school, edu.location].filter(function (v) { return v && v.trim(); }).join(' · ');
        if (sub) blocks.push(para(run(sub, { size: 9.5, colour: '#4B5363' }), { style: 'ItemSub' }));
        if (edu.details && edu.details.trim()) {
          pushRichBlocks(blocks, edu.details.trim(), { size: 10, numBase: numId });
        }
      });
    }

    function pushSkills() {
      var skills = (state.skills || []).filter(function (g) {
        return (g.category && g.category.trim()) || (g.items && g.items.trim());
      });
      if (!skills.length) return;

      heading('Skills');
      skills.forEach(function (group) {
        var runs = '';
        if (group.category && group.category.trim()) {
          runs += run(group.category.trim() + ': ', { bold: true, size: 10 });
        }
        if (group.items) runs += run(String(group.items).trim(), { size: 10 });
        blocks.push(para(runs, { style: 'Body', spacingAfter: 20 }));
      });
    }

    function pushProjects() {
      var projects = (state.projects || []).filter(function (item) {
        return (item.name && item.name.trim()) || (item.description && item.description.trim());
      });
      if (!projects.length) return;

      heading('Projects');
      projects.forEach(function (item) {
        var runs = run(item.name || 'Project', { bold: true, size: 10.5 });
        if (item.tech && item.tech.trim()) {
          runs += run(' — ' + item.tech.trim(), { size: 9.5, colour: '#4B5363' });
        }
        if (item.link && item.link.trim()) {
          runs += run('  ' + item.link.trim(), { size: 9, colour: accent });
        }
        blocks.push(para(runs, { style: 'ItemTitle', spacingBefore: 100 }));

        if (item.description && item.description.trim()) {
          pushRichBlocks(blocks, item.description.trim(), { size: 10, numBase: numId });
        }
      });
    }

    var BUILDERS = {
      summary: pushSummary,
      experience: pushExperience,
      education: pushEducation,
      skills: pushSkills,
      projects: pushProjects
    };
    var ORDER = ['summary', 'experience', 'education', 'skills', 'projects'];

    /* Follow the resume's own section order when it has one; fall back to the
       default order for older data, and append anything the order omits. */
    var order = Array.isArray(state.sectionOrder) ? state.sectionOrder.slice() : [];
    ORDER.forEach(function (key) { if (order.indexOf(key) === -1) order.push(key); });

    /* Sections the user has hidden are skipped entirely — no heading, no body, no
       spacing. This is the only export path that needs to know about visibility:
       the PDF, SVG and PNG writers measure a clone of #resume, which already
       omits hidden sections. */
    var hidden = Array.isArray(state.sectionHidden) ? state.sectionHidden : [];
    order.forEach(function (key) {
      if (hidden.indexOf(key) !== -1) return;
      if (BUILDERS[key]) BUILDERS[key]();
    });

    /* The header block is always pushed, so this can only fire if something
       upstream is broken. Hiding every section still leaves the name and contact
       details, which is a legitimate one-block document. */
    /* Remember whether any numbered list was written, so numbering.xml only
       carries the decimal abstractNum when something needs it. */
    buildDocument.usedDecimalList = /w:numId w:val="(4[1-9]|[5-8][0-9])"/.test(blocks.join(''));

    if (!blocks.length) {
      throw new Error('Nothing to export — the resume is empty.');
    }

    return blocks.join('');
  }

  var STYLES = function (accent, design) {
    var d = design || DESIGN_DEFAULTS;
    var font = WORD_FONTS[d.font] || WORD_FONTS.template;
    /* Baseline, not a derivation: Word's own defaults were 10.5pt (21 half
       points) and 1.15 line spacing (276 = 1.15 x 240), which are deliberately
       not the sheet's pixel values because Word's text metrics differ. Both
       controls scale that baseline, so an untouched design still produces
       exactly the old file. */
    var sz = Math.round(21 * (d.bodySize / DESIGN_DEFAULTS.bodySize));
    var line = Math.round(276 * (d.lineHeight / DESIGN_DEFAULTS.lineHeight));
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
'<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:docDefaults><w:rPrDefault><w:rPr>' +
    '<w:rFonts w:ascii="' + font.ascii + '" w:hAnsi="' + font.ascii + '" w:cs="' + font.cs + '"/>' +
    '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/>' +
  '</w:rPr></w:rPrDefault>' +
  '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="' + line + '" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
  '</w:docDefaults>' +
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/>' +
    '<w:pPr><w:spacing w:after="0"/></w:pPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Name"><w:name w:val="Resume Name"/>' +
    '<w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="left"/></w:pPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Role"><w:name w:val="Resume Role"/>' +
    '<w:basedOn w:val="Normal"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Contact"><w:name w:val="Resume Contact"/>' +
    '<w:basedOn w:val="Normal"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="SectionHeading"><w:name w:val="Section Heading"/>' +
    '<w:basedOn w:val="Normal"/><w:pPr><w:keepNext/></w:pPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Body"><w:name w:val="Resume Body"/>' +
    '<w:basedOn w:val="Normal"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="ItemTitle"><w:name w:val="Item Title"/>' +
    '<w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:tabs>' +
      '<w:tab w:val="right" w:pos="9360"/></w:tabs></w:pPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="ItemSub"><w:name w:val="Item Sub"/>' +
    '<w:basedOn w:val="Normal"/><w:pPr><w:keepNext/></w:pPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Bullet"><w:name w:val="Resume Bullet"/>' +
    '<w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360" w:hanging="180"/></w:pPr></w:style>' +
  '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/>' +
    '<w:rPr><w:color w:val="' + hex(accent) + '"/></w:rPr></w:style>' +
'</w:styles>'; };

  function numberingXml(needDecimal) {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
'<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:abstractNum w:abstractNumId="0">' +
    '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/>' +
    '<w:lvlText w:val="•"/><w:lvlJc w:val="left"/>' +
    '<w:pPr><w:ind w:left="360" w:hanging="180"/></w:pPr>' +
    '<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr></w:lvl>' +
  '</w:abstractNum>' +
  /* Decimal sibling for numbered lists — emitted only when a numbered list
     actually exists, so a resume without one produces the byte-identical package
     it always did. Without it Word would draw a bullet for a "1." list, which is
     the one thing a numbered list must not do. */
  (needDecimal
    ? '<w:abstractNum w:abstractNumId="1">' +
        '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/>' +
        '<w:lvlText w:val="%1."/><w:lvlJc w:val="left"/>' +
        '<w:pPr><w:ind w:left="360" w:hanging="180"/></w:pPr>' +
        '<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr></w:lvl>' +
      '</w:abstractNum>'
    : '') +
  /* One num per list, so each list restarts its own numbering. */
  (function () {
    var out = '';
    for (var i = 1; i <= 40; i++) {
      out += '<w:num w:numId="' + i + '"><w:abstractNumId w:val="0"/></w:num>';
    }
    for (var j = 41; needDecimal && j <= 80; j++) {
      out += '<w:num w:numId="' + j + '"><w:abstractNumId w:val="1"/></w:num>';
    }
    return out;
  })() +
'</w:numbering>';
  }

  var CONTENT_TYPES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
  '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' +
  '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
'</Types>';

  var ROOT_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
'</Relationships>';

  var DOC_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>' +
'</Relationships>';

  function coreProps(title) {
    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"' +
      ' xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"' +
      ' xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + xml(title) + '</dc:title>' +
      '<dc:creator>Resume Builder</dc:creator>' +
      '<cp:lastModifiedBy>Resume Builder</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>' +
      '</cp:coreProperties>';
  }

  /* A4 with 18mm side margins, 16mm top/bottom, mirroring the print CSS. */
  var DOCUMENT = function (body, design) {
    var d = design || DESIGN_DEFAULTS;
    /* Word's margins were fixed at 907 twips top/bottom (16mm) and 1020
       left/right (18mm) — deliberately not the screen's 54px padding, because
       Word's own text metrics differ. Rather than invent new defaults, the
       margin control scales those original values proportionally, so the
       default reproduces the previous output byte for byte and moving the
       control still widens or narrows the page sensibly. */
    var ratio = d.margin / DESIGN_DEFAULTS.margin;
    var vert = Math.round(907 * ratio);
    var side = Math.round(1020 * ratio);
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<w:body>' + body +
    '<w:sectPr>' +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="' + vert + '" w:right="' + side + '" w:bottom="' + vert +
        '" w:left="' + side + '" w:header="708" w:footer="708" w:gutter="0"/>' +
    '</w:sectPr>' +
  '</w:body>' +
'</w:document>'; };

  /* Build the package bytes. Exposed for tests. */
  function buildDocx(state, options) {
    var opts = options || {};
    var when = opts.when || new Date();
    var accent = opts.accent || state.accent || '#2563eb';
    var design = readDesign(state);
    var title = opts.title ||
      ((state.personal && state.personal.fullName) || 'Resume');

    var files = [
      { name: '[Content_Types].xml', data: utf8(CONTENT_TYPES) },
      { name: '_rels/.rels', data: utf8(ROOT_RELS) },
      { name: 'word/document.xml', data: utf8(DOCUMENT(buildDocument(state, accent, design), design)) },
      { name: 'word/styles.xml', data: utf8(STYLES(accent, design)) },
      { name: 'word/numbering.xml', data: utf8(numberingXml(buildDocument.usedDecimalList)) },
      { name: 'word/_rels/document.xml.rels', data: utf8(DOC_RELS) },
      { name: 'docProps/core.xml', data: utf8(coreProps(title)) }
    ];

    return zip(files, when);
  }

  /* Mirrors the preview's own "has anything" test: a resume with no name, no
     summary and no entries is the empty state, not a document. */
  function hasContent(state) {
    var p = state.personal || {};
    var text = function (v) { return v && String(v).trim(); };
    if (text(p.fullName) || text(p.jobTitle) || text(p.email) ||
        text(p.phone) || text(p.location) || text(p.website) || text(p.links)) return true;
    if (text(state.summary)) return true;
    return ['experience', 'education', 'skills', 'projects'].some(function (key) {
      return (state[key] || []).some(function (item) {
        return Object.keys(item || {}).some(function (field) { return text(item[field]); });
      });
    });
  }

  function downloadDocx(state, options) {
    var opts = options || {};
    if (!hasContent(state)) {
      return Promise.reject(new Error('Nothing to export — the resume is empty.'));
    }
    var bytes = buildDocx(state, opts);
    var blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
    var name = api.file.filename(opts.fullName || (state.personal || {}).fullName, 'docx', opts.when);
    return {
      filename: api.file.download(blob, name),
      bytes: blob.size,
      pages: 1
    };
  }

  api.docx = {
    build: buildDocx,
    download: downloadDocx,
    crc32: crc32,
    zip: zip
  };
})(window);
