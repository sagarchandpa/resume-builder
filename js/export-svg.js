/* ==========================================================================
   export-svg.js — vector export
   --------------------------------------------------------------------------
   Serialises the measured geometry from export-core.js into a standalone SVG.
   Real <text> elements, not outlines and not a wrapped image, so the file
   stays small, stays crisp at any zoom and can be edited in a vector editor.

   Multi-page resumes produce one stacked SVG containing every A4 page; the
   pages are laid out vertically with the same page height, so the document
   reads correctly when scrolled or printed.
   ========================================================================== */
(function (global) {
  'use strict';

  var api = global.ResumeExport = global.ResumeExport || {};

  function buildSvg(resumeEl) {
    var model = api.core.build(resumeEl);
    return { svg: api.core.svgAll(model), model: model };
  }

  function downloadSvg(resumeEl, options) {
    var opts = options || {};
    var built = buildSvg(resumeEl);
    var blob = new Blob([built.svg], { type: 'image/svg+xml;charset=utf-8' });
    var name = api.file.filename(opts.fullName, 'svg', opts.when);
    return {
      filename: api.file.download(blob, name),
      pages: built.model.pages.length,
      bytes: blob.size
    };
  }

  api.svg = {
    build: buildSvg,
    download: downloadSvg
  };
})(window);
