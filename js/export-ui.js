/* ==========================================================================
   export-ui.js — the Export control
   --------------------------------------------------------------------------
   Wires the format buttons to the four export modules and owns the user-facing
   behaviour: progress feedback, success message with the real filename, and an
   error path that reports what went wrong instead of failing silently.

   Deliberately thin. It reads `state` and `#resume` and does not know how any
   format is built.

   Exposes: window.ResumeExport.ui
   ========================================================================== */
(function (global) {
  'use strict';

  var api = global.ResumeExport = global.ResumeExport || {};

  var LABELS = {
    pdf: 'PDF',
    docx: 'Word (.docx)',
    svg: 'SVG',
    png: 'PNG'
  };

  /* Which module handles which button. `async` formats return a Promise. */
  var RUNNERS = {
    pdf: function (ctx) { return api.pdf.download(ctx.resume, ctx.options); },
    svg: function (ctx) { return api.svg.download(ctx.resume, ctx.options); },
    docx: function (ctx) { return api.docx.download(ctx.state, ctx.options); },
    png: function (ctx) { return api.png.download(ctx.resume, ctx.options); }
  };

  function messageFor(format, result) {
    if (format === 'png') {
      if (result.filenames.length > 1) {
        return result.filenames.length + ' PNG pages (' + result.dpi + ' dpi) downloaded';
      }
      return 'PNG downloaded (' + result.dpi + ' dpi)';
    }
    if (format === 'pdf' && result.pages > 1) {
      return 'PDF downloaded — ' + result.pages + ' pages';
    }
    return (LABELS[format] || format) + ' downloaded';
  }

  function failureFor(format, err) {
    var reason = (err && err.message) ? err.message : 'unknown error';
    return (LABELS[format] || format) + ' export failed: ' + reason;
  }

  /* options: { getState, getResume, onBusy, onDone, onError, scale } */
  function init(options) {
    var opts = options || {};
    var buttons = Array.prototype.slice.call(
      document.querySelectorAll('[data-export-format]')
    );
    var busy = false;

    if (!buttons.length) return { run: function () {} };

    function setBusy(isBusy, format) {
      busy = isBusy;
      buttons.forEach(function (button) {
        button.disabled = isBusy;
        button.setAttribute('aria-busy', isBusy && button.getAttribute('data-export-format') === format ? 'true' : 'false');
      });
      if (opts.onBusy) opts.onBusy(isBusy, format);
    }

    function run(format) {
      if (busy) return Promise.resolve(null);
      if (!RUNNERS[format]) {
        if (opts.onError) opts.onError('Unknown export format: ' + format);
        return Promise.resolve(null);
      }

      var state = opts.getState();
      var resume = opts.getResume();

      setBusy(true, format);
      if (opts.onStart) opts.onStart(format);

      /* One turn of the event loop so the busy state paints before the main
         thread goes away to rasterise. */
      return new Promise(function (resolve) { setTimeout(resolve, 0); })
        .then(function () {
          var ctx = {
            state: state,
            resume: resume,
            options: {
              fullName: (state.personal || {}).fullName,
              title: (state.personal || {}).fullName || 'Resume',
              accent: state.accent,
              scale: opts.scale
            }
          };
          var result = RUNNERS[format](ctx);
          return Promise.resolve(result);
        })
        .then(function (result) {
          setBusy(false, format);
          if (opts.onDone) opts.onDone(format, result, messageFor(format, result));
          return result;
        })
        .catch(function (err) {
          setBusy(false, format);
          if (opts.onError) opts.onError(failureFor(format, err), err);
          return null;
        });
    }

    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        run(button.getAttribute('data-export-format'));
      });
    });

    return { run: run };
  }

  api.ui = { init: init, LABELS: LABELS };
})(window);
