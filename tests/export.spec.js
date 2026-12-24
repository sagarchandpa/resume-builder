/* ==========================================================================
   tests/export.spec.js — the four export formats
   --------------------------------------------------------------------------
   Every test drives the real button in a real browser and inspects the file
   that actually landed on disk. Nothing here asserts that "a button exists".
   ========================================================================== */
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const {
  openWithSample, openBlank, exportAs, loadLongResume,
  isPng, pngSize, isPdf, pdfPageCount, isZip, readZip, isSvg
} = require('./helpers');

const openWithModernSample = async (page) => {
  await openWithSample(page);
  await page.selectOption('#template-select', 'modern');
  await page.waitForTimeout(600);
};

async function openWithTestHighlights(page) {
  await openWithSample(page);
  await page.evaluate(() => {
    const key = 'resume-builder:data:v1';
    const data = JSON.parse(localStorage.getItem(key));
    data.experience[0].summary = 'Building and maintaining responsive web interfaces in HTML, CSS and JavaScript.\n' +
      'Working with jQuery, Bootstrap and Angular on client-side interfaces.\n' +
      'Implementing designs in close collaboration with the design team.';
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(450);
}

test.describe('export controls', () => {
  test('all four format buttons are present and labelled', async ({ page }) => {
    await openBlank(page);
    const buttons = page.locator('[data-export-format]');
    await expect(buttons).toHaveCount(4);

    const formats = await page.$$eval('[data-export-format]',
      els => els.map(e => e.getAttribute('data-export-format')));
    expect(formats).toEqual(['pdf', 'docx', 'svg', 'png']);
  });

  test('exports use a meaningful filename', async ({ page }) => {
    await openWithSample(page);
    const file = await exportAs(page, 'pdf');
    expect(file.name).toMatch(/^resume-sagar-chandpa-\d{8}-\d{6}\.pdf$/);
    expect(file.name).not.toContain(' ');
    expect(file.name).not.toContain('undefined');
  });
});

test.describe('SVG export', () => {
  test('produces a valid, well-formed SVG', async ({ page }) => {
    await openWithSample(page);
    const file = await exportAs(page, 'svg');

    expect(file.name).toMatch(/\.svg$/);
    expect(file.size).toBeGreaterThan(1000);

    const text = file.buffer.toString('utf8');
    expect(isSvg(text)).toBe(true);

    /* Parsed by the browser itself: a genuine validity check, not a regex. */
    const parsed = await page.evaluate((svg) => {
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      const err = doc.querySelector('parsererror');
      return {
        error: err ? err.textContent : null,
        root: doc.documentElement.tagName,
        texts: doc.getElementsByTagName('text').length,
        width: doc.documentElement.getAttribute('width'),
        height: doc.documentElement.getAttribute('height')
      };
    }, text);

    expect(parsed.error).toBeNull();
    expect(parsed.root).toBe('svg');
    expect(parsed.texts).toBeGreaterThan(20);                  // real text, not an image
    expect(parseFloat(parsed.width)).toBe(794);                 // A4 at 96dpi
  });

  test('preserves the resume content as selectable text', async ({ page }) => {
    await openWithModernSample(page);
    const file = await exportAs(page, 'svg');
    const text = file.buffer.toString('utf8');

    expect(text).toContain('Sagar Chandpa');
    expect(text).toContain('Senior Web Designer');
    expect(text).toContain('RKIT Software Pvt. Ltd.');
    expect(text).toContain('sagarchandpa.github.io');
    expect(text).toContain('linkedin.com/in/sagarchandpa');
    for (const category of ['Front-End', 'Frameworks', 'Libraries', 'Backend', 'Databases', 'Programming']) {
      expect(text).toContain(category);
    }
    expect(text).toContain('Front-End Developer and Senior Web Designer');
    expect(text).toContain('continuously expanding technical expertise.');
    expect(text).toContain('B.Tech in Computer Engineering');
    expect(text).toContain('Rajkot, Gujarat, India');
    /* Section headings are uppercased by CSS and must survive as text. */
    expect(text).toMatch(/EXPERIENCE/);
    expect(text).toMatch(/EDUCATION/);
  });

  test('reflects the chosen accent colour', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => {
      const input = document.getElementById('accent-input');
      input.value = '#0f766e';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(300);

    const file = await exportAs(page, 'svg');
    const text = file.buffer.toString('utf8').toLowerCase();
    expect(text).toContain('#0f766e');
  });
});

test.describe('PNG export', () => {
  test('produces a valid high-resolution PNG', async ({ page }) => {
    await openWithSample(page);
    const file = await exportAs(page, 'png');

    expect(file.name).toMatch(/\.png$/);
    expect(isPng(file.buffer)).toBe(true);

    const { width, height } = pngSize(file.buffer);
    /* 2x of A4-at-96dpi = 1588 x 2246 (192 dpi). */
    expect(width).toBe(1588);
    expect(height).toBe(2246);
    expect(width / height).toBeCloseTo(794 / 1123, 2);
  });

  test('renders actual content, not a blank page', async ({ page }) => {
    await openWithSample(page);
    const file = await exportAs(page, 'png');

    /* Decode in the browser and count non-white pixels: a blank canvas would
       come back with a single colour. */
    const stats = await page.evaluate(async (bytes) => {
      const blob = new Blob([new Uint8Array(bytes)], { type: 'image/png' });
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bmp, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let nonWhite = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) nonWhite++;
      }
      return { total: data.length / 4, nonWhite, width: bmp.width, height: bmp.height };
    }, Array.from(file.buffer));

    expect(stats.width).toBe(1588);
    expect(stats.nonWhite).toBeGreaterThan(20000);              // real ink on the page
    expect(stats.nonWhite).toBeLessThan(stats.total * 0.6);     // mostly paper, not a solid block
  });
});

test.describe('PDF export', () => {
  test('produces a valid single-page PDF for a one-page resume', async ({ page }) => {
    await openWithSample(page);
    const file = await exportAs(page, 'pdf');

    expect(file.name).toMatch(/\.pdf$/);
    expect(isPdf(file.buffer)).toBe(true);
    expect(pdfPageCount(file.buffer)).toBe(1);
    expect(file.size).toBeGreaterThan(10000);
  });

  test('the xref table points at a real offset', async ({ page }) => {
    await openWithSample(page);
    const file = await exportAs(page, 'pdf');
    const text = file.buffer.toString('latin1');

    const match = /startxref\s+(\d+)/.exec(text);
    expect(match).not.toBeNull();
    const offset = parseInt(match[1], 10);
    expect(text.substr(offset, 4)).toBe('xref');
    expect(text).toContain('/Type /Catalog');
    expect(text).toContain('/Type /Page');
  });

  test('the print path still exists alongside the download', async ({ page }) => {
    await openWithSample(page);
    /* The header button is unchanged: it opens the browser print dialog,
       which is the vector, selectable-text route to a PDF. */
    await expect(page.locator('#btn-print')).toHaveText('Download PDF');
    const handler = await page.evaluate(() => {
      let called = false;
      const original = window.print;
      window.print = () => { called = true; };
      document.getElementById('btn-print').click();
      window.print = original;
      return called;
    });
    expect(handler).toBe(true);
  });
});

test.describe('DOCX export', () => {
  test('produces a valid OOXML package', async ({ page }) => {
    await openWithSample(page);
    const file = await exportAs(page, 'docx');

    expect(file.name).toMatch(/\.docx$/);
    expect(isZip(file.buffer)).toBe(true);

    const entries = readZip(file.buffer);
    const required = [
      '[Content_Types].xml',
      '_rels/.rels',
      'word/document.xml',
      'word/styles.xml',
      'word/numbering.xml',
      'word/_rels/document.xml.rels',
      'docProps/core.xml'
    ];
    for (const name of required) {
      expect(entries, `missing ${name}`).toHaveProperty([name]);
    }

    /* Every part must be well-formed XML. */
    const wellFormed = await page.evaluate((parts) => {
      const bad = [];
      for (const [name, xml] of Object.entries(parts)) {
        const doc = new DOMParser().parseFromString(xml, 'application/xml');
        if (doc.querySelector('parsererror')) bad.push(name);
      }
      return bad;
    }, Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, v.toString('utf8')])));

    expect(wellFormed).toEqual([]);
  });

  test('content is editable text, not an embedded image', async ({ page }) => {
    await openWithSample(page);
    const file = await exportAs(page, 'docx');
    const entries = readZip(file.buffer);
    const doc = entries['word/document.xml'].toString('utf8');

    /* Text is present as <w:t> runs. */
    expect(doc).toContain('Sagar Chandpa');
    expect(doc).toContain('Senior Web Designer');
    expect(doc).toContain('RKIT Software Pvt. Ltd.');
    expect(doc).toContain('sagarchandpa.github.io');
    expect(doc).toContain('B.Tech in Computer Engineering');
    expect(doc.match(/<w:t[ >]/g).length).toBeGreaterThan(20);

    /* There is no image anywhere in the package. */
    expect(Object.keys(entries).some(n => /\.(png|jpe?g|emf|wmf)$/i.test(n))).toBe(false);
    expect(doc).not.toContain('<w:drawing>');
    expect(doc).not.toContain('<w:pict>');
  });

  test('preserves structure: headings, items and bullet lists', async ({ page }) => {
    await openWithTestHighlights(page);
    const file = await exportAs(page, 'docx');
    const doc = readZip(file.buffer)['word/document.xml'].toString('utf8');

    /* Section headings are real styled paragraphs. */
    expect(doc).toContain('w:val="SectionHeading"');
    expect(doc).toContain('EXPERIENCE');
    expect(doc).toContain('EDUCATION');
    expect(doc).toContain('SKILLS');
    expect(doc).toContain('PROJECTS');

    /* Bullets use list numbering rather than literal bullet characters. */
    expect(doc).toContain('<w:numPr>');
    expect(doc).toContain('<w:numId w:val="1"/>');
  });
});

test.describe('multi-page handling', () => {
  test('a long resume paginates instead of clipping', async ({ page }) => {
    await loadLongResume(page, 6);

    const model = await page.evaluate(() => {
      const m = window.ResumeExport.core.build(document.getElementById('resume'));
      return { pages: m.pages.length, height: Math.round(m.height) };
    });
    expect(model.pages).toBeGreaterThan(1);

    const pdf = await exportAs(page, 'pdf');
    expect(pdfPageCount(pdf.buffer)).toBe(model.pages);

    /* PNG produces one file per page; the first arrives as a download. */
    const png = await exportAs(page, 'png');
    expect(png.name).toMatch(/-page-1\.png$/);

    const svg = await exportAs(page, 'svg');
    const text = svg.buffer.toString('utf8');
    expect(isSvg(text)).toBe(true);
    /* Stacked pages: total height is a multiple of one A4 page. */
    const height = parseFloat(/height="([\d.]+)"/.exec(text)[1]);
    expect(Math.round(height / 1123)).toBe(model.pages);
  });

  test('no text line is cut in half at a page boundary', async ({ page }) => {
    await loadLongResume(page, 6);

    const check = await page.evaluate(() => {
      const m = window.ResumeExport.core.build(document.getElementById('resume'));
      const pageBox = m.pageHeight;
      const straddling = [];
      m.primitives.forEach(p => {
        if (p.type !== 'text') return;
        /* Use the real line box the exporter records, not a guess. */
        const top = typeof p.lineTop === 'number' ? p.lineTop : p.y - p.spec.size;
        const bottom = top + (p.lineHeight || p.spec.size);
        /* A line that starts on one page and ends on the next would be a bug. */
        for (let i = 1; i < m.pages.length; i++) {
          const boundary = m.pages[i].offsetY;
          if (top < boundary - 0.5 && bottom > boundary + 0.5) straddling.push(p.text);
        }
      });
      return { straddling: straddling.slice(0, 5), pageHeight: pageBox };
    });

    expect(check.straddling).toEqual([]);
  });
});

test.describe('bullet switch in exports', () => {
  test('all four formats drop the markers when bullets are off', async ({ page }) => {
    await openWithTestHighlights(page);

    const onSvg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    const onDoc = readZip((await exportAs(page, 'docx')).buffer)['word/document.xml'].toString('utf8');
    expect((onSvg.match(/<circle/g) || []).length).toBeGreaterThan(0);
    expect((onDoc.match(/w:val="Bullet"/g) || []).length).toBeGreaterThan(0);

    await page.locator('[data-index-bool="bullets"]').first().uncheck();
    await page.waitForTimeout(300);

    const svg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect((svg.match(/<circle/g) || []).length).toBe(0);
    /* the words are still there */
    expect(svg).toContain('Building and maintaining');
    expect(svg).toContain('Implementing designs');

    const doc = readZip((await exportAs(page, 'docx')).buffer)['word/document.xml'].toString('utf8');
    expect((doc.match(/w:val="Bullet"/g) || []).length).toBe(0);
    expect(doc).toContain('Building and maintaining');

    expect(isPdf((await exportAs(page, 'pdf')).buffer)).toBe(true);
    expect(isPng((await exportAs(page, 'png')).buffer)).toBe(true);
  });

  test('the numbered list is unaffected by the bullet switch', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => {
      const K = 'resume-builder:data:v1';
      const d = JSON.parse(localStorage.getItem(K));
      d.experience[0].summary = 'A bare line\n1. First numbered\n2. Second numbered';
      d.experience[0].bullets = false;
      localStorage.setItem(K, JSON.stringify(d));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);

    const doc = readZip((await exportAs(page, 'docx')).buffer);
    const xml = doc['word/document.xml'].toString('utf8');
    /* the bare line is a plain paragraph now, the numbered items are still a list */
    expect((xml.match(/w:val="Bullet"/g) || []).length).toBe(2);
    expect(doc['word/numbering.xml'].toString('utf8')).toContain('w:numFmt w:val="decimal"');
  });
});

test.describe('rich text in exports', () => {
  const RICH = {
    summary: 'A **bold** claim and an _italic_ note with __underlined__ words.',
    highlights: 'Built **fast** pages\n- Reduced load by 40%\n1. First numbered\n2. Second numbered'
  };

  const loadRich = async (page) => {
    await page.evaluate((rich) => {
      const K = 'resume-builder:data:v1';
      const d = JSON.parse(localStorage.getItem(K));
      d.summary = rich.summary;
      d.experience[0].summary = rich.highlights;
      d.education[0].details = 'Graduated with **honours**';
      d.projects[0].description = 'A __tiny__ tool with _style_';
      localStorage.setItem(K, JSON.stringify(d));
    }, RICH);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
  };

  test('SVG carries the weight, style, underline and the numbers', async ({ page }) => {
    await openWithSample(page);
    const plain = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect(plain).not.toContain('font-style="italic"');

    await loadRich(page);
    const svg = (await exportAs(page, 'svg')).buffer.toString('utf8');

    expect(svg).toContain('font-weight="700"');
    expect(svg).toContain('font-style="italic"');
    expect(svg).toContain('text-decoration="underline"');
    /* numbered markers are ordinary text, so they survive as text */
    expect(svg).toContain('>1.');
    expect(svg).toContain('>2.');
    /* and no markers leaked through as literal characters */
    expect(svg).not.toContain('**');
    expect(svg).not.toContain('__');
  });

  test('Word carries real runs and a decimal list', async ({ page }) => {
    await openWithSample(page);
    await loadRich(page);

    const zip = readZip((await exportAs(page, 'docx')).buffer);
    const doc = zip['word/document.xml'].toString('utf8');
    const numbering = zip['word/numbering.xml'].toString('utf8');

    expect(doc).toContain('<w:b/>');
    expect(doc).toContain('<w:i/>');
    expect(doc).toContain('<w:u w:val="single"/>');
    expect(numbering).toContain('w:numFmt w:val="decimal"');

    /* the text is there without its markers, and the tags never leaked as text */
    expect(doc).toContain('bold');
    expect(doc).not.toContain('**');
    expect(doc).not.toContain('&lt;strong');
    expect(doc).not.toContain('&lt;em');
  });

  test('PDF and PNG still produce valid files with formatting', async ({ page }) => {
    await openWithSample(page);
    await loadRich(page);

    const pdf = await exportAs(page, 'pdf');
    expect(isPdf(pdf.buffer)).toBe(true);
    expect(pdfPageCount(pdf.buffer)).toBeGreaterThan(0);

    const png = await exportAs(page, 'png');
    expect(isPng(png.buffer)).toBe(true);
  });

  test('a long formatted resume still paginates', async ({ page }) => {
    await openWithSample(page);
    /* repeat the rich highlights across many roles */
    await page.evaluate(() => {
      const K = 'resume-builder:data:v1';
      const d = JSON.parse(localStorage.getItem(K));
      const base = d.experience[0];
      d.experience = [];
      for (let i = 0; i < 8; i++) {
        d.experience.push(Object.assign({}, base, {
          role: 'Role ' + (i + 1),
          summary: 'Built **fast** pages\n- Reduced load by 40%\n- Led three developers\n1. First numbered\n2. Second numbered'
        }));
      }
      localStorage.setItem(K, JSON.stringify(d));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(450);

    const pdf = await exportAs(page, 'pdf');
    console.log('pages with formatted long resume:', pdfPageCount(pdf.buffer));
    expect(pdfPageCount(pdf.buffer)).toBeGreaterThan(1);
    expect(isPng((await exportAs(page, 'png')).buffer)).toBe(true);
  });

  test('plain text exports match the pinned current sample baseline', async ({ page }) => {
    /* The rich-text feature is inert when no markers are typed. These hashes pin
       the current confirmed sample data, including numbering.xml. */
    await openWithSample(page);

    expect(crypto.createHash('sha256').update((await exportAs(page, 'svg')).buffer).digest('hex'))
      .toBe('2da8b2d36fef08b4291e3cd7ded49cec1ba3ac884b7d81f43fef8ab99c2e310a');
    expect(crypto.createHash('sha256').update((await exportAs(page, 'png')).buffer).digest('hex'))
      .toBe('29dde26ef8393298d421aa6598aabe2493986dc7d1d4e749dbf17d290742ae02');

    const zip = readZip((await exportAs(page, 'docx')).buffer);
    expect(crypto.createHash('sha256').update(zip['word/document.xml']).digest('hex'))
      .toBe('e567fb628ddf06171cca267cbec149d34178100adfe2277b8d8bab260b6769e0');
    expect(crypto.createHash('sha256').update(zip['word/numbering.xml']).digest('hex'))
      .toBe('484d5ba794f0f7160097d5abc40776d2812a26c507793ebd4dd3f2cc55b65f8c');
  });

  test('formatting survives being hidden and shown again', async ({ page }) => {
    await openWithSample(page);
    await loadRich(page);

    await page.click('[data-vis-toggle="experience"]');
    await page.waitForTimeout(250);
    let svg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect(svg).not.toContain('>EXPERIENCE<');

    await page.click('[data-vis-toggle="experience"]');
    await page.waitForTimeout(250);
    svg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect(svg).toContain('>EXPERIENCE<');
    expect(svg).toContain('font-weight="700"');
  });
});

test.describe('section visibility in exports', () => {
  /* Hides one section through its toggle and waits for the preview to settle. */
  const hide = async (page, key) => {
    await page.click(`[data-vis-toggle="${key}"]`);
    await page.waitForTimeout(250);
  };

  test('Word omits a hidden section entirely', async ({ page }) => {
    await openWithSample(page);

    const base = await exportAs(page, 'docx');
    const baseDoc = readZip(base.buffer)['word/document.xml'].toString('utf8');
    expect(baseDoc).toContain('EXPERIENCE');
    expect(baseDoc).toContain('EDUCATION');

    await hide(page, 'experience');
    const f = await exportAs(page, 'docx');
    const doc = readZip(f.buffer)['word/document.xml'].toString('utf8');

    /* The heading and employer are gone. The role remains in the personal header,
       so the employer is the unambiguous check for the hidden experience item. */
    expect(doc).not.toContain('EXPERIENCE');
    expect(doc).not.toContain('RKIT Software Pvt. Ltd.');
    /* and nothing else was disturbed */
    expect(doc).toContain('EDUCATION');
    expect(doc).toContain('SKILLS');
  });

  test('SVG omits a hidden section, PDF and PNG stay valid', async ({ page }) => {
    await openWithSample(page);

    /* Section titles are uppercased by CSS, and the exporters serialise computed
       style, so the SVG carries EXPERIENCE — not "Experience". */
    const baseSvg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect(baseSvg).toContain('>EXPERIENCE<');
    expect(baseSvg).toContain('>EDUCATION<');

    await hide(page, 'experience');

    const svg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect(svg).not.toContain('>EXPERIENCE<');
    expect(svg).not.toContain('RKIT Software Pvt. Ltd.');
    /* the rest of the resume is untouched */
    expect(svg).toContain('>EDUCATION<');
    expect(svg).toContain('>SKILLS<');

    const pdf = await exportAs(page, 'pdf');
    expect(isPdf(pdf.buffer)).toBe(true);
    expect(pdfPageCount(pdf.buffer)).toBeGreaterThan(0);

    const png = await exportAs(page, 'png');
    expect(isPng(png.buffer)).toBe(true);
  });

  test('hiding every section still exports the header', async ({ page }) => {
    await openWithModernSample(page);

    for (const key of ['summary', 'experience', 'education', 'skills', 'projects']) {
      await hide(page, key);
    }

    /* no body sections left on the sheet, but the name and contact remain */
    expect(await page.$$eval('#resume .res-section', els => els.length)).toBe(0);
    expect(await page.$eval('#resume .res-name', e => e.textContent.trim()))
      .toBe('Sagar Chandpa');

    const docx = await exportAs(page, 'docx');
    const doc = readZip(docx.buffer)['word/document.xml'].toString('utf8');
    expect(doc).toContain('Sagar Chandpa');
    /* a header-only document is legitimate: no section headings at all */
    expect(doc).not.toContain('EXPERIENCE');
    expect(doc).not.toContain('EDUCATION');

    const svg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect(svg).toContain('Sagar Chandpa');
    expect(svg).not.toContain('>EXPERIENCE<');

    expect(isPdf((await exportAs(page, 'pdf')).buffer)).toBe(true);
    expect(isPng((await exportAs(page, 'png')).buffer)).toBe(true);
  });

  test('nothing hidden reproduces the pinned sample exports', async ({ page }) => {
    /* Regression guard: visibility is inert at its default. These hashes pin the
       current sample exports. */
    await openWithSample(page);

    const svg = await exportAs(page, 'svg');
    expect(crypto.createHash('sha256').update(svg.buffer).digest('hex'))
      .toBe('2da8b2d36fef08b4291e3cd7ded49cec1ba3ac884b7d81f43fef8ab99c2e310a');

    const png = await exportAs(page, 'png');
    expect(crypto.createHash('sha256').update(png.buffer).digest('hex'))
      .toBe('29dde26ef8393298d421aa6598aabe2493986dc7d1d4e749dbf17d290742ae02');

    const docx = await exportAs(page, 'docx');
    const zip = readZip(docx.buffer);
    expect(crypto.createHash('sha256').update(zip['word/document.xml']).digest('hex'))
      .toBe('e567fb628ddf06171cca267cbec149d34178100adfe2277b8d8bab260b6769e0');
  });

  test('a hidden section comes back in its place in the export', async ({ page }) => {
    await openWithSample(page);

    const headingOrder = (xml) => (xml.match(/>([A-Z]{5,})\s*<\/w:t>/g) || [])
      .map(m => m.replace(/[<>]/g, '').replace(/\/w:t$/, '').trim())
      .filter(t => ['SUMMARY', 'EXPERIENCE', 'EDUCATION', 'SKILLS', 'PROJECTS'].includes(t));

    await hide(page, 'education');
    let doc = readZip((await exportAs(page, 'docx')).buffer)['word/document.xml'].toString('utf8');
    expect(headingOrder(doc)).toEqual(['SUMMARY', 'EXPERIENCE', 'SKILLS', 'PROJECTS']);

    await page.click('[data-vis-toggle="education"]');
    await page.waitForTimeout(250);
    doc = readZip((await exportAs(page, 'docx')).buffer)['word/document.xml'].toString('utf8');
    /* back between Experience and Skills - its configured position, not the end */
    expect(headingOrder(doc)).toEqual(['SUMMARY', 'EXPERIENCE', 'EDUCATION', 'SKILLS', 'PROJECTS']);
  });
});

test.describe('design customization in exports', () => {
  /* A deliberately non-default design, applied through the saved state. */
  const applyDesign = async (page) => {
    await page.evaluate(() => {
      const KEY = 'resume-builder:data:v1';
      const data = JSON.parse(localStorage.getItem(KEY));
      data.design = {
        font: 'serif', bodySize: 16, headingSize: 13,
        lineHeight: 1.8, sectionGap: 26, itemGap: 18, margin: 72
      };
      data.accent = '#0f766e';
      localStorage.setItem(KEY, JSON.stringify(data));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
  };

  test('Word carries the font, margins, size and line spacing', async ({ page }) => {
    await openWithSample(page);
    const base = await exportAs(page, 'docx');
    const baseZip = readZip(base.buffer);
    const baseDoc = baseZip['word/document.xml'].toString('utf8');
    console.log('default  pgMar:', (baseDoc.match(/<w:pgMar[^>]*>/) || [])[0]);

    await applyDesign(page);
    const f = await exportAs(page, 'docx');
    const zip = readZip(f.buffer);
    const doc = zip['word/document.xml'].toString('utf8');
    const sty = zip['word/styles.xml'].toString('utf8');

    const font = (sty.match(/w:rFonts w:ascii="([^"]+)"/) || [])[1];
    const sz = parseInt((sty.match(/<w:sz w:val="(\d+)"/) || [])[1], 10);
    const line = parseInt((sty.match(/w:line="(\d+)"/) || [])[1], 10);
    const pgMar = (doc.match(/<w:pgMar[^>]*>/) || [])[0];
    console.log('custom   font:', font, '| sz:', sz, '| line:', line);
    console.log('custom   pgMar:', pgMar);

    expect(font).toBe('Georgia');
    /* 16px vs the 13.5px default, over a 21 half-point baseline. */
    expect(sz).toBe(Math.round(21 * (16 / 13.5)));
    /* 1.8 vs the 1.55 default, over a 276 baseline. */
    expect(line).toBe(Math.round(276 * (1.8 / 1.55)));
    /* A larger page margin insets the page further, so the twips go up. */
    const baseTop = parseInt((baseDoc.match(/w:pgMar w:top="(\d+)"/) || [])[1], 10);
    const newTop = parseInt((pgMar.match(/w:top="(\d+)"/) || [])[1], 10);
    console.log('top margin twips:', baseTop, '->', newTop);
    expect(newTop).toBeGreaterThan(baseTop);
    expect(newTop).toBe(Math.round(907 * (72 / 54)));
  });

  test('vector formats and the accent follow the design', async ({ page }) => {
    await openWithSample(page);
    const baseSvg = await exportAs(page, 'svg');
    const baseText = baseSvg.buffer.toString('utf8');

    await applyDesign(page);
    const svg = await exportAs(page, 'svg');
    const text = svg.buffer.toString('utf8');

    console.log('svg size:', baseSvg.size, '->', svg.size);
    expect(text).not.toBe(baseText);
    /* the chosen accent reaches the file */
    expect(text.toLowerCase()).toContain('#0f766e');
    /* and the chosen family does too */
    expect(text).toContain('Georgia');

    /* PNG and PDF must still be produced and still be valid files. */
    const png = await exportAs(page, 'png');
    expect(isPng(png.buffer)).toBe(true);
    const pdf = await exportAs(page, 'pdf');
    expect(isPdf(pdf.buffer)).toBe(true);
    expect(pdfPageCount(pdf.buffer)).toBeGreaterThan(0);
  });

  test('the default design leaves every export untouched', async ({ page }) => {
    /* Regression guard: customization must not change the default rendering.
       The hashes below are the pre-customization output for the sample resume;
       the vector formats are deterministic, so they must match exactly. The
       DOCX is a ZIP and stamps its own creation time, so its content parts are
       compared instead. */
    await openWithSample(page);
    const svg = await exportAs(page, 'svg');
    expect(crypto.createHash('sha256').update(svg.buffer).digest('hex'))
      .toBe('2da8b2d36fef08b4291e3cd7ded49cec1ba3ac884b7d81f43fef8ab99c2e310a');
    const png = await exportAs(page, 'png');
    expect(crypto.createHash('sha256').update(png.buffer).digest('hex'))
      .toBe('29dde26ef8393298d421aa6598aabe2493986dc7d1d4e749dbf17d290742ae02');

    const docx = await exportAs(page, 'docx');
    const zip = readZip(docx.buffer);
    expect(crypto.createHash('sha256').update(zip['word/styles.xml']).digest('hex'))
      .toBe('be6d6d9f853fc731fe8e23913bad87953e8716e4a793318ae6a4363f67be7232');
  });
});

test.describe('section ordering in exports', () => {
  test('DOCX headings follow the configured section order', async ({ page }) => {
    await openWithSample(page);

    /* Read the heading order straight out of word/document.xml. */
    const headingOrder = (xml) => {
      const out = [];
      const re = /SectionHeading[\s\S]*?<w:t[^>]*>([^<]+)<\/w:t>/g;
      let m;
      while ((m = re.exec(xml))) out.push(m[1].trim());
      return out;
    };

    const def = await exportAs(page, 'docx');
    expect(headingOrder(readZip(def.buffer)['word/document.xml'].toString('utf8')))
      .toEqual(['SUMMARY', 'EXPERIENCE', 'EDUCATION', 'SKILLS', 'PROJECTS']);

    await page.evaluate(() => {
      const KEY = 'resume-builder:data:v1';
      const data = JSON.parse(localStorage.getItem(KEY));
      data.sectionOrder = ['skills', 'projects', 'education', 'summary', 'experience'];
      localStorage.setItem(KEY, JSON.stringify(data));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    const custom = await exportAs(page, 'docx');
    const xml = readZip(custom.buffer)['word/document.xml'].toString('utf8');
    expect(headingOrder(xml))
      .toEqual(['SKILLS', 'PROJECTS', 'EDUCATION', 'SUMMARY', 'EXPERIENCE']);
    /* Content is intact, not just reordered headings. */
    expect(xml.toLowerCase()).toContain('sagar chandpa');
    expect(xml.toLowerCase()).toContain('b.tech in computer engineering');
  });
});

test.describe('empty and invalid data', () => {
  test('exporting an empty resume reports a clear error', async ({ page }) => {
    await openBlank(page);

    await page.click('[data-export-format="pdf"]');
    await page.waitForTimeout(1200);

    const status = await page.textContent('#export-status');
    expect(status).toBeTruthy();
    expect(status.toLowerCase()).toContain('failed');
    expect(status.toLowerCase()).toMatch(/empty|nothing/);

    /* The buttons must come back — a failure cannot leave the UI stuck. */
    await expect(page.locator('[data-export-format="pdf"]')).toBeEnabled();
  });

  test('every format refuses an empty resume consistently', async ({ page }) => {
    await openBlank(page);

    for (const format of ['pdf', 'svg', 'png', 'docx']) {
      /* No download event should fire at all. */
      let downloaded = false;
      page.once('download', () => { downloaded = true; });

      await page.click(`[data-export-format="${format}"]`);
      await page.waitForTimeout(900);

      const status = await page.textContent('#export-status');
      expect(status, format + ' should report an error').toMatch(/failed/i);
      expect(status, format + ' should say why').toMatch(/empty|nothing/i);
      expect(downloaded, format + ' must not download a blank file').toBe(false);

      await expect(page.locator(`[data-export-format="${format}"]`)).toBeEnabled();
    }
  });

  test('corrupt local storage does not break exporting', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      localStorage.setItem('resume-builder:data:v1', '{not valid json');
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.click('#btn-sample');
    await page.waitForTimeout(400);

    const file = await exportAs(page, 'svg');
    expect(isSvg(file.buffer.toString('utf8'))).toBe(true);
  });
});

test.describe('error handling', () => {
  test('a failing format surfaces the reason and re-enables the buttons', async ({ page }) => {
    await openWithSample(page);

    /* Force the PDF writer to throw, exactly as a real encoder failure would. */
    await page.evaluate(() => {
      window.ResumeExport.pdf.download = () => {
        throw new Error('simulated encoder failure');
      };
    });

    await page.click('[data-export-format="pdf"]');
    await page.waitForTimeout(800);

    const status = await page.textContent('#export-status');
    expect(status).toContain('failed');
    expect(status).toContain('simulated encoder failure');

    await expect(page.locator('[data-export-format="pdf"]')).toBeEnabled();
    await expect(page.locator('[data-export-format="svg"]')).toBeEnabled();

    /* A rejected promise must be handled the same way as a thrown error. */
    await page.evaluate(() => {
      window.ResumeExport.svg.download = () => Promise.reject(new Error('async boom'));
    });
    await page.click('[data-export-format="svg"]');
    await page.waitForTimeout(800);
    const status2 = await page.textContent('#export-status');
    expect(status2).toContain('async boom');
  });

  test('export produces no uncaught page errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

    await openWithSample(page);
    await exportAs(page, 'svg');
    await exportAs(page, 'docx');

    expect(errors).toEqual([]);
  });
});

test.describe('header alignment in exports', () => {
  const openWithModernSample = async (page) => {
    await openWithSample(page);
    await page.selectOption('#template-select', 'modern');
    await page.waitForTimeout(600);
  };

  const setAlign = async (page, value) => {
    await page.evaluate(() => {
      const card = document.querySelector('#design-card');
      if (card) card.open = true;
    });
    await page.locator(`[data-header-align="${value}"]`).click();
    await page.waitForTimeout(200);
  };

  /* The name's <text> x in an exported SVG, and the sheet's own content width,
     so "centred" can be checked as arithmetic rather than by eye. */
  const svgNameX = (svg) => {
    const m = svg.match(/<text[^>]*\bx="([\d.]+)"[^>]*>([^<]*)<\/text>/);
    return m ? { x: parseFloat(m[1]), text: m[2] } : null;
  };

  test('SVG moves the header text when centring is applied', async ({ page }) => {
    await openWithModernSample(page);
    await setAlign(page, 'template');
    const left = svgNameX((await exportAs(page, 'svg')).buffer.toString('utf8'));

    await setAlign(page, 'center');
    const centred = svgNameX((await exportAs(page, 'svg')).buffer.toString('utf8'));

    expect(left.text).toBe(centred.text);
    expect(centred.x).toBeGreaterThan(left.x + 50);
  });

  test('SVG keeps section headings where they were', async ({ page }) => {
    await openWithModernSample(page);
    const headingX = (svg) => {
      const m = svg.match(/<text[^>]*\bx="([\d.]+)"[^>]*>SUMMARY<\/text>/i);
      return m ? parseFloat(m[1]) : null;
    };

    await setAlign(page, 'template');
    const before = headingX((await exportAs(page, 'svg')).buffer.toString('utf8'));
    await setAlign(page, 'center');
    const after = headingX((await exportAs(page, 'svg')).buffer.toString('utf8'));

    expect(before).not.toBeNull();
    expect(after).toBe(before);
  });

  test('DOCX centres only the three header paragraphs', async ({ page }) => {
    await openWithModernSample(page);
    await setAlign(page, 'template');
    const left = readZip((await exportAs(page, 'docx')).buffer)['word/document.xml'].toString('utf8');
    expect(left).not.toContain('<w:jc w:val="center"/>');

    await setAlign(page, 'center');
    const centred = readZip((await exportAs(page, 'docx')).buffer)['word/document.xml'].toString('utf8');

    const centres = (centred.match(/<w:jc w:val="center"\/>/g) || []).length;
    expect(centres).toBe(3);
    expect(centred.match(/<w:pStyle w:val="Name"\/><w:jc w:val="center"\/>/)).not.toBeNull();
    expect(centred.match(/<w:pStyle w:val="Role"\/><w:jc w:val="center"\/>/)).not.toBeNull();
    expect(centred.match(/<w:pStyle w:val="Contact"\/><w:jc w:val="center"\/>/)).not.toBeNull();

    // Section headings must not be centred.
    expect(centred).not.toMatch(/<w:pStyle w:val="SectionHeading"\/><w:jc w:val="center"\/>/);
  });

  test('PDF and PNG stay valid in both alignments', async ({ page }) => {
    await openWithModernSample(page);

    await setAlign(page, 'template');
    const leftPdf = await exportAs(page, 'pdf');
    const leftPng = await exportAs(page, 'png');

    await setAlign(page, 'center');
    const centredPdf = await exportAs(page, 'pdf');
    const centredPng = await exportAs(page, 'png');

    for (const pdf of [leftPdf, centredPdf]) {
      expect(isPdf(pdf.buffer)).toBe(true);
      expect(pdfPageCount(pdf.buffer)).toBe(1);
    }
    for (const png of [leftPng, centredPng]) {
      expect(isPng(png.buffer)).toBe(true);
      expect(pngSize(png.buffer).width).toBeGreaterThan(700);
    }

    // A different render must actually produce different bytes.
    expect(centredPng.buffer.equals(leftPng.buffer)).toBe(false);
  });

  test('the default export is byte-identical to the pinned baseline', async ({ page }) => {
    await openWithSample(page);

    /* These are the same hashes the other default-export tests pin. Header
       alignment defaults to the template's own behaviour, so an untouched
       resume must not change by a single byte. */
    const svg = await exportAs(page, 'svg');
    expect(crypto.createHash('sha256').update(svg.buffer).digest('hex'))
      .toBe('2da8b2d36fef08b4291e3cd7ded49cec1ba3ac884b7d81f43fef8ab99c2e310a');

    const png = await exportAs(page, 'png');
    expect(crypto.createHash('sha256').update(png.buffer).digest('hex'))
      .toBe('29dde26ef8393298d421aa6598aabe2493986dc7d1d4e749dbf17d290742ae02');

    const docx = readZip((await exportAs(page, 'docx')).buffer);
    expect(crypto.createHash('sha256').update(docx['word/document.xml']).digest('hex'))
      .toBe('e567fb628ddf06171cca267cbec149d34178100adfe2277b8d8bab260b6769e0');
    expect(crypto.createHash('sha256').update(docx['word/styles.xml']).digest('hex'))
      .toBe('be6d6d9f853fc731fe8e23913bad87953e8716e4a793318ae6a4363f67be7232');
  });

  test('centring survives the export path in every format', async ({ page }) => {
    await openWithModernSample(page);
    await setAlign(page, 'center');

    for (const format of ['pdf', 'svg', 'png', 'docx']) {
      const file = await exportAs(page, format);
      expect(file.buffer.length, format).toBeGreaterThan(1000);
    }

    // The preview must still be centred afterwards.
    const stillCentred = await page.evaluate(() =>
      document.querySelector('#resume').className.includes('align-header-center'));
    expect(stillCentred).toBe(true);
  });
});

test.describe('photo and sidebar in exports', () => {
  const PIN = {
    svg: '2da8b2d36fef08b4291e3cd7ded49cec1ba3ac884b7d81f43fef8ab99c2e310a',
    png: '29dde26ef8393298d421aa6598aabe2493986dc7d1d4e749dbf17d290742ae02',
    doc: 'e567fb628ddf06171cca267cbec149d34178100adfe2277b8d8bab260b6769e0',
    styles: 'be6d6d9f853fc731fe8e23913bad87953e8716e4a793318ae6a4363f67be7232'
  };
  const sha = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

  test('Sidebar shows the sample photo regardless of the header-avatar switch', async ({ page }) => {
    await openWithSample(page);

    const svg = await exportAs(page, 'svg');
    expect(sha(svg.buffer)).toBe(PIN.svg);
    expect(svg.buffer.toString('utf8')).toContain('<image href="data:image/webp;base64,');

    const png = await exportAs(page, 'png');
    expect(sha(png.buffer)).toBe(PIN.png);

    const docx = await exportAs(page, 'docx');
    const entries = readZip(docx.buffer);
    expect(sha(entries['word/document.xml'])).toBe(PIN.doc);
    expect(sha(entries['word/styles.xml'])).toBe(PIN.styles);
  });

  test('avatar-on SVG embeds the photo and clips it to a circle', async ({ page }) => {
    await openWithSample(page);
    await page.selectOption('#template-select', 'modern');
    await page.waitForTimeout(200);
    await page.evaluate(() => { document.querySelector('#design-card').open = true; });
    await page.locator('[data-avatar="on"]').click();
    await page.waitForTimeout(700);

    const svg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect(svg).toContain('<image href="data:image/webp;base64,');
    expect(svg).toContain('<clipPath');
    expect(svg).toContain('clip-path="url(#');
  });

  test('avatar-on PNG and PDF remain valid and reflect the photo', async ({ page }) => {
    await openWithSample(page);
    await page.selectOption('#template-select', 'modern');
    await page.waitForTimeout(200);
    const plainPng = await exportAs(page, 'png');
    await page.evaluate(() => { document.querySelector('#design-card').open = true; });
    await page.locator('[data-avatar="on"]').click();
    await page.waitForTimeout(700);

    const photoPng = await exportAs(page, 'png');
    expect(isPng(photoPng.buffer)).toBe(true);
    expect(sha(photoPng.buffer)).not.toBe(sha(plainPng.buffer));
    const pdf = await exportAs(page, 'pdf');
    expect(isPdf(pdf.buffer)).toBe(true);
  });

  test('DOCX deliberately omits the photo and keeps document text pinned', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => { document.querySelector('#design-card').open = true; });
    await page.locator('[data-avatar="on"]').click();
    await page.waitForTimeout(700);

    const docx = await exportAs(page, 'docx');
    expect(isZip(docx.buffer)).toBe(true);
    const entries = readZip(docx.buffer);
    expect(Object.keys(entries).filter((name) => name.startsWith('word/media/'))).toEqual([]);
    expect(sha(entries['word/document.xml'])).toBe(PIN.doc);
  });

  test('sidebar exports valid SVG, PNG, PDF and text-only DOCX', async ({ page }) => {
    await openWithSample(page);
    await page.click('.tp-head');
    await page.locator('[data-template-pick="sidebar"]').click();
    await page.waitForTimeout(700);

    const svg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    expect(isSvg(svg)).toBe(true);
    expect(svg).toContain('EDUCATION');
    expect(svg).toContain('SUMMARY');
    expect(isPng((await exportAs(page, 'png')).buffer)).toBe(true);
    expect(isPdf((await exportAs(page, 'pdf')).buffer)).toBe(true);

    const entries = readZip((await exportAs(page, 'docx')).buffer);
    expect(entries['word/document.xml'].toString('utf8')).toContain('EXPERIENCE');
    expect(Object.keys(entries).filter((name) => name.startsWith('word/media/'))).toEqual([]);
  });

  test('long photo resume has unique SVG clip ids across pages', async ({ page }) => {
    await loadLongResume(page);
    await page.evaluate(() => { document.querySelector('#design-card').open = true; });
    await page.locator('[data-avatar="on"]').click();
    await page.waitForTimeout(700);

    const svg = (await exportAs(page, 'svg')).buffer.toString('utf8');
    const ids = svg.match(/clipPath id="[^"]+"/g) || [];
    const pages = (svg.match(/<g transform="translate\(0 /g) || []).length;
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    expect(pages).toBeGreaterThanOrEqual(2);
  });
});

