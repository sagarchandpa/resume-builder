/* ==========================================================================
   js/richtext.js — Markdown-style inline formatting and lists

   ---------------------------------------------------------------------------
   WHY MARKERS AND NOT A RICH-TEXT EDITOR
   ---------------------------------------------------------------------------
   The editor is built on <textarea>. Storing HTML would mean rewriting the field
   layer, sanitising every paste, and migrating every existing save. Markers keep
   the stored value a plain string, so:

     * every resume saved before this feature is already valid,
     * the existing input handlers, undo history, IME and selection are untouched,
     * and the markup that reaches the page is produced only by this file.

   ---------------------------------------------------------------------------
   THE SAFETY PROPERTY
   ---------------------------------------------------------------------------
   Input is escaped FIRST, then markers are matched on the escaped text, and the
   only tags this module can ever emit are <strong>, <em>, <u>, <ul>, <ol>, <li>
   and <span class="res-num">. No user-supplied string can become a tag or an
   attribute, so there is no sanitiser to get wrong and no XSS surface: a stored
   "<script>" is escaped to &lt;script&gt; before anything else looks at it.

   ---------------------------------------------------------------------------
   SYNTAX
   ---------------------------------------------------------------------------
     **bold**    *italic* or _italic_    __underline__
     - item      bullet list
     1. item     numbered list
     (blank)     separates blocks
     anything else is a paragraph

   Deliberately small: four inline forms and two list kinds. Colour, size and font
   belong to the Design panel, and a second system competing with it is how a
   resume ends up looking like a ransom note.
   ========================================================================== */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------- escaping */

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------------------------------------------------------------- inline

     Applied to already-escaped text. Order matters: __underline__ before
     _italic_, and ** before *, so the longer marker wins.

     Each replacement requires the closing marker on the same line and at least
     one non-space character inside, so a stray asterisk ("5 * 3 = 15", or a
     half-typed marker while the user is still typing) renders literally. */

  var INLINE = [
    { re: /\*\*(?!\s)([^\n]+?)(?<!\s)\*\*/g, tag: 'strong' },
    { re: /__(?!\s)([^\n]+?)(?<!\s)__/g, tag: 'u' },
    { re: /(?<![\w*])\*(?!\s)([^\n*]+?)(?<!\s)\*(?![\w*])/g, tag: 'em' },
    { re: /(?<![\w_])_(?!\s)([^\n_]+?)(?<!\s)_(?![\w_])/g, tag: 'em' }
  ];

  function inline(escaped) {
    var out = escaped;
    INLINE.forEach(function (rule) {
      out = out.replace(rule.re, '<' + rule.tag + '>$1</' + rule.tag + '>');
    });
    return out;
  }

  /* ----------------------------------------------------------------- blocks */

  var BULLET = /^\s*[-•*]\s+(.*)$/;
  var NUMBER = /^\s*(\d{1,3})[.)]\s+(.*)$/;

  /**
   * Parse a rich field into blocks.
   *
   * Returns [{ type: 'p'|'ul'|'ol', items: [{ num, html }] }] where `html` is
   * escaped and may contain the inline tags above. Blank lines are separators and
   * never produce empty blocks, so "a\n\n\nb" is two paragraphs.
   */
  function parse(text, linesAreBullets) {
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var blocks = [];
    var current = null;

    function flush() {
      if (current) { blocks.push(current); current = null; }
    }

    lines.forEach(function (line) {
      var bullet = BULLET.exec(line);
      var number = NUMBER.exec(line);

      /* Some fields (experience highlights) treat every line as a list item
         whether or not it carries a marker. That is the pre-existing behaviour,
         and reproducing it here is what keeps an unformatted resume byte-for-byte
         identical to earlier releases. */
      if (linesAreBullets && !bullet && !number && line.trim()) {
        if (!current || current.type !== 'ul') { flush(); current = { type: 'ul', items: [] }; }
        current.items.push({ num: null, html: inline(escapeHtml(line.trim())) });
        return;
      }

      if (bullet) {
        if (!current || current.type !== 'ul') { flush(); current = { type: 'ul', items: [] }; }
        current.items.push({ num: null, html: inline(escapeHtml(bullet[1].trim())) });
        return;
      }

      if (number) {
        if (!current || current.type !== 'ol') { flush(); current = { type: 'ol', items: [] }; }
        /* The literal number is kept so "1. 1. 1." stays as the user typed it;
           a real <ol> would renumber it. */
        current.items.push({ num: number[1], html: inline(escapeHtml(number[2].trim())) });
        return;
      }

      if (!line.trim()) { flush(); return; }

      /* A plain line joins the current paragraph rather than starting a new
         block, which is what makes a wrapped sentence read as one paragraph. */
      if (!current || current.type !== 'p') { flush(); current = { type: 'p', items: [] }; }
      current.items.push({ num: null, html: inline(escapeHtml(line.trim())) });
    });

    flush();
    return blocks;
  }

  /** True when the text contains at least one marker this module understands. */
  function hasFormatting(text) {
    var s = String(text == null ? '' : text);
    if (/\*\*[^\n]+?\*\*/.test(s) || /__[^\n]+?__/.test(s)) return true;
    if (/(^|[^\w*])\*[^\s*][^\n*]*\*(?![\w*])/.test(s)) return true;
    if (/(^|[^\w_])_[^\s_][^\n_]*_(?![\w_])/.test(s)) return true;
    if (/^\s*(\d{1,3})[.)]\s+/m.test(s)) return true;
    return false;
  }

  /* ----------------------------------------------------------------- render */

  /**
   * Render blocks to HTML for the resume sheet.
   *
   * `opts.para(tag, html)` lets the caller keep its existing element names, so a
   * field that used to render `<div class="res-para">` still does.
   */
  function toHtml(text, opts) {
    var o = opts || {};
    var para = o.para || function (inner) { return '<div class="res-para">' + inner + '</div>'; };
    var blocks = parse(text, o.linesAreBullets);

    return blocks.map(function (block) {
      if (block.type === 'ul') {
        return '<ul class="res-bullets">' + block.items.map(function (item) {
          return '<li>' + item.html + '</li>';
        }).join('') + '</ul>';
      }

      if (block.type === 'ol') {
        return '<ol class="res-bullets res-bullets-num">' + block.items.map(function (item) {
          /* The marker is a real inline element, not ::marker, so the SVG walker
             captures it as ordinary text and the exports carry it unchanged. */
          return '<li><span class="res-num">' + escapeHtml(item.num) + '.</span> ' +
                 item.html + '</li>';
        }).join('') + '</ol>';
      }

      return para(block.items.map(function (item) { return item.html; }).join(' '));
    }).join('');
  }

  /**
   * Render to plain text — used by the Word export, which re-authors the document
   * from state rather than copying the sheet.
   */
  function toPlain(text) {
    return parse(text, false).map(function (block) {
      return block.items.map(function (item) {
        var prefix = block.type === 'ul' ? '• ' : (block.type === 'ol' ? item.num + '. ' : '');
        return prefix + stripTags(item.html);
      }).join('\n');
    }).join('\n');
  }

  /** Remove the inline tags this module emits, leaving their text. */
  function stripTags(html) {
    return String(html).replace(/<\/?(strong|em|u)>/g, '');
  }

  /** Inline-format one line: escape, then apply bold / italic / underline. */
  function line(text) {
    return inline(escapeHtml(String(text == null ? '' : text).trim()));
  }

  global.RichText = {
    escapeHtml: escapeHtml,
    inline: line,
    parse: parse,
    toHtml: toHtml,
    toPlain: toPlain,
    stripTags: stripTags,
    hasFormatting: hasFormatting
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = global.RichText;
})(typeof window !== 'undefined' ? window : globalThis);
