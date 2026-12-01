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

// Inline every local script, in the order the page loads them. The list is
// explicit so a renamed or missing file fails the build instead of quietly
// producing a preview with dead export buttons.
const SCRIPTS = [
  'js/sample-data.js',
  'js/export-file.js',
  'js/export-core.js',
  'js/export-svg.js',
  'js/export-png.js',
  'js/export-pdf.js',
  'js/export-docx.js',
  'js/export-ui.js',
  'js/app.js'
];

const INDENT = '  ';
const scriptTags = SCRIPTS
  .map((file) => INDENT + '<script src="' + file + '"></script>')
  .join('\n');
const inlineScripts = SCRIPTS
  .map((file) => INDENT + '<script>\n' + read(file) + '\n' + INDENT + '</script>')
  .join('\n');

if (!html.includes(scriptTags)) {
  console.error('Build failed: the expected <script> block was not found in index.html.');
  process.exit(1);
}

html = html.split(scriptTags).join(inlineScripts);

if (html.includes('href="css/') || html.includes('src="js/')) {
  console.error('Build failed: an external link is still present.');
  process.exit(1);
}

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/resume-builder.html'), html);
console.log('Built dist/resume-builder.html (' + Math.round(html.length / 1024) + ' KB)');
