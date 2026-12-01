/* ==========================================================================
   export-pdf.js — one-click PDF download
   --------------------------------------------------------------------------
   Writes a real PDF file in the browser, with no library and no server.

   How: each A4 page is rasterised at high resolution (from the same SVG
   geometry as the SVG and PNG exports) and embedded as a JPEG in a minimal
   PDF 1.4 file. That is the smallest correct PDF that guarantees every glyph,
   margin and rule lands exactly where the preview shows it.

   Trade-off, stated plainly: the text is an image, so it is not selectable or
   searchable in a PDF reader. The "Download PDF" button in the header still
   opens the browser's print dialog, which produces a vector PDF with real,
   selectable text. Both paths end in a PDF; the dialog is the one to use when
   the text layer matters (ATS parsers, copy/paste, accessibility).

   Multi-page: content taller than one A4 sheet is cut only between text lines
   (see paginate() in export-core.js), so nothing is clipped mid-line.
   ========================================================================== */
(function (global) {
  'use strict';

  var api = global.ResumeExport = global.ResumeExport || {};

  /* 2x of the 96dpi sheet ≈ 192dpi. Good print quality without a huge file. */
  var DEFAULT_SCALE = 2;

  /* A4 in PostScript points: 210mm x 297mm at 72pt/inch. */
  var PAGE_W_PT = 595.28;
  var PAGE_H_PT = 841.89;

  /* ---------------------------------------------------------------- bytes */

  function strToBytes(text) {
    var out = new Uint8Array(text.length);
    for (var i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff;
    return out;
  }

  function concat(chunks) {
    var total = 0;
    chunks.forEach(function (c) { total += c.length; });
    var out = new Uint8Array(total);
    var offset = 0;
    chunks.forEach(function (c) { out.set(c, offset); offset += c.length; });
    return out;
  }

  function pad10(n) {
    var s = String(n);
    while (s.length < 10) s = '0' + s;
    return s;
  }

  /* -------------------------------------------------------------- assemble
     `images` is [{bytes: Uint8Array, width, height}] in page order. */
  function buildPdf(images, meta) {
    var chunks = [];
    var offsets = [];
    var length = 0;

    function write(part) {
      var bytes = typeof part === 'string' ? strToBytes(part) : part;
      chunks.push(bytes);
      length += bytes.length;
    }

    /* Object layout:
         1  catalog
         2  pages
       3..  one page object per page, then its image XObject
       last  info dictionary */

    var pageCount = images.length;
    var firstPageObj = 3;
    var objects = {};        // objNumber -> writer function

    var totalObjects = 2 + pageCount * 2 + 1;

    objects[1] = function () {
      return '<< /Type /Catalog /Pages 2 0 R >>';
    };

    var kids = [];
    for (var i = 0; i < pageCount; i++) kids.push((firstPageObj + i * 2) + ' 0 R');
    objects[2] = function () {
      return '<< /Type /Pages /Count ' + pageCount + ' /Kids [' + kids.join(' ') + '] >>';
    };

    images.forEach(function (image, index) {
      var pageObj = firstPageObj + index * 2;
      var imgObj = pageObj + 1;

      objects[pageObj] = function () {
        return '<< /Type /Page /Parent 2 0 R' +
          ' /MediaBox [0 0 ' + PAGE_W_PT + ' ' + PAGE_H_PT + ']' +
          ' /Resources << /XObject << /Im0 ' + imgObj + ' 0 R >> >>' +
          ' /Contents ' + (pageObj + 1) + ' 0 R >>';
      };

      /* The image is drawn to fill the whole media box: the page has no
         margin of its own because the sheet artwork already includes it. */
      var content = 'q ' + PAGE_W_PT + ' 0 0 ' + PAGE_H_PT + ' 0 0 cm /Im0 Do Q';

      objects[pageObj + 1] = function () {
        return '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream';
      };
    });

    /* Image XObjects are written as separate objects after the page objects,
       which is simpler to reason about than interleaving binary streams. */
    var imageObjectNumbers = [];
    images.forEach(function (image, index) {
      var objNumber = totalObjects + 1 + index;
      imageObjectNumbers.push(objNumber);
      objects[objNumber] = function () {
        var header = '<< /Type /XObject /Subtype /Image' +
          ' /Width ' + image.width + ' /Height ' + image.height +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8' +
          ' /Filter /DCTDecode /Length ' + image.bytes.length + ' >>\nstream\n';
        return { head: header, data: image.bytes, tail: '\nendstream' };
      };
    });

    /* Patch the page resources now that the image object numbers are known. */
    images.forEach(function (image, index) {
      var pageObj = firstPageObj + index * 2;
      var imgObj = imageObjectNumbers[index];
      var content = 'q ' + PAGE_W_PT + ' 0 0 ' + PAGE_H_PT + ' 0 0 cm /Im0 Do Q';
      objects[pageObj] = function () {
        return '<< /Type /Page /Parent 2 0 R' +
          ' /MediaBox [0 0 ' + PAGE_W_PT + ' ' + PAGE_H_PT + ']' +
          ' /Resources << /XObject << /Im0 ' + imgObj + ' 0 R >> >>' +
          ' /Contents ' + (pageObj + 1) + ' 0 R >>';
      };
      objects[pageObj + 1] = function () {
        return '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream';
      };
    });

    var infoObj = totalObjects + imageObjectNumbers.length + 1;
    var title = ((meta && meta.title) || 'Resume').replace(/[\\()]/g, ' ');
    objects[infoObj] = function () {
      return '<< /Title (' + title + ') /Producer (Resume Builder) >>';
    };

    /* ---- write the file ---- */
    write('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    var maxObj = infoObj;
    for (var n = 1; n <= maxObj; n++) {
      if (!objects[n]) continue;
      offsets[n] = length;
      write(n + ' 0 obj\n');
      var body = objects[n]();
      if (typeof body === 'string') {
        write(body);
      } else {
        write(body.head);
        write(body.data);
        write(body.tail);
      }
      write('\nendobj\n');
    }

    var xrefOffset = length;
    var xref = ['xref\n0 ' + (maxObj + 1) + '\n', '0000000000 65535 f \n'];
    for (var m = 1; m <= maxObj; m++) {
      xref.push(objects[m] ? pad10(offsets[m]) + ' 00000 n \n' : '0000000000 65535 f \n');
    }
    write(xref.join(''));

    write('trailer\n<< /Size ' + (maxObj + 1) + ' /Root 1 0 R /Info ' + infoObj + ' 0 R >>\n');
    write('startxref\n' + xrefOffset + '\n%%EOF\n');

    return new Blob([concat(chunks)], { type: 'application/pdf' });
  }

  /* ------------------------------------------------------------- pages */

  function canvasToJpeg(svgText, width, height, scale) {
    var pxW = Math.round(width * scale);
    var pxH = Math.round(height * scale);

    return new Promise(function (resolve, reject) {
      var blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var canvas = document.createElement('canvas');
        canvas.width = pxW;
        canvas.height = pxH;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pxW, pxH);
        ctx.drawImage(img, 0, 0, pxW, pxH);
        canvas.toBlob(function (jpeg) {
          if (!jpeg) { reject(new Error('The browser could not encode the PDF page.')); return; }
          jpeg.arrayBuffer().then(function (buffer) {
            resolve({ bytes: new Uint8Array(buffer), width: pxW, height: pxH });
          }).catch(reject);
        }, 'image/jpeg', 0.92);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not rasterise a PDF page.'));
      };
      img.src = url;
    });
  }

  /* Build the PDF in memory. Resolves {blob, pages}. */
  function render(resumeEl, options) {
    var opts = options || {};
    var scale = parseFloat(opts.scale) || DEFAULT_SCALE;
    var model = api.core.build(resumeEl);

    var jobs = model.pages.map(function (page, index) {
      return canvasToJpeg(api.core.svgForPage(model, index), model.pageWidth, model.pageHeight, scale);
    });

    return Promise.all(jobs).then(function (images) {
      var blob = buildPdf(images, { title: opts.title || 'Resume' });
      return { blob: blob, pages: images.length };
    });
  }

  function downloadPdf(resumeEl, options) {
    var opts = options || {};
    return render(resumeEl, opts).then(function (out) {
      var name = api.file.filename(opts.fullName, 'pdf', opts.when);
      return {
        filename: api.file.download(out.blob, name),
        pages: out.pages,
        bytes: out.blob.size
      };
    });
  }

  api.pdf = {
    render: render,
    download: downloadPdf,
    buildPdf: buildPdf,
    PAGE_W_PT: PAGE_W_PT,
    PAGE_H_PT: PAGE_H_PT
  };
})(window);
