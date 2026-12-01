/* ==========================================================================
   tests/helpers.js — shared fixtures for the export tests
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

/** Open the app on a clean slate and load the sample resume. */
async function openWithSample(page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#btn-sample');
  await page.waitForTimeout(400);
}

/** Open the app with an empty resume (the blank starting state). */
async function openBlank(page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
}

/** Click an export button and return {name, buffer, bytes}. */
async function exportAs(page, format) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 45000 }),
    page.click(`[data-export-format="${format}"]`)
  ]);

  const name = download.suggestedFilename();
  const target = path.join(testInfoOutputDir(), name);
  await download.saveAs(target);
  return { name, path: target, buffer: fs.readFileSync(target), size: fs.statSync(target).size };
}

function testInfoOutputDir() {
  const dir = path.join(__dirname, '..', 'test-results', 'outputs');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Replace the current state with a deliberately long resume (multi-page). */
async function loadLongResume(page, roles) {
  const count = roles || 6;
  /* Load the sample first so `state` is populated, then read it back out of
     the public JSON export path rather than reaching into app internals. */
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#btn-sample');
  await page.waitForTimeout(400);

  await page.evaluate((n) => {
    const base = JSON.parse(localStorage.getItem('resume-builder:data:v1'));
    const data = JSON.parse(JSON.stringify(base));
    const roles = [];
    for (let i = 1; i <= n; i++) {
      roles.push({
        role: 'Senior Frontend Engineer ' + i,
        company: 'Company ' + i + ' Ltd',
        location: 'Rajkot, India',
        start: 'Jan 20' + (10 + i),
        end: 'Dec 20' + (11 + i),
        summary: Array.from({ length: 5 }, (_, k) =>
          'Delivered measurable improvement number ' + (k + 1) + ' on project ' + i +
          ', which reduced load time and improved the experience for a large user base.').join('\n')
      });
    }
    data.experience = roles;
    localStorage.setItem('resume-builder:data:v1', JSON.stringify(data));
  }, count);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
}

/* ---- format validators (no dependencies) ---- */

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function isPng(buffer) {
  if (!buffer.subarray(0, 8).equals(PNG_MAGIC)) return false;
  /* IHDR must be the first chunk. */
  return buffer.toString('ascii', 12, 16) === 'IHDR';
}

function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function isPdf(buffer) {
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-' &&
    buffer.toString('ascii').includes('%%EOF') &&
    buffer.toString('ascii').includes('/Type /Catalog');
}

/** Count pages by reading the PDF /Pages /Count entry. */
function pdfPageCount(buffer) {
  const text = buffer.toString('latin1');
  const match = /\/Type \/Pages \/Count (\d+)/.exec(text);
  return match ? parseInt(match[1], 10) : 0;
}

/** A DOCX is a ZIP: check the local file header and the OOXML content types. */
function isZip(buffer) {
  return buffer.readUInt32LE(0) === 0x04034b50;
}

/**
 * Minimal ZIP reader (stored + deflated entries) so tests can inspect the
 * .docx package without any dependency.
 */
function readZip(buffer) {
  const entries = {};
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    const compSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    const raw = buffer.subarray(dataStart, dataStart + compSize);
    entries[name] = method === 0 ? raw : zlib.inflateRawSync(raw);
    offset = dataStart + compSize;
  }
  return entries;
}

function isSvg(text) {
  return /^\s*<svg[\s>]/.test(text) && /<\/svg>\s*$/.test(text.trim());
}

module.exports = {
  openWithSample,
  openBlank,
  exportAs,
  loadLongResume,
  testInfoOutputDir,
  isPng,
  pngSize,
  isPdf,
  pdfPageCount,
  isZip,
  readZip,
  isSvg
};
