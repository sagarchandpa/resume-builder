/* ==========================================================================
   export-png.js — high-resolution raster export
   --------------------------------------------------------------------------
   Each A4 page is rasterised from the same SVG geometry the vector export
   uses, so the PNG cannot disagree with the SVG or the PDF.

   Resolution is expressed in DPI against the 96dpi sheet the app is authored
   at: a 2x scale is 192dpi, 3x is 288dpi. Multi-page resumes produce one PNG
   per page (page-1.png, page-2.png, ...) rather than one very tall image,
   which is what you actually want when sharing or printing a page.

   Uses an <img> with an SVG data URL rather than an offscreen canvas draw,
   because that keeps vector text rendering through the platform's own font
   stack instead of a bitmap snapshot of a canvas we sized ourselves.
   ========================================================================== */
(function (global) {
  'use strict';

  var api = global.ResumeExport = global.ResumeExport || {};

  var DEFAULT_SCALE = 2;      // 192dpi — sharp on screen, modest file size
  var MAX_SCALE = 4;          // 384dpi
  var MAX_CANVAS_CHROME = 16000;  // Chromium's practical canvas limit

  function loadImage(svgText) {
    return new Promise(function (resolve, reject) {
      var blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var img = new Image();

      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not rasterise the resume.'));
      };
      img.src = url;
    });
  }

  function drawToBlob(svgText, width, height, scale) {
    var cssW = Math.round(width * scale);
    var cssH = Math.round(height * scale);

    if (cssW > MAX_CANVAS_CHROME || cssH > MAX_CANVAS_CHROME) {
      throw new Error('Requested PNG resolution is too large for this browser.');
    }

    return loadImage(svgText).then(function (img) {
      var canvas = document.createElement('canvas');
      canvas.width = cssW;
      canvas.height = cssH;

      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.drawImage(img, 0, 0, cssW, cssH);

      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
          if (!blob) {
            reject(new Error('The browser could not encode the PNG.'));
            return;
          }
          resolve(blob);
        }, 'image/png');
      });
    });
  }

  /* Render every page. Resolves to [{page, blob}] — the caller decides whether
     to download one page or all of them. */
  function render(resumeEl, options) {
    var opts = options || {};
    var scale = Math.min(Math.max(parseFloat(opts.scale) || DEFAULT_SCALE, 1), MAX_SCALE);

    var model = api.core.build(resumeEl);
    var jobs = model.pages.map(function (page, index) {
      var svg = api.core.svgForPage(model, index);
      return drawToBlob(svg, model.pageWidth, model.pageHeight, scale)
        .then(function (blob) {
          return { page: index + 1, blob: blob, width: Math.round(model.pageWidth * scale), height: Math.round(model.pageHeight * scale) };
        });
    });

    return Promise.all(jobs).then(function (results) {
      return { pages: results, scale: scale, dpi: Math.round(96 * scale), model: model };
    });
  }

  function downloadPng(resumeEl, options) {
    var opts = options || {};

    return render(resumeEl, opts).then(function (out) {
      var base = api.file.filename(opts.fullName, 'png', opts.when).replace(/\.png$/, '');
      var names = [];

      out.pages.forEach(function (item) {
        var name = out.pages.length === 1
          ? base + '.png'
          : base + '-page-' + item.page + '.png';
        api.file.download(item.blob, name);
        names.push(name);
      });

      return {
        filenames: names,
        pages: out.pages.length,
        dpi: out.dpi,
        bytes: out.pages.reduce(function (sum, p) { return sum + p.blob.size; }, 0)
      };
    });
  }

  api.png = {
    render: render,
    download: downloadPng,
    DEFAULT_SCALE: DEFAULT_SCALE
  };
})(window);
