/* ==========================================================================
   export-file.js — one place that turns bytes into a download
   --------------------------------------------------------------------------
   Every export format ends the same way: hand a Blob to the browser under a
   sensible filename. Keeping that in one function means the filename rules,
   the object-URL cleanup and the error path are written (and tested) once.

   Exposes: window.ResumeExport.file
   ========================================================================== */
(function (global) {
  'use strict';

  /* "Sagar Chandpa" -> "sagar-chandpa". Falls back to "resume" so a blank form
     still produces a sensibly named file rather than "undefined". */
  function slug(value) {
    var text = String(value == null ? '' : value).trim().toLowerCase();
    text = text.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return text || 'resume';
  }

  /* resume-sagar-chandpa-20261201-164112.pdf
     The timestamp keeps successive exports from overwriting each other, which
     browsers otherwise do silently when the filename repeats. */
  function filename(fullName, extension, when) {
    var stamp = stampOf(when || new Date());
    return 'resume-' + slug(fullName) + '-' + stamp + '.' + extension;
  }

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function stampOf(date) {
    return '' + date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) +
      '-' + pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
  }

  /* Trigger a download. Returns the resolved filename so callers can report it.
     Throws if the browser refuses to click the link. */
  function download(blob, name) {
    if (!(blob instanceof Blob)) throw new Error('Export produced no data.');
    if (!blob.size) throw new Error('Export produced an empty file.');

    var url = URL.createObjectURL(blob);
    try {
      var link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      /* Revoking immediately can cancel the download in older Safari; one turn
         of the event loop is enough for the click to be consumed. */
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }
    return name;
  }

  global.ResumeExport = global.ResumeExport || {};
  global.ResumeExport.file = {
    download: download,
    filename: filename,
    slug: slug,
    stamp: stampOf
  };
})(window);
