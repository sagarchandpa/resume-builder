#!/usr/bin/env node
/* ==========================================================================
   tools/build-preview.js
   Creates dist/resume-builder.html — one self-contained file with the CSS
   and JS inlined. Handy for (a) previewing in an editor that blocks local
   file links and (b) emailing a demo to someone.

   Run:  node tools/build-preview.js
   ========================================================================== */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let html = read('index.html');

html = html.replace(
  /<link rel="stylesheet" href="css\/style\.css"\s*\/?>/,
  '<style>\n' + read('css/style.css') + '\n</style>'
);

// Replace the two script tags with inline copies, in the same order.
html = html.replace(
  /<script src="js\/sample-data\.js"><\/script>\s*<script src="js\/app\.js"><\/script>/,
  '<script>\n' + read('js/sample-data.js') + '\n</script>\n' +
  '<script>\n' + read('js/app.js') + '\n</script>'
);

if (html.includes('href="css/') || html.includes('src="js/')) {
  console.error('Build failed: an external link is still present.');
  process.exit(1);
}

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/resume-builder.html'), html);
console.log('Built dist/resume-builder.html (' + Math.round(html.length / 1024) + ' KB)');
