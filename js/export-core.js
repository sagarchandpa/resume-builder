/* ==========================================================================
   export-core.js — geometry model shared by the SVG, PNG and PDF exports
   --------------------------------------------------------------------------
   Why this exists
   ---------------
   The resume is rendered once, by renderResume() in app.js, into #resume.
   Re-rendering the same content a second way (say, building HTML for Word) is
   how the preview and the export drift apart. So every vector export measures
   the REAL rendered sheet and turns it into a small list of drawing
   primitives:

     { type: 'text' | 'rect' | 'line' | 'circle', ... }

   export-svg.js serialises those to SVG, export-png.js rasterises them through
   the SVG, export-pdf.js wraps the rasterised pages in a PDF. There is exactly
   one geometry source, so the three formats cannot disagree.

   Measurement happens on an offscreen CLONE of #resume at a fixed A4 width, so
   the responsive `zoom`, the current paper view and the UI theme cannot leak
   into the file. Exports always show true white paper with the real accent.

   Exposes: window.ResumeExport.core
   ========================================================================== */
(function (global) {
  'use strict';

  /* A4 at 96dpi: 210mm x 297mm. The sheet is authored at this size already
     (.resume is width:794px; min-height:1123px in style.css). */
  var PAGE = { width: 794, height: 1123 };

  /* Never export more than this many pages. A malformed/pasted resume should
     fail loudly rather than freeze the tab. */
  var MAX_PAGES = 20;

  /* ---------------------------------------------------------------- utils */

  function num(value) {
    var n = parseFloat(value);
    return isFinite(n) ? n : 0;
  }

  function escapeXml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /* Computed colours arrive as `rgb(r, g, b)` / `rgba(...)`. SVG accepts those
     verbatim, but `color-mix()` results can come back as `color(srgb ...)` in
     newer Chromium, which older SVG rasterisers reject. Normalise everything
     to #rrggbb via the canvas, with a safe fallback. */
  var colourCanvas = null;
  var colourCache = Object.create(null);

  function toHexColour(value, fallback) {
    var input = String(value || '').trim();
    if (!input) return fallback || '#000000';
    if (input.charAt(0) === '#' ) return input;
    if (colourCache[input]) return colourCache[input];

    var out = fallback || '#000000';
    try {
      if (!colourCanvas) {
        colourCanvas = document.createElement('canvas');
        colourCanvas.width = colourCanvas.height = 1;
      }
      var ctx = colourCanvas.getContext('2d');
      /* Canvas resolves any CSS colour to rgba() on fillStyle. Painting a pixel
         is the only portable way to force that for color()/color-mix(). */
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000000';
      ctx.fillStyle = input;
      ctx.fillRect(0, 0, 1, 1);
      var data = ctx.getImageData(0, 0, 1, 1).data;
      if (data[3] === 0 && input !== 'transparent') {
        out = fallback || '#000000';
      } else {
        out = '#' + [data[0], data[1], data[2]].map(function (c) {
          var h = c.toString(16);
          return h.length === 1 ? '0' + h : h;
        }).join('');
      }
    } catch (err) {
      out = fallback || '#000000';
    }
    colourCache[input] = out;
    return out;
  }

  /* ------------------------------------------------------------------ text
     Wrapping and metrics.
     --------------------------------------------------------------------
     Text is measured with a canvas using the element's own computed font, so
     line breaks match what the browser did in the preview closely enough that
     nothing overflows its box. This is deterministic and needs no DOM range
     walking, which keeps the code testable. */

  var metricsCanvas = null;

  function ctx2d() {
    if (!metricsCanvas) {
      metricsCanvas = document.createElement('canvas');
      metricsCanvas.width = metricsCanvas.height = 8;
    }
    return metricsCanvas.getContext('2d');
  }

  function canvasFont(spec) {
    return (spec.style === 'italic' ? 'italic ' : '') +
      spec.weight + ' ' + spec.size + 'px ' + spec.family;
  }

  function measureWidth(text, spec) {
    var ctx = ctx2d();
    ctx.font = canvasFont(spec);
    var width = ctx.measureText(text).width;
    /* letter-spacing is not part of measureText's advance in most browsers. */
    if (spec.letterSpacing) width += spec.letterSpacing * text.length;
    return width;
  }

  /* Baseline offset from the top of a line box, so text sits where CSS put it.
     Falls back to a 0.8em approximation when font metrics are unavailable. */
  function baselineOffset(spec) {
    var ctx = ctx2d();
    ctx.font = canvasFont(spec);
    var m = ctx.measureText('Hxg');
    var ascent = m.fontBoundingBoxAscent;
    var descent = m.fontBoundingBoxDescent;
    if (!isFinite(ascent) || !isFinite(descent)) {
      ascent = spec.size * 0.8;
      descent = spec.size * 0.2;
    }
    return (spec.lineHeight - (ascent + descent)) / 2 + ascent;
  }

  /* Break `tokens` (styled runs) into lines no wider than `maxWidth`.
     Returns [{segments:[{text,x,width,spec}], width, height}] */
  function wrapTokens(tokens, maxWidth, fallbackSpec) {
    var lines = [];
    var current = { segments: [], width: 0, height: 0 };

    function pushLine() {
      if (current.segments.length || current.height) lines.push(current);
      current = { segments: [], width: 0, height: 0 };
    }

    tokens.forEach(function (token) {
      var spec = token.spec;
      var lineHeight = spec.lineHeight;
      if (lineHeight > current.height) current.height = lineHeight;

      /* Split on spaces but keep them, so wrapping can drop them cleanly. */
      var words = String(token.text).match(/\S+\s*|\s+/g) || [];

      words.forEach(function (word) {
        var width = measureWidth(word, spec);
        var isSpace = /^\s+$/.test(word);

        if (current.width + width > maxWidth + 0.5 && current.width > 0 && !isSpace) {
          /* Trim a trailing space before breaking. */
          var last = current.segments[current.segments.length - 1];
          if (last && /\s$/.test(last.text)) {
            current.width -= measureWidth(last.text.match(/\s+$/)[0], last.spec);
            last.text = last.text.replace(/\s+$/, '');
            last.width = measureWidth(last.text, last.spec);
            if (!last.text) current.segments.pop();
          }
          pushLine();
          if (lineHeight > current.height) current.height = lineHeight;
        }

        if (isSpace && current.width === 0) return;  // no leading spaces

        var lastSeg = current.segments[current.segments.length - 1];
        if (lastSeg && lastSeg.spec === spec) {
          lastSeg.text += word;
          lastSeg.width = measureWidth(lastSeg.text, spec);
        } else {
          current.segments.push({ text: word, x: current.width, width: width, spec: spec });
        }
        current.width += width;
      });
    });

    pushLine();
    /* An empty element still occupies one line box. */
    if (!lines.length) lines.push({ segments: [], width: 0, height: fallbackSpec ? fallbackSpec.lineHeight : 0 });
    return lines;
  }

  /* ------------------------------------------------------- style capture */

  function specOf(cs, parentCs) {
    var size = num(cs.fontSize);
    var rawLineHeight = cs.lineHeight;
    var lineHeight = rawLineHeight === 'normal' ? size * 1.35 : num(rawLineHeight);
    if (!lineHeight) lineHeight = size * 1.35;

    var transform = cs.textTransform;
    var family = cs.fontFamily;

    return {
      family: family,
      size: size,
      weight: parseInt(cs.fontWeight, 10) || 400,
      style: cs.fontStyle === 'italic' ? 'italic' : 'normal',
      /* Computed, not the shorthand: `text-decoration` is a shorthand in older
         engines and reads as "none" on the element itself in some cases. */
      underline: (cs.textDecorationLine || '').indexOf('underline') !== -1,
      letterSpacing: cs.letterSpacing === 'normal' ? 0 : num(cs.letterSpacing),
      lineHeight: lineHeight,
      transform: transform,
      colour: toHexColour(cs.color, parentCs ? toHexColour(parentCs.color, '#1b1f26') : '#1b1f26'),
      align: cs.textAlign || 'left'
    };
  }

  function applyTransform(text, transform) {
    if (transform === 'uppercase') return text.toUpperCase();
    if (transform === 'lowercase') return text.toLowerCase();
    if (transform === 'capitalize') {
      return text.replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); });
    }
    return text;
  }

  function isBlockDisplay(display) {
    return display === 'block' || display === 'flex' || display === 'grid' ||
      display === 'list-item' || display === 'table' || display === 'flow-root';
  }

  function isHidden(el) {
    var cs = global.getComputedStyle(el);
    return cs.display === 'none' || cs.visibility === 'hidden' ||
      num(cs.opacity) === 0;
  }

  /* --------------------------------------------------- inline collection
     Collect the inline content of `el` as styled tokens, relative to its own
     content box. Block-level descendants are not included (the walker visits
     those separately). */

  function collectTokens(el, baseCs, originLeft) {
    var tokens = [];

    function visit(node, cs) {
      if (node.nodeType === 3) {                       // text
        var raw = node.nodeValue.replace(/\s+/g, ' ');
        if (!raw.trim()) return;
        var spec = specOf(cs, baseCs);
        tokens.push({ text: applyTransform(raw, spec.transform), spec: spec });
        return;
      }
      if (node.nodeType !== 1) return;
      if (isHidden(node)) return;

      var childCs = global.getComputedStyle(node);
      var display = childCs.display;
      if (isBlockDisplay(display)) return;             // handled as its own block

      /* Inline-block descendants inside a flex row are positioned by flex, so
         they are measured as their own block too. */
      if (display === 'inline-block' && originLeft !== null) return;

      Array.prototype.forEach.call(node.childNodes, function (child) {
        visit(child, childCs);
      });
    }

    Array.prototype.forEach.call(el.childNodes, function (node) {
      visit(node, baseCs);
    });

    return tokens;
  }

  /* ------------------------------------------------------------ measure */

  function contentBox(el, originLeft, originTop) {
    var cs = global.getComputedStyle(el);
    var rect = el.getBoundingClientRect();
    var left = rect.left - originLeft + num(cs.paddingLeft);
    var top = rect.top - originTop + num(cs.paddingTop);
    var right = rect.right - originLeft - num(cs.paddingRight);
    var bottom = rect.bottom - originTop - num(cs.paddingBottom);
    return { left: left, top: top, right: right, bottom: bottom, width: right - left, cs: cs, rect: rect };
  }

  /* Turn one leaf block into text primitives, one per visual line. */
  function emitText(el, originLeft, originTop, out, fallbackSpec) {
    var box = contentBox(el, originLeft, originTop);
    var cs = box.cs;
    var baseSpec = specOf(cs, fallbackSpec);

    var tokens = collectTokens(el, cs, box.left);
    if (!tokens.length) return null;

    var lines = wrapTokens(tokens, box.width, baseSpec);
    var y = box.top;

    lines.forEach(function (line) {
      var x = box.left;
      if (baseSpec.align === 'center') {
        x = box.left + Math.max(0, (box.width - line.width) / 2);
      } else if (baseSpec.align === 'right' || baseSpec.align === 'end') {
        x = box.left + Math.max(0, box.width - line.width);
      }

      var baseline = y + baselineOffset(baseSpec);

      line.segments.forEach(function (seg) {
        if (seg.text.trim()) {
          out.push({
            type: 'text',
            x: x + seg.x,
            y: baseline,
            /* Top of the line box. Pagination cuts here, so a page break can
               never fall through the middle of a line's glyphs. */
            lineTop: y,
            lineHeight: line.height || baseSpec.lineHeight,
            text: seg.text.replace(/\s+$/, ''),
            spec: seg.spec
          });
        }
      });

      y += line.height || baseSpec.lineHeight;
    });

    return { top: box.top, height: y - box.top };
  }

  /* Walk the rendered sheet and produce primitives in sheet coordinates. */
  function walk(el, originLeft, originTop, out, parentSpec) {
    if (isHidden(el)) return;

    /* An <img> (the profile photo) has no children to recurse into and no
       text to emit — without this branch it would silently vanish from every
       export. Measure its box like a block, carry the source through as an
       image primitive, and take the border-radius along so the SVG can clip
       it back into the circle the preview shows. */
    if (el.tagName === 'IMG') {
      var imgRect = el.getBoundingClientRect();
      var imgX = imgRect.left - originLeft;
      var imgY = imgRect.top - originTop;
      out.push({ type: 'block', x: imgX, y: imgY, w: imgRect.width, h: imgRect.height });
      var imgHref = el.getAttribute('src') || '';
      if (imgHref) {
        out.push({
          type: 'image',
          x: imgX, y: imgY, w: imgRect.width, h: imgRect.height,
          href: imgHref,
          radius: num(global.getComputedStyle(el).borderTopLeftRadius)
        });
      }
      return;
    }

    var cs = global.getComputedStyle(el);
    var rect = el.getBoundingClientRect();
    var display = cs.display;

    /* A block container: draw its decoration, then either lay out its inline
       content here or recurse into its element children. */
    if (isBlockDisplay(display)) {
      var top = rect.top - originTop;
      var left = rect.left - originLeft;
      var width = rect.width;
      var height = rect.height;

      /* Record the block's own box. Pagination uses these to keep a block's
         lines on one page instead of slicing through a flex row whose children
         sit a few pixels above/below the row's own edges. */
      out.push({ type: 'block', x: left, y: top, w: width, h: height });

      /* Background, if the element paints one. */
      var bg = cs.backgroundColor;
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
        out.push({
          type: 'rect',
          x: left, y: top, w: width, h: height,
          fill: toHexColour(bg, '#ffffff'),
          radius: num(cs.borderTopLeftRadius)
        });
      }

      /* Bottom rule — section titles and the modern header use one. */
      var borderBottom = num(cs.borderBottomWidth);
      if (borderBottom > 0 && cs.borderBottomStyle !== 'none') {
        out.push({
          type: 'line',
          x1: left + num(cs.borderLeftWidth),
          y1: top + height - borderBottom / 2,
          x2: left + width - num(cs.borderRightWidth),
          y2: top + height - borderBottom / 2,
          colour: toHexColour(cs.borderBottomColor, '#d8dee9'),
          width: borderBottom
        });
      }

      /* Bullet marker for list items. A <ol> draws its number as ordinary inline
         text instead (see .res-num), so it must not also get a circle — that is
         why this checks the list style rather than just the display type. */
      if (display === 'list-item' && cs.listStyleType !== 'decimal') {
        out.push({
          type: 'circle',
          cx: left - 9,
          cy: top + num(cs.fontSize) * 0.62,
          r: 1.9,
          fill: toHexColour(cs.color, '#4b5363')
        });
      }

      /* Flex/grid containers position their children themselves, so measure
         each child rather than re-flowing the text as one run. */
      var positioned = (display === 'flex' || display === 'grid' || display === 'inline-flex');
      var hasBlockChild = positioned;

      if (!hasBlockChild) {
        Array.prototype.forEach.call(el.children, function (child) {
          if (isHidden(child)) return;
          if (isBlockDisplay(global.getComputedStyle(child).display)) hasBlockChild = true;
        });
      }

      if (hasBlockChild) {
        Array.prototype.forEach.call(el.children, function (child) {
          walk(child, originLeft, originTop, out, specOf(cs, parentSpec));
        });
      } else {
        emitText(el, originLeft, originTop, out, parentSpec);
      }
      return;
    }

    /* Inline element reached directly (rare — e.g. an inline wrapper). */
    emitText(el, originLeft, originTop, out, parentSpec);
  }

  /* -------------------------------------------------------------- pages */

  function paginate(primitives, contentHeight) {
    var total = Math.max(contentHeight, PAGE.height);

    /* Candidate cut points are the top and bottom edges of every block, plus
       the top/bottom of each text line. A cut is only accepted if it lies in
       the gap BETWEEN blocks — never inside any block's vertical extent — so a
       heading, a row or a flex header can never be split across two pages. */
    var blocks = primitives.filter(function (p) { return p.type === 'block'; });
    var cutSet = {};

    primitives.forEach(function (p) {
      if (p.type === 'text' && typeof p.lineTop === 'number') {
        cutSet[Math.round(p.lineTop)] = true;
        cutSet[Math.round(p.lineTop + (p.lineHeight || p.spec.size))] = true;
      } else if (p.type === 'rect') {
        cutSet[Math.round(p.y)] = true;
        cutSet[Math.round(p.y + p.h)] = true;
      }
    });
    blocks.forEach(function (b) {
      cutSet[Math.round(b.y)] = true;
      cutSet[Math.round(b.y + b.h)] = true;
    });

    /* A cut is illegal if it falls anywhere inside a painted line's box, or
       strictly inside any block. Line boxes are the binding constraint: a text
       line's glyphs occupy exactly that extent. */
    var textBoxes = primitives
      .filter(function (p) { return p.type === 'text' && typeof p.lineTop === 'number'; })
      .map(function (p) {
        return { top: p.lineTop, bottom: p.lineTop + (p.lineHeight || p.spec.size) };
      });

    function insideABlock(y) {
      var inLine = textBoxes.some(function (box) {
        return y > box.top + 0.5 && y < box.bottom - 0.5;
      });
      if (inLine) return true;
      return leafBlocks.some(function (b) {
        return y > b.y + 0.5 && y < b.y + b.h - 0.5;
      });
    }

    /* Only LEAF blocks constrain a cut. A container (including the sheet
       itself) spans many blocks and would otherwise make every candidate
       look illegal, forcing a blind cut straight through a line. */
    var leafBlocks = blocks.filter(function (b) {
      return !blocks.some(function (other) {
        return other !== b && other.y >= b.y && other.y + other.h <= b.y + b.h + 0.01;
      });
    });

    var cuts = Object.keys(cutSet)
      .map(Number)
      .filter(function (y) { return !insideABlock(y); })
      .sort(function (a, b) { return a - b; });

    var pages = [];
    var start = 0;
    var guard = 0;

    while (start < total - 0.5) {
      if (++guard > MAX_PAGES) {
        throw new Error('Resume is longer than ' + MAX_PAGES + ' pages; refusing to export.');
      }

      var ideal = start + PAGE.height;
      if (ideal >= total - 0.5) { pages.push({ start: start, end: total }); break; }

      /* Pick the latest safe cut that is not so early the page looks empty. */
      var best = -1;
      for (var i = 0; i < cuts.length; i++) {
        if (cuts[i] > ideal) break;
        if (cuts[i] > start + PAGE.height * 0.35) best = cuts[i];
      }
      var end = best > start ? best : ideal;
      pages.push({ start: start, end: end });
      start = end;
    }

    if (!pages.length) pages.push({ start: 0, end: PAGE.height });
    return pages;
  }

  /* ------------------------------------------------------------- build */

  /* Measure #resume offscreen and return
     { primitives, pages:[{primitives, offsetY}], background, width, height } */
  function build(resumeEl) {
    if (!resumeEl) throw new Error('No resume element to export.');

    var host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText =
      'position:absolute;left:-100000px;top:0;width:' + PAGE.width + 'px;' +
      'height:auto;overflow:visible;pointer-events:none;z-index:-1;';

    var clone = resumeEl.cloneNode(true);

    /* Strip the screen-only paper view and neutralise responsive scaling, so
       the export is always the plain white sheet at real A4 size. */
    clone.className = clone.className
      .split(/\s+/)
      .filter(function (c) { return c && c.indexOf('view-') !== 0; })
      .join(' ');
    clone.style.zoom = '1';
    clone.style.transform = 'none';
    clone.style.width = PAGE.width + 'px';
    clone.style.minHeight = PAGE.height + 'px';
    clone.style.margin = '0';
    clone.style.boxShadow = 'none';

    /* Use the printed sheet's spacing, not the screen's. style.css defines the
       tighter print rhythm once as tokens and applies the same set here, so
       the exported page breaks exactly where the browser's print view does. */
    clone.classList.add('sheet-export');

    host.appendChild(clone);
    document.body.appendChild(host);

    var primitives = [];
    var result;

    try {
      var rect = clone.getBoundingClientRect();
      var originLeft = rect.left;
      var originTop = rect.top;

      /* Sheet background first, so everything paints on top of it. */
      var cs = global.getComputedStyle(clone);
      var paper = toHexColour(cs.backgroundColor, '#ffffff');
      if (paper === '#ffffff') paper = toHexColour(cs.getPropertyValue('--paper'), '#ffffff');

      var contentHeight = Math.max(clone.scrollHeight, rect.height);

      primitives.push({ type: 'rect', x: 0, y: 0, w: PAGE.width, h: contentHeight, fill: paper, radius: 0 });

      walk(clone, originLeft, originTop, primitives, null);

      var pages = paginate(primitives, contentHeight);

      result = {
        primitives: primitives,
        pages: pages.map(function (page) {
          return {
            offsetY: page.start,
            primitives: primitives.filter(function (p) {
              if (p.type === 'block') return false;   // layout info only
              var y;
              if (p.type === 'line') y = Math.min(p.y1, p.y2);
              else if (p.type === 'circle') y = p.cy - p.r;
              else y = p.y;
              var h;
              if (p.type === 'rect') h = p.h;
              else if (p.type === 'line') h = 1;
              else if (p.type === 'text') h = p.spec.size;
              else if (p.type === 'image') h = p.h;
              else h = (p.r || 0) * 2;          // circle
              return y + h > page.start + 0.5 && y < page.end - 0.5;
            })
          };
        }),
        background: paper,
        width: PAGE.width,
        height: contentHeight,
        pageWidth: PAGE.width,
        pageHeight: PAGE.height
      };
    } finally {
      document.body.removeChild(host);
    }

    /* The empty state renders a "Your resume will appear here" placeholder.
       Exporting that would produce a file containing the app's own hint text,
       which is worse than refusing. Detect it and fail with a clear reason. */
    var isEmpty = clone.querySelector('.res-placeholder') !== null;
    if (isEmpty) {
      throw new Error('Nothing to export — the resume is empty.');
    }

    if (!result.pages.length || !result.primitives.length) {
      throw new Error('Nothing to export — the resume is empty.');
    }
    return result;
  }

  /* --------------------------------------------------------- svg writer */

  function primitivesToSvg(primitives, offsetY, width, height, background, idPrefix) {
    var parts = [];
    var clipSeq = 0;

    parts.push('<rect x="0" y="0" width="' + width + '" height="' + height +
      '" fill="' + (background || '#ffffff') + '"/>');

    primitives.forEach(function (p) {
      var y = p.type === 'line' ? Math.min(p.y1, p.y2) - offsetY : p.y - offsetY;

      if (p.type === 'rect') {
        parts.push('<rect x="' + round(p.x) + '" y="' + round(y) +
          '" width="' + round(p.w) + '" height="' + round(p.h) +
          '" fill="' + p.fill + '"' +
          (p.radius ? ' rx="' + round(p.radius) + '"' : '') + '/>');
        return;
      }

      if (p.type === 'line') {
        parts.push('<line x1="' + round(p.x1) + '" y1="' + round(p.y1 - offsetY) +
          '" x2="' + round(p.x2) + '" y2="' + round(p.y2 - offsetY) +
          '" stroke="' + p.colour + '" stroke-width="' + round(p.width) + '"/>');
        return;
      }

      if (p.type === 'circle') {
        parts.push('<circle cx="' + round(p.cx) + '" cy="' + round(p.cy - offsetY) +
          '" r="' + round(p.r) + '" fill="' + p.fill + '"/>');
        return;
      }

      if (p.type === 'image') {
        if (!p.href) return;
        var clipId = (idPrefix || '') + 'imgclip' + (++clipSeq);
        var imgAttrs = ' x="' + round(p.x) + '" y="' + round(y) +
          '" width="' + round(p.w) + '" height="' + round(p.h) +
          '" preserveAspectRatio="xMidYMid slice"';
        /* A rounded photo (the avatar and rail photos are circles) needs a
           clip: SVG <image> has no border-radius. The id is prefixed by page
           because svgAll() nests every page in ONE document — unprefixed ids
           would collide and page 2's photo would clip to page 1's box. */
        if (p.radius > 0.5) {
          parts.push('<defs><clipPath id="' + clipId + '">' +
            '<rect x="' + round(p.x) + '" y="' + round(y) +
            '" width="' + round(p.w) + '" height="' + round(p.h) +
            '" rx="' + round(p.radius) + '"/></clipPath></defs>');
          imgAttrs += ' clip-path="url(#' + clipId + ')"';
        }
        parts.push('<image href="' + escapeXml(p.href) + '"' + imgAttrs + '/>');
        return;
      }

      if (p.type === 'text') {
        var spec = p.spec;
        parts.push(
          '<text x="' + round(p.x) + '" y="' + round(y) + '"' +
          ' font-family="' + escapeXml(spec.family) + '"' +
          ' font-size="' + round(spec.size) + '"' +
          ' font-weight="' + spec.weight + '"' +
          (spec.style === 'italic' ? ' font-style="italic"' : '') +
          (spec.underline ? ' text-decoration="underline"' : '') +
          (spec.letterSpacing ? ' letter-spacing="' + round(spec.letterSpacing) + '"' : '') +
          ' fill="' + spec.colour + '">' +
          escapeXml(p.text) +
          '</text>');
      }
    });

    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
      '" viewBox="0 0 ' + width + ' ' + height + '">' + parts.join('') + '</svg>';
  }

  function round(n) {
    return Math.round((n || 0) * 100) / 100;
  }

  function svgForPage(model, index) {
    var page = model.pages[index];
    return primitivesToSvg(page.primitives, page.offsetY, model.pageWidth,
      model.pageHeight, model.background, '');
  }

  /* One SVG containing every page stacked vertically — still one valid,
     scalable document, and the simplest thing to open or place in a doc. */
  function svgAll(model) {
    var parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + model.pageWidth +
      '" height="' + (model.pageHeight * model.pages.length) + '" viewBox="0 0 ' +
      model.pageWidth + ' ' + (model.pageHeight * model.pages.length) + '">'];

    model.pages.forEach(function (page, i) {
      parts.push('<g transform="translate(0 ' + (i * model.pageHeight) + ')">');
      /* Per-page id prefix: clipPath ids must stay unique inside the single
         document svgAll() assembles. */
      parts.push(primitivesToSvg(page.primitives, page.offsetY, model.pageWidth,
          model.pageHeight, model.background, 'p' + i + '-')
        .replace(/^<svg[^>]*>/, '')
        .replace(/<\/svg>$/, ''));
      parts.push('</g>');
    });

    parts.push('</svg>');
    return parts.join('');
  }

  global.ResumeExport = global.ResumeExport || {};
  global.ResumeExport.core = {
    PAGE: PAGE,
    MAX_PAGES: MAX_PAGES,
    build: build,
    svgForPage: svgForPage,
    svgAll: svgAll,
    escapeXml: escapeXml,
    toHexColour: toHexColour
  };
})(window);
