/* ==========================================================================
   tests/regression.spec.js — existing functionality must be untouched
   --------------------------------------------------------------------------
   The export work added scripts, markup and CSS. These tests prove the
   editor, the templates, the paper views, the theme, the JSON backup and the
   print path all still behave exactly as before.
   ========================================================================== */
const { test, expect } = require('@playwright/test');
const { openWithSample, openBlank, loadLongResume } = require('./helpers');

const openWithModernSample = async (page) => {
  await openWithSample(page);
  await page.selectOption('#template-select', 'modern');
  await page.waitForTimeout(600);
};

test.describe('editor', () => {
  test('loads the sample resume into the preview', async ({ page }) => {
    await openWithSample(page);
    await expect(page.locator('#resume .res-name')).toHaveText('Sagar Chandpa');
    await expect(page.locator('#resume .res-role')).toHaveText('Senior Web Designer');
    await expect(page.locator('#resume')).toHaveClass(/template-sidebar/);
    await expect(page.locator('#template-current')).toHaveText('Sidebar');
    await page.waitForTimeout(500);
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')));
    expect(saved.personal.website).toBe('http://sagarchandpa.github.io');
    expect(saved.personal.links).toBe('github.com/sagarchandpa, linkedin.com/in/sagarchandpa');
    await expect(page.locator('#resume .res-contact a[href="https://linkedin.com/in/sagarchandpa"]')).toHaveCount(1);
    expect(saved.personal.email).toBe('');
    expect(saved.template).toBe('sidebar');
    expect(saved.summary).toBe('Front-End Developer and Senior Web Designer with professional experience in developing responsive web interfaces and interactive applications. Experienced in JavaScript, TypeScript, Angular, jQuery, DevExtreme and Bootstrap, with a strong foundation in HTML, CSS and UI implementation. Also familiar with backend development and database technologies, bringing a broader understanding of web application development.');
    expect(await page.locator('[data-counter-for="summary"]').textContent()).toBe('416 / 450 characters');
    expect((await page.locator('[data-counter-for="summary"]').getAttribute('style')) || '').not.toContain('#c2382f');
    expect(saved.education[0]).toMatchObject({
      degree: 'B.Tech in Computer Engineering',
      school: 'RK University',
      location: 'Rajkot, Gujarat, India',
      start: '',
      end: '2023',
      details: ''
    });
    await expect(page.locator('#resume')).toContainText('RK University');
    await expect(page.locator('#resume')).toContainText('Rajkot, Gujarat, India');
    expect(saved.skills).toEqual([
      { category: 'Front-End', items: 'HTML, CSS, JavaScript, TypeScript' },
      { category: 'Frameworks', items: 'Angular, Bootstrap' },
      { category: 'Libraries', items: 'jQuery, DevExtreme, Swiper' },
      { category: 'Backend', items: 'PHP, Python' },
      { category: 'Databases', items: 'MySQL, SQLite' },
      { category: 'Programming', items: 'C, C++, C#, Java' }
    ]);
    expect(saved.experience[0]).toMatchObject({
      role: 'Senior Web Designer',
      company: 'RKIT Software Pvt. Ltd.',
      location: 'Rajkot, Gujarat, India',
      start: 'August 2023',
      end: 'Present',
      summary: ''
    });
  });

  test('typing in a field updates the preview', async ({ page }) => {
    await openWithSample(page);
    await page.fill('input[data-path="personal.fullName"]', 'Test Person');
    await page.waitForTimeout(300);
    await expect(page.locator('#resume .res-name')).toHaveText('Test Person');
  });

  test('switching templates changes the preview class', async ({ page }) => {
    await openWithSample(page);
    for (const template of ['modern', 'minimal', 'classic', 'creative', 'compact']) {
      await page.selectOption('#template-select', template);
      await page.waitForTimeout(200);
      await expect(page.locator('#resume')).toHaveClass(new RegExp('template-' + template));
    }
  });

  test('every template renders the same content', async ({ page }) => {
    await openWithSample(page);

    /* Content is presentation-independent: the same resume data must survive a
       switch through every template, with no section lost or duplicated. */
    const read = () => page.evaluate(() => {
      const r = document.getElementById('resume');
      const text = sel => Array.from(r.querySelectorAll(sel)).map(e => e.textContent.trim());
      return {
        name: text('.res-name'),
        role: text('.res-role'),
        sections: text('.res-section-title'),
        items: r.querySelectorAll('.res-item').length,
        bullets: text('.res-bullets li'),
        skills: text('.res-skill-row')
      };
    });

    let first = null;
    for (const template of ['modern', 'minimal', 'classic', 'creative', 'compact']) {
      await page.selectOption('#template-select', template);
      await page.waitForTimeout(200);
      const content = await read();
      expect(content.name).toEqual(['Sagar Chandpa']);
      expect(content.sections)
        .toEqual(['Summary', 'Experience', 'Education', 'Skills', 'Projects']);
      if (!first) first = content;
      else expect(content).toEqual(first);
    }
  });

  test('the template picker drives the template', async ({ page }) => {
    await openWithSample(page);

    /* The picker is a collapsed disclosure, so open it before reaching the cards. */
    const picker = page.locator('details.template-picker');
    await expect(picker).not.toHaveAttribute('open', '');
    await page.click('.tp-head');
    await expect(picker).toHaveAttribute('open', '');

    for (const template of ['modern', 'minimal', 'classic', 'creative', 'compact']) {
      await page.click(`[data-template-pick="${template}"]`);
      await page.waitForTimeout(200);

      /* The chip and the <select> are two views of one value. */
      await expect(page.locator('#template-select')).toHaveValue(template);
      await expect(page.locator('#resume')).toHaveClass(new RegExp('template-' + template));
      await expect(page.locator(`[data-template-pick="${template}"]`))
        .toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('section order drives the preview in every template', async ({ page }) => {
    await openWithModernSample(page);

    const titles = () => page.$$eval('#resume .res-section-title',
      els => els.map(e => e.textContent.trim()));

    /* Default order for a resume that has never been reordered. */
    await expect.poll(titles).toEqual(
      ['Summary', 'Experience', 'Education', 'Skills', 'Projects']);

    /* Reorder through the keyboard path, which is the non-drag alternative. */
    await page.locator('[data-drag-handle="skills"]').focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(300);

    await expect.poll(titles).toEqual(
      ['Summary', 'Skills', 'Experience', 'Education', 'Projects']);

    /* Every template must show the same configured order. */
    for (const template of ['modern', 'minimal', 'classic', 'creative', 'compact']) {
      await page.selectOption('#template-select', template);
      await page.waitForTimeout(150);
      await expect.poll(titles).toEqual(
        ['Summary', 'Skills', 'Experience', 'Education', 'Projects']);
    }
  });

  test('a drag-and-drop drop reorders and keeps the content', async ({ page }) => {
    await openWithModernSample(page);

    const items = () => page.$$eval('#resume .res-item-title',
      els => els.map(e => e.textContent.trim()).sort());
    const beforeItems = await items();

    /* Native drag events, driven directly: Playwright's synthetic mouse does
       not start an HTML5 drag, so the events are dispatched on the elements. */
    await page.evaluate(() => {
      const grip = document.querySelector('[data-drag-handle="summary"]');
      const card = document.querySelector('[data-section="education"]');
      const dt = new DataTransfer();
      grip.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
      const box = card.getBoundingClientRect();
      /* lower half => drop after Education */
      card.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true,
        dataTransfer: dt, clientX: box.left + 10, clientY: box.bottom - 5 }));
      card.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true,
        dataTransfer: dt, clientX: box.left + 10, clientY: box.bottom - 5 }));
    });
    await page.waitForTimeout(300);

    await expect.poll(() => page.$$eval('#resume .res-section-title',
      els => els.map(e => e.textContent.trim())))
      .toEqual(['Experience', 'Education', 'Summary', 'Skills', 'Projects']);

    expect(await items()).toEqual(beforeItems);
  });

  test('the section order survives a reload', async ({ page }) => {
    await openWithModernSample(page);

    await page.locator('[data-drag-handle="projects"]').focus();
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(300);

    const reordered = await page.$$eval('#resume .res-section-title',
      els => els.map(e => e.textContent.trim()));
    expect(reordered).toEqual(['Summary', 'Experience', 'Education', 'Projects', 'Skills']);

    /* The save is debounced, so wait for it to reach storage before reloading —
       reloading immediately would discard an in-flight write. */
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).sectionOrder))
      .toEqual(['summary', 'experience', 'education', 'projects', 'skills']);

    await page.reload({ waitUntil: 'networkidle' });
    await expect.poll(() => page.$$eval('#resume .res-section-title',
      els => els.map(e => e.textContent.trim()))).toEqual(reordered);
  });

  test('the template picker is collapsed until it is opened', async ({ page }) => {
    await openWithSample(page);

    const picker = page.locator('details.template-picker');
    await expect(picker).not.toHaveAttribute('open', '');
    await expect(page.locator('.template-gallery')).toBeHidden();
    /* The active layout remains named while the picker is collapsed. */
    await expect(page.locator('#template-current')).toHaveText('Sidebar');

    await page.click('.tp-head');
    await expect(picker).toHaveAttribute('open', '');
    await expect(page.locator('.template-gallery')).toBeVisible();
  });

  test('an open template gallery scrolls to every row without moving the sheet', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openWithSample(page);
    await page.click('.tp-head');

    const gallery = page.locator('.template-gallery');
    const sheet = page.locator('.paper-wrap');
    const sheetTopBefore = await sheet.evaluate((el) => el.scrollTop);
    const before = await gallery.evaluate((el) => ({
      height: el.clientHeight,
      scrollHeight: el.scrollHeight,
      overflowY: getComputedStyle(el).overflowY
    }));
    expect(before.overflowY).toBe('auto');
    expect(before.scrollHeight).toBeGreaterThan(before.height);

    const after = await gallery.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return { top: el.scrollTop, max: el.scrollHeight - el.clientHeight };
    });
    expect(after.top).toBeGreaterThan(0);
    expect(after.top).toBe(after.max);
    expect(await sheet.evaluate((el) => el.scrollTop)).toBe(sheetTopBefore);
    await expect(page.locator('[data-template-pick="sidebar"]')).toBeVisible();
  });

  test('accent colour reaches the sheet as --resume-accent', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => {
      const input = document.getElementById('accent-input');
      input.value = '#0f766e';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(250);
    const value = await page.evaluate(() =>
      getComputedStyle(document.getElementById('resume')).getPropertyValue('--resume-accent').trim());
    expect(value).toBe('#0f766e');
  });

  test('all four paper views still apply', async ({ page }) => {
    await openWithSample(page);
    for (const view of ['warm', 'sepia', 'night', 'white']) {
      await page.click(`[data-paper-view="${view}"]`);
      await page.waitForTimeout(200);
      const cls = await page.getAttribute('#resume', 'class');
      if (view === 'white') expect(cls).not.toContain('view-');
      else expect(cls).toContain('view-' + view);
    }
  });

  test('theme toggle works in both directions', async ({ page }) => {
    await openWithSample(page);
    const start = await page.getAttribute('html', 'data-theme');
    await page.click('#theme-toggle');
    await page.waitForTimeout(200);
    const flipped = await page.getAttribute('html', 'data-theme');
    expect(flipped).not.toBe(start);
    await page.click('#theme-toggle');
    await page.waitForTimeout(200);
    expect(await page.getAttribute('html', 'data-theme')).toBe(start);
  });

  test('reset asks for confirmation', async ({ page }) => {
    await openWithSample(page);
    let message = '';
    page.on('dialog', async (dialog) => {
      message = dialog.message();
      await dialog.dismiss();
    });
    await page.click('#btn-reset');
    await page.waitForTimeout(300);
    expect(message).toBe('Clear all fields and start a blank resume?');
    /* Dismissed, so the data is still there. */
    await expect(page.locator('#resume .res-name')).toHaveText('Sagar Chandpa');
  });

  test('JSON export still downloads a .json file', async ({ page }) => {
    await openWithSample(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#btn-export')
    ]);
    expect(download.suggestedFilename()).toMatch(/\.json$/);
  });

  test('add and remove still work for repeatable sections', async ({ page }) => {
    await openBlank(page);
    const before = await page.locator('#experience-list .repeat-item').count();
    await page.click('[data-add="experience"]');
    await page.waitForTimeout(200);
    expect(await page.locator('#experience-list .repeat-item').count()).toBe(before + 1);

    await page.locator('#experience-list .repeat-item button[data-remove]').first().click();
    await page.waitForTimeout(200);
    expect(await page.locator('#experience-list .repeat-item').count()).toBe(before);
  });
});

test.describe('bullet switch', () => {
  const toggle = () => '[data-index-bool="bullets"]';
  const addTestHighlights = async (page) => {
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
  };

  test('every job entry has a bullet switch, on by default', async ({ page }) => {
    await openWithSample(page);
    const count = await page.locator(toggle()).count();
    const entries = await page.locator('#experience-list .repeat-item').count();
    expect(count).toBe(entries);
    for (let i = 0; i < count; i++) {
      await expect(page.locator(toggle()).nth(i)).toBeChecked();
    }
  });

  test('switching bullets off replaces the dots with plain lines', async ({ page }) => {
    await openWithSample(page);
    await addTestHighlights(page);
    expect(await page.$$eval('#resume ul.res-bullets li', e => e.length)).toBe(3);

    await page.locator(toggle()).first().uncheck();
    await page.waitForTimeout(250);

    /* no list element left on the sheet at all */
    expect(await page.$$eval('#resume ul.res-bullets li', e => e.length)).toBe(0);

    /* each highlight is still its own line, not one run-together paragraph */
    const lines = await page.$$eval('#resume .res-highlight', e => e.map(x => x.textContent.trim()));
    expect(lines.length).toBe(3);
    expect(lines[0]).toContain('Building and maintaining');
    expect(lines[1]).toContain('Working with jQuery');
    expect(lines[2]).toContain('Implementing designs');

    /* the text does not move sideways: same left edge as the bullet text had */
    const plainLeft = await page.evaluate(() => {
      const p = document.querySelector('#resume .res-highlight');
      const r = document.createRange(); r.selectNodeContents(p);
      return Math.round(r.getBoundingClientRect().left);
    });
    await page.locator(toggle()).first().check();
    await page.waitForTimeout(250);
    const bulletLeft = await page.evaluate(() => {
      const li = document.querySelector('#resume ul.res-bullets li');
      const r = document.createRange(); r.selectNodeContents(li);
      return Math.round(r.getBoundingClientRect().left);
    });
    expect(plainLeft).toBe(bulletLeft);
  });

  test('inline formatting survives switching the bullets off', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => {
      const K = 'resume-builder:data:v1';
      const d = JSON.parse(localStorage.getItem(K));
      d.experience[0].summary = 'Built **fast** pages\nLed __three__ developers\n1. Numbered stays numbered';
      localStorage.setItem(K, JSON.stringify(d));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);

    await page.locator(toggle()).first().uncheck();
    await page.waitForTimeout(250);

    /* bold and underline still render */
    expect(await page.$$eval('#resume .res-highlight strong', e => e.map(x => x.textContent)))
      .toEqual(['fast']);
    expect(await page.$$eval('#resume .res-highlight u', e => e.map(x => x.textContent)))
      .toEqual(['three']);
    /* a "1." line stays a numbered list: a number is not a bullet */
    expect(await page.$$eval('#resume ol.res-bullets-num li', e => e.length)).toBe(1);
  });

  test('the switch is per entry, not global', async ({ page }) => {
    await openWithSample(page);
    /* add a second job so there are two entries to differ */
    await page.click('[data-add="experience"]');
    await page.waitForTimeout(300);
    const sw = page.locator(toggle());
    expect(await sw.count()).toBe(2);

    await sw.first().uncheck();
    await page.waitForTimeout(250);
    expect(await page.locator(toggle()).first().isChecked()).toBe(false);
    expect(await page.locator(toggle()).nth(1).isChecked()).toBe(true);

    /* the first entry's three bullets are gone, the second's are untouched */
    const state = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).experience.map(x => x.bullets));
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).experience.map(x => x.bullets)))
      .toEqual([false, true]);
  });

  test('the choice survives a reload and defaults to bullets for older saves', async ({ page }) => {
    await openWithSample(page);
    await addTestHighlights(page);
    await page.locator(toggle()).first().uncheck();
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).experience[0].bullets))
      .toBe(false);

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    expect(await page.locator(toggle()).first().isChecked()).toBe(false);
    expect(await page.$$eval('#resume .res-highlight', e => e.length)).toBe(3);

    /* a save from before this option existed has no `bullets` key at all */
    await page.evaluate(() => {
      const K = 'resume-builder:data:v1';
      const d = JSON.parse(localStorage.getItem(K));
      d.experience.forEach(function (x) { delete x.bullets; });
      localStorage.setItem(K, JSON.stringify(d));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await expect(page.locator(toggle()).first()).toBeChecked();
    expect(await page.$$eval('#resume ul.res-bullets li', e => e.length)).toBe(3);
  });

  test('pluralised entries keep their own setting while reordering', async ({ page }) => {
    await openWithSample(page);
    await page.click('[data-add="experience"]');
    await page.waitForTimeout(300);
    await page.locator(toggle()).first().uncheck();
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).experience.map(x => x.bullets)))
      .toEqual([false, true]);

    /* remove the first entry: the second keeps bullets on */
    await page.locator('#experience-list .repeat-item').first()
      .locator('[data-remove]').click();
    await page.waitForTimeout(300);
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).experience.map(x => x.bullets)))
      .toEqual([true]);
  });
});

test.describe('rich text formatting', () => {
  /* Education and Projects also render .res-para, and Experience has its own
     bullets, so counting across the whole sheet gives false positives. Everything
     below is scoped to the Summary section, which is the one under test. */
  const S = '#resume section.res-section:first-of-type';

  /* A textarea that is not focused has no real selection — Chromium resets it to
     0 — so any test that wants to format a range must focus first and set the
     range in the same evaluate. */
  const selectRange = async (page, selector, from, to) => {
    await page.evaluate(([sel, a, b]) => {
      const el = document.querySelector(sel);
      el.focus();
      el.setSelectionRange(a, b);
    }, [selector, from, to]);
  };

  const setText = async (page, path, text) => {
    /* Write through the field and let the app's own input handler run, so this
       exercises the real path rather than poking state directly. */
    await page.evaluate(([p, t]) => {
      const el = document.querySelector('[data-path="' + p + '"]');
      el.value = t;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, [path, text]);
    await page.waitForTimeout(250);
  };

  test('the toolbar appears only for a rich field', async ({ page }) => {
    await openWithSample(page);
    await expect(page.locator('.rt-toolbar')).toBeHidden();

    /* single-line field: no toolbar */
    await page.click('[data-path="personal.email"]');
    await page.waitForTimeout(150);
    await expect(page.locator('.rt-toolbar')).toBeHidden();

    /* multiline field: toolbar, positioned above it */
    const ta = page.locator('textarea[data-path="summary"]');
    await ta.click();
    await page.waitForTimeout(200);
    await expect(page.locator('.rt-toolbar')).toBeVisible();

    const bar = await page.locator('.rt-toolbar').boundingBox();
    const box = await ta.boundingBox();
    expect(bar.y).toBeLessThan(box.y);
    expect(bar.y + bar.height).toBeLessThanOrEqual(box.y);
    expect(await page.$$eval('.rt-btn', b => b.map(x => x.dataset.rt)))
      .toEqual(['bold', 'italic', 'underline', 'ul', 'ol']);
  });

  test('bold, italic and underline wrap a selection and unwrap it again', async ({ page }) => {
    await openWithSample(page);
    const ta = page.locator('textarea[data-path="summary"]');
    await ta.click();
    await setText(page, 'summary', 'Web designer building sites');

    const cases = [
      { word: 'designer', marker: '**', button: 'bold', tag: 'strong' },
      { word: 'building', marker: '*', button: 'italic', tag: 'em' },
      { word: 'sites', marker: '__', button: 'underline', tag: 'u' }
    ];

    for (const c of cases) {
      const idx = (await ta.inputValue()).indexOf(c.word);
      await selectRange(page, '[data-path="summary"]', idx, idx + c.word.length);
      await page.click(`.rt-btn[data-rt="${c.button}"]`);
      await page.waitForTimeout(200);

      const value = await ta.inputValue();
      expect(value).toContain(c.marker + c.word + c.marker);
      /* the sheet shows the real tag, and the markers are nowhere on it */
      expect(await page.$$eval(`${S} .res-para ${c.tag}`, e => e.map(x => x.textContent)))
        .toEqual([c.word]);
      expect(await page.$eval('#resume', e => e.textContent)).not.toContain(c.marker);

      /* pressing again removes it — that is "remove formatting" */
      const wrapped = c.marker + c.word + c.marker;
      const widx = (await ta.inputValue()).indexOf(wrapped);
      await selectRange(page, '[data-path="summary"]', widx, widx + wrapped.length);
      await page.click(`.rt-btn[data-rt="${c.button}"]`);
      await page.waitForTimeout(200);
      expect(await ta.inputValue()).not.toContain(c.marker + c.word + c.marker);
      expect(await page.$$eval(`${S} .res-para ${c.tag}`, e => e.length)).toBe(0);
    }
  });

  test('keyboard shortcuts work only while a rich field has focus', async ({ page }) => {
    await openWithSample(page);
    const ta = page.locator('textarea[data-path="summary"]');
    await ta.click();
    await setText(page, 'summary', 'Shortcut test words');

    await ta.evaluate(() => {
      const el = document.querySelector('[data-path="summary"]');
      el.setSelectionRange(9, 13);           // "test"
    });
    const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.keyboard.press(`${mod}+b`);
    await page.waitForTimeout(200);
    expect(await ta.inputValue()).toContain('**test**');

    /* the same key outside a rich field must not insert anything */
    const name = page.locator('[data-path="personal.fullName"]');
    await name.click();
    const before = await name.inputValue();
    await page.keyboard.press(`${mod}+b`);
    await page.waitForTimeout(150);
    expect(await name.inputValue()).toBe(before);
  });

  test('bulleted and numbered lists, and switching between them', async ({ page }) => {
    await openWithSample(page);
    await setText(page, 'summary', '- first point\n- second point');

    expect(await page.$$eval(S + ' ul.res-bullets li', e => e.length)).toBe(2);
    expect(await page.$$eval(S + ' ol', e => e.length)).toBe(0);

    const ta = page.locator('textarea[data-path="summary"]');
    await ta.click();
    await ta.evaluate(() => {
      const el = document.querySelector('[data-path="summary"]');
      el.setSelectionRange(0, el.value.length);
    });
    await page.click('.rt-btn[data-rt="ol"]');
    await page.waitForTimeout(250);

    expect(await ta.inputValue()).toBe('1. first point\n2. second point');
    expect(await page.$$eval(S + ' ol.res-bullets-num li', e => e.length)).toBe(2);
    expect(await page.$$eval(S + ' .res-num', e => e.map(x => x.textContent)))
      .toEqual(['1.', '2.']);

    /* and back again */
    /* A collapsed caret would convert only the caret's own line, so select all
       three lines before switching back. */
    const full = (await ta.inputValue()).length;
    await selectRange(page, '[data-path="summary"]', 0, full);
    await page.click('.rt-btn[data-rt="ul"]');
    await page.waitForTimeout(250);
    expect(await page.$$eval(S + ' ul.res-bullets li', e => e.length)).toBe(2);
    expect(await page.$$eval(S + ' ol', e => e.length)).toBe(0);
  });

  test('paragraphs and lists coexist in one field', async ({ page }) => {
    await openWithSample(page);
    await setText(page, 'summary',
      'Intro paragraph with **bold**.\n- a bullet\n- another bullet\n1. one\n2. two\nClosing paragraph.');

    expect(await page.$$eval(S + ' .res-para', e => e.length)).toBe(2);
    expect(await page.$$eval(S + ' ul.res-bullets li', e => e.length)).toBe(2);
    expect(await page.$$eval(S + ' ol.res-bullets-num li', e => e.length)).toBe(2);
    expect(await page.$$eval(S + ' .res-para strong', e => e.map(x => x.textContent)))
      .toEqual(['bold']);
  });

  test('formatting cannot inject markup', async ({ page }) => {
    await openWithModernSample(page);
    await setText(page, 'summary',
      '<script>window.__pwned = 1<\/script><img src=x onerror="window.__pwned=2"> **bold**');

    /* nothing executed, and the tags are text on the sheet */
    expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
    expect(await page.$$eval('#resume script', e => e.length)).toBe(0);
    expect(await page.$$eval('#resume img', e => e.length)).toBe(0);
    const text = await page.$eval(S + ' .res-para', e => e.textContent);
    expect(text).toContain('<script>');
    expect(text).toContain('<img src=x');
    /* the genuine marker still worked */
    expect(await page.$$eval(S + ' .res-para strong', e => e.map(x => x.textContent)))
      .toEqual(['bold']);
  });

  test('formatting survives a reload and plain saves are untouched', async ({ page }) => {
    await openWithSample(page);
    await setText(page, 'summary', 'Keep **this** bold');
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).summary))
      .toBe('Keep **this** bold');

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    expect(await page.$$eval(S + ' .res-para strong', e => e.map(x => x.textContent)))
      .toEqual(['this']);

    /* a save from before this feature is plain text and still renders as before */
    await page.evaluate(() => {
      const K = 'resume-builder:data:v1';
      const d = JSON.parse(localStorage.getItem(K));
      d.summary = 'Plain summary, no markers at all.';
      d.experience[0].summary = 'Line one\nLine two';
      localStorage.setItem(K, JSON.stringify(d));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    expect(await page.$eval(S + ' .res-para', e => e.textContent.trim()))
      .toBe('Plain summary, no markers at all.');
    /* The plain highlights still render one bullet per line, as they always did. */
    expect(await page.$$eval('#resume .res-bullets li', e => e.map(x => x.textContent.trim())))
      .toEqual(['Line one', 'Line two']);
  });

  test('all five templates render formatting the same way', async ({ page }) => {
    await openWithSample(page);
    await setText(page, 'summary', 'A **bold** word\n- a bullet\n1. numbered');

    for (const tpl of ['modern', 'minimal', 'classic', 'creative', 'compact']) {
      await page.selectOption('#template-select', tpl);
      await page.waitForTimeout(150);
      await expect(page.locator('#resume')).toHaveClass(new RegExp('template-' + tpl));

      const summary = page.locator(S);
      const sheet = {
        strong: await summary.locator('.res-para strong, li strong').allTextContents(),
        ul: await summary.locator('ul.res-bullets li').count(),
        ol: await summary.locator('ol.res-bullets-num li').count(),
        nums: await summary.locator('.res-num').allTextContents()
      };
      expect(sheet.strong).toEqual(['bold']);
      expect(sheet.ul).toBe(1);
      expect(sheet.ol).toBe(1);
      expect(sheet.nums).toEqual(['1.']);
    }
  });

  test('formatting does not disturb ordering, visibility or the design', async ({ page }) => {
    await openWithSample(page);
    await setText(page, 'summary', '**bold** and a list\n- one\n- two');

    const read = () => page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('resume-builder:data:v1'));
      return { order: d.sectionOrder, hidden: d.sectionHidden, margin: d.design.margin };
    });
    const before = await read();

    /* hide a different section and reorder: the summary keeps its formatting */
    await page.click('[data-vis-toggle="education"]');
    await page.waitForTimeout(200);
    expect(await page.$$eval(S + ' .res-para strong', e => e.map(x => x.textContent)))
      .toEqual(['bold']);

    await page.click('[data-vis-toggle="education"]');
    await page.waitForTimeout(200);
    const after = await read();
    expect(after.order).toEqual(before.order);
    expect(after.hidden).toEqual([]);
    expect(after.margin).toBe(before.margin);
  });
});

test.describe('section visibility', () => {
  const titles = (page) => page.$$eval('#resume .res-section-title',
    els => els.map(e => e.textContent.trim()));

  const ALL = ['Summary', 'Experience', 'Education', 'Skills', 'Projects'];

  test('every section can be hidden and restored independently', async ({ page }) => {
    await openWithModernSample(page);
    expect(await titles(page)).toEqual(ALL);

    for (const key of ['summary', 'experience', 'education', 'skills', 'projects']) {
      await page.click(`[data-vis-toggle="${key}"]`);
      await page.waitForTimeout(120);
      const remaining = await titles(page);
      expect(remaining.length).toBe(ALL.length - 1);
      /* the toggle reports its own state, and the card shows it */
      await expect(page.locator(`[data-vis-toggle="${key}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator(`[data-vis-toggle="${key}"]`)).toHaveAttribute('aria-label', /^Show /);
      await expect(page.locator(`[data-section="${key}"]`)).toHaveClass(/is-hidden/);

      /* one click brings it back */
      await page.click(`[data-vis-toggle="${key}"]`);
      await page.waitForTimeout(120);
      expect(await titles(page)).toEqual(ALL);
      await expect(page.locator(`[data-vis-toggle="${key}"]`)).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator(`[data-section="${key}"]`)).not.toHaveClass(/is-hidden/);
    }
  });

  test('the hidden section keeps its content and stays editable', async ({ page }) => {
    await openWithSample(page);

    /* count what a hidden section holds, then hide it */
    const before = await page.$$eval('#resume .res-section .res-item-title',
      els => els.map(e => e.textContent.trim()));

    await page.click('[data-vis-toggle="experience"]');
    await page.waitForTimeout(200);

    /* its card is still there, still open, and every field is still editable */
    const card = page.locator('[data-section="experience"]');
    await expect(card).toBeVisible();
    expect(await card.evaluate(el => el.open)).toBe(true);
    const field = card.locator('[data-index-field="role"]').first();
    await expect(field).toBeEnabled();

    /* Edit the hidden section's first item, replacing that item's title. */
    const original = await field.inputValue();
    expect(original.length).toBeGreaterThan(0);
    await field.fill('Hidden Role Edited While Invisible');
    await page.waitForTimeout(250);

    /* While still hidden it must NOT be on the sheet. */
    expect(await page.$$eval('#resume .res-section-title',
      els => els.map(e => e.textContent.trim()))).not.toContain('Experience');

    /* Show it: the edit made while invisible is there. */
    await page.click('[data-vis-toggle="experience"]');
    await expect.poll(() => page.$$eval('#resume .res-item-title',
      els => els.map(e => e.textContent.trim())))
      .toContain('Hidden Role Edited While Invisible');

    /* Nothing was lost: same number of items, and every other title survived. */
    const after = await page.$$eval('#resume .res-section .res-item-title',
      els => els.map(e => e.textContent.trim()));
    expect(after.length).toBe(before.length);
    before.filter(t => t !== original).forEach(function (title) {
      expect(after).toContain(title);
    });
  });

  test('clicking the eye does not open or close the card', async ({ page }) => {
    await openWithSample(page);
    const card = page.locator('[data-section="education"]');

    /* the card starts open; hiding must not collapse it, showing must not expand it */
    expect(await card.evaluate(el => el.open)).toBe(true);
    await page.click('[data-vis-toggle="education"]');
    await page.waitForTimeout(150);
    expect(await card.evaluate(el => el.open)).toBe(true);

    /* collapse it, then toggle visibility twice: it must stay collapsed */
    await card.locator('summary').click();
    await page.waitForTimeout(150);
    expect(await card.evaluate(el => el.open)).toBe(false);
    await page.click('[data-vis-toggle="education"]');
    await page.click('[data-vis-toggle="education"]');
    await page.waitForTimeout(150);
    expect(await card.evaluate(el => el.open)).toBe(false);
  });

  test('a hidden section leaves no gap on the sheet', async ({ page }) => {
    await openWithModernSample(page);

    /* Vertical space between consecutive sections, measured on the real sheet. */
    const gaps = () => page.evaluate(() => {
      const s = [...document.querySelectorAll('#resume .res-section')];
      return s.slice(1).map((el, i) =>
        +(el.getBoundingClientRect().top - s[i].getBoundingClientRect().bottom).toFixed(2));
    });

    const before = await gaps();
    expect(before.length).toBe(4);

    await page.click('[data-vis-toggle="education"]');
    await page.waitForTimeout(250);

    const after = await gaps();
    /* one section fewer, and the surviving gaps are unchanged - a section left in
       place with visibility:hidden would keep its margin-top and show up here */
    expect(after.length).toBe(3);
    expect(after).toEqual(before.slice(0, 3));
    expect(after.every(g => g === before[0])).toBe(true);
  });

  test('a hidden section returns to its configured position', async ({ page }) => {
    await openWithModernSample(page);

    /* put Education between Experience and Skills, then hide it */
    await page.evaluate(() => {
      const grip = document.querySelector('[data-drag-handle="education"]');
      const card = document.querySelector('[data-section="experience"]');
      const dt = new DataTransfer();
      grip.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
      const box = card.getBoundingClientRect();
      card.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true,
        dataTransfer: dt, clientX: box.left + 10, clientY: box.bottom - 5 }));
      card.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true,
        dataTransfer: dt, clientX: box.left + 10, clientY: box.bottom - 5 }));
    });
    await page.waitForTimeout(300);
    expect(await titles(page)).toEqual(['Summary', 'Experience', 'Education', 'Skills', 'Projects']);

    await page.click('[data-vis-toggle="education"]');
    await page.waitForTimeout(200);
    expect(await titles(page)).toEqual(['Summary', 'Experience', 'Skills', 'Projects']);

    /* the order itself was never rewritten (saving is debounced: poll) */
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).sectionOrder))
      .toEqual(['summary', 'experience', 'education', 'skills', 'projects']);

    await page.click('[data-vis-toggle="education"]');
    await expect.poll(() => titles(page))
      .toEqual(['Summary', 'Experience', 'Education', 'Skills', 'Projects']);
  });

  test('reordering still works while a section is hidden', async ({ page }) => {
    await openWithModernSample(page);
    await page.click('[data-vis-toggle="summary"]');
    await page.waitForTimeout(200);

    await page.evaluate(() => {
      const grip = document.querySelector('[data-drag-handle="projects"]');
      const card = document.querySelector('[data-section="experience"]');
      const dt = new DataTransfer();
      grip.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
      const box = card.getBoundingClientRect();
      /* Upper half => drop before Experience. The drop handler reads the
         before/after decision from the class dragover sets, so the dragover has
         to be dispatched first - a bare drop always lands "after". */
      card.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true,
        dataTransfer: dt, clientX: box.left + 10, clientY: box.top + 5 }));
      card.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true,
        dataTransfer: dt, clientX: box.left + 10, clientY: box.top + 5 }));
    });
    await page.waitForTimeout(300);

    expect(await titles(page)).toEqual(['Projects', 'Experience', 'Education', 'Skills']);

    /* and the hidden Summary is still in the order, just not on the sheet.
       Saving is debounced, so poll rather than reading storage immediately. */
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).sectionOrder))
      .toEqual(['summary', 'projects', 'experience', 'education', 'skills']);
  });

  test('visibility survives a reload and old saves load fully visible', async ({ page }) => {
    await openWithModernSample(page);
    await page.click('[data-vis-toggle="skills"]');
    await page.click('[data-vis-toggle="projects"]');
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).sectionHidden))
      .toEqual(['skills', 'projects']);

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    expect(await titles(page)).toEqual(['Summary', 'Experience', 'Education']);
    await expect(page.locator('[data-section="skills"]')).toHaveClass(/is-hidden/);

    /* a save written before this feature existed has no sectionHidden key */
    await page.evaluate(() => {
      const key = 'resume-builder:data:v1';
      const data = JSON.parse(localStorage.getItem(key));
      delete data.sectionHidden;
      localStorage.setItem(key, JSON.stringify(data));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    expect(await titles(page)).toEqual(ALL);

    /* Saving is debounced, so the repaired state lands in storage a moment after
       the first edit - poll rather than reading it straight away. */
    await page.click('[data-vis-toggle="summary"]');
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).sectionHidden))
      .toEqual(['summary']);
  });

  test('all five templates honour visibility', async ({ page }) => {
    await openWithSample(page);
    const templates = ['modern', 'minimal', 'classic', 'creative', 'compact'];

    for (const tpl of templates) {
      await page.selectOption('#template-select', tpl);
      await page.waitForTimeout(150);
      await expect(page.locator('#resume')).toHaveClass(new RegExp('template-' + tpl));

      const all = await titles(page);
      expect(all.length).toBe(5);

      await page.click('[data-vis-toggle="education"]');
      await page.waitForTimeout(150);
      const visible = await titles(page);
      expect(visible).toEqual(all.filter(t => t !== 'Education'));

      await page.click('[data-vis-toggle="education"]');
      await expect.poll(() => titles(page)).toEqual(all);
    }
  });

  test('hiding a section does not touch ordering, content or the design', async ({ page }) => {
    await openWithSample(page);
    const read = () => page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('resume-builder:data:v1'));
      return { order: d.sectionOrder, experience: d.experience.length,
               summary: d.summary.length, design: d.design };
    });
    const before = await read();
    expect(before.design.margin).toBe(54);

    for (const key of ['summary', 'experience', 'education', 'skills', 'projects']) {
      await page.click(`[data-vis-toggle="${key}"]`);
    }
    await page.waitForTimeout(350);

    const after = await read();
    expect(after.order).toEqual(before.order);
    expect(after.experience).toBe(before.experience);
    expect(after.summary).toBe(before.summary);
    expect(after.design).toEqual(before.design);
  });
});

test.describe('design customization', () => {
  const sheet = (page) => page.evaluate(() => {
    const r = document.querySelector('#resume');
    const cs = getComputedStyle(r);
    return {
      body: parseFloat(cs.fontSize),
      heading: parseFloat(getComputedStyle(r.querySelector('.res-section-title')).fontSize),
      line: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize),
      pad: parseFloat(cs.paddingTop),
      family: cs.fontFamily,
      role: getComputedStyle(r.querySelector('.res-role')).color,
      sections: r.querySelectorAll('.res-section').length
    };
  });

  const openPanel = async (page) => {
    await page.click('#design-card > summary');
    await page.waitForTimeout(200);
  };

  test('every control updates the preview immediately', async ({ page }) => {
    await openWithSample(page);
    await openPanel(page);
    const before = await sheet(page);

    await page.locator('#design-body-size').fill('16');
    await page.locator('#design-heading-size').fill('13');
    await page.waitForTimeout(250);
    const sized = await sheet(page);
    console.log('sizes:', before.body, '/', before.heading, '->', sized.body, '/', sized.heading);
    expect(sized.body).toBe(16);
    expect(sized.heading).toBe(13);
    /* the two size controls are independent */
    expect(sized.heading).not.toBe(before.heading);

    await page.locator('#design-line-height').fill('1.8');
    await page.locator('#design-margin').fill('70');
    await page.waitForTimeout(250);
    const spaced = await sheet(page);
    console.log('line / margin:', spaced.line.toFixed(2), '/', spaced.pad);
    expect(spaced.line).toBeGreaterThan(before.line + 0.1);
    expect(spaced.pad).toBe(70);

    await page.selectOption('#design-font', 'serif');
    await page.waitForTimeout(300);
    const fonted = await sheet(page);
    console.log('font:', before.family.slice(0, 20), '->', fonted.family.slice(0, 30));
    expect(fonted.family).toContain('Georgia');
    expect(fonted.sections).toBe(5);
  });

  test('palette and accent picker drive one shared accent', async ({ page }) => {
    await openWithSample(page);
    await openPanel(page);

    await page.click('[data-palette="#0f766e"]');
    await page.waitForTimeout(250);
    expect(await page.inputValue('#accent-input')).toBe('#0f766e');
    expect(await page.inputValue('#design-accent')).toBe('#0f766e');
    console.log('role colour after teal:', (await sheet(page)).role);
    expect((await sheet(page)).role).toBe('rgb(15, 118, 110)');
    expect(await page.getAttribute('[data-palette="#0f766e"]', 'aria-pressed')).toBe('true');

    /* the top-bar picker and the panel stay in step */
    await page.evaluate(() => {
      const el = document.getElementById('accent-input');
      el.value = '#9f1239';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(250);
    expect(await page.inputValue('#design-accent')).toBe('#9f1239');
    expect((await sheet(page)).role).toBe('rgb(159, 18, 57)');
  });

  test('settings survive a reload and an old save still loads', async ({ page }) => {
    await openWithSample(page);
    await openPanel(page);
    await page.selectOption('#design-font', 'slab');
    await page.locator('#design-body-size').fill('15.5');
    await page.waitForTimeout(400);

    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).design.bodySize))
      .toBe(15.5);

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const after = await sheet(page);
    console.log('after reload:', after.body, after.family.slice(0, 24));
    expect(after.body).toBe(15.5);
    expect(after.family.toLowerCase()).toContain('rockwell');

    /* a save from before this feature has no design block at all */
    await page.evaluate(() => {
      const KEY = 'resume-builder:data:v1';
      const d = JSON.parse(localStorage.getItem(KEY));
      delete d.design;
      localStorage.setItem(KEY, JSON.stringify(d));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const legacy = await sheet(page);
    console.log('legacy save loads with defaults:', legacy.body, legacy.pad);
    expect(legacy.body).toBe(13.5);
    expect(legacy.pad).toBe(54);
    expect(legacy.sections).toBe(5);
  });

  test('reset restores every default', async ({ page }) => {
    await openWithSample(page);
    await openPanel(page);
    await page.selectOption('#design-font', 'mono');
    await page.locator('#design-body-size').fill('17');
    await page.locator('#design-margin').fill('84');
    await page.click('[data-palette="#6b21a8"]');
    await page.waitForTimeout(300);

    await page.click('#design-reset');
    await page.waitForTimeout(400);
    const reset = await sheet(page);
    console.log('after reset:', JSON.stringify(reset).slice(0, 120));
    expect(reset.body).toBe(13.5);
    expect(reset.heading).toBe(11.5);
    expect(reset.pad).toBe(54);
    expect(reset.role).toBe('rgb(37, 99, 235)');
    expect(await page.inputValue('#accent-input')).toBe('#2563eb');
    expect(await page.textContent('#design-body-size-out')).toBe('13.5 px');
  });

  test('all five templates accept the design and keep their identity', async ({ page }) => {
    await openWithSample(page);
    await openPanel(page);
    await page.selectOption('#design-font', 'serif');
    await page.locator('#design-body-size').fill('15');
    await page.waitForTimeout(300);

    const nameSizes = {};
    for (const tpl of ['modern', 'minimal', 'classic', 'creative', 'compact']) {
      await page.selectOption('#template-select', tpl);
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => {
        const res = document.querySelector('#resume');
        return {
          sections: res.querySelectorAll('.res-section').length,
          body: parseFloat(getComputedStyle(res).fontSize),
          name: parseFloat(getComputedStyle(res.querySelector('.res-name')).fontSize),
          family: getComputedStyle(res).fontFamily
        };
      });
      nameSizes[tpl] = r.name;
      console.log(`${tpl.padEnd(9)} body=${r.body} name=${r.name} sections=${r.sections}`);
      expect(r.sections).toBe(5);
      expect(r.family).toContain('Georgia');

      /* The size control is a scale over each template's own base size, which is
         what keeps Creative and Compact deliberately denser. So 15px means
         exactly 15px for the three templates based at 13.5px, and 15/13.5 of
         their own base for the other two. */
      const BASE = { modern: 13.5, minimal: 13.5, classic: 13.5, creative: 13, compact: 12.5 };
      expect(r.body).toBeCloseTo(BASE[tpl] * (15 / 13.5), 1);
    }
    /* Creative's oversized name is still the largest: templates keep their ratios. */
    expect(nameSizes.creative).toBeGreaterThan(nameSizes.classic);
    expect(nameSizes.classic).toBeGreaterThan(nameSizes.compact);
  });

  test('design customization does not disturb section ordering', async ({ page }) => {
    await openWithModernSample(page);
    await openPanel(page);
    await page.locator('#design-body-size').fill('16');
    await page.waitForTimeout(250);

    await page.locator('[data-drag-handle="projects"]').focus();
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(300);
    const order = await page.$$eval('#resume .res-section-title',
      els => els.map(e => e.textContent.trim()));
    console.log('order with a custom design:', JSON.stringify(order));
    expect(order).toEqual(['Summary', 'Experience', 'Education', 'Projects', 'Skills']);
  });
});

test.describe('preview overlay', () => {
  test('opens in the same window without navigating or downloading', async ({ page, context }) => {
    await openWithSample(page);
    const urlBefore = page.url();
    const pagesBefore = context.pages().length;
    const downloads = [];
    page.on('download', d => downloads.push(d.suggestedFilename()));

    await page.click('#btn-preview');
    await page.waitForTimeout(400);

    expect(page.url(), 'the preview must not navigate').toBe(urlBefore);
    expect(context.pages().length, 'the preview must not open a window').toBe(pagesBefore);
    expect(downloads, 'the preview must not download anything').toEqual([]);

    const s = await page.evaluate(() => {
      const sheet = document.getElementById('preview-resume');
      const r = sheet.getBoundingClientRect();
      return {
        open: !document.getElementById('preview-overlay').hasAttribute('hidden'),
        width: Math.round(r.width),
        sections: sheet.querySelectorAll('.res-section').length,
        name: (sheet.querySelector('.res-name') || {}).textContent,
        template: sheet.className
      };
    });
    console.log('overlay ->', JSON.stringify(s));
    expect(s.open).toBe(true);
    /* True A4 width, not the responsive zoom of the preview panel. */
    expect(s.width).toBe(794);
    expect(s.sections).toBe(5);
    expect(s.name).toBe('Sagar Chandpa');
    expect(s.template).toContain('template-');
  });

  test('reflects the selected template and the current edits', async ({ page }) => {
    await openWithSample(page);
    await page.selectOption('#template-select', 'creative');
    await page.waitForTimeout(200);
    await page.fill('input[data-path="personal.fullName"]', 'Preview Check');
    await page.waitForTimeout(400);

    await page.click('#btn-preview');
    await page.waitForTimeout(400);
    const s = await page.evaluate(() => {
      const sheet = document.getElementById('preview-resume');
      return { template: sheet.className, name: (sheet.querySelector('.res-name') || {}).textContent };
    });
    console.log('overlay reflects ->', JSON.stringify(s));
    expect(s.template).toContain('template-creative');
    expect(s.name).toBe('Preview Check');
  });

  test('closes with Esc, the close button and the backdrop', async ({ page }) => {
    await openWithSample(page);
    const isOpen = () => page.evaluate(() =>
      !document.getElementById('preview-overlay').hasAttribute('hidden'));

    /* Esc */
    await page.click('#btn-preview');
    await page.waitForTimeout(250);
    expect(await isOpen()).toBe(true);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    expect(await isOpen()).toBe(false);
    /* focus returns to the button that opened it */
    expect(await page.evaluate(() => document.activeElement.id)).toBe('btn-preview');

    /* the close button */
    await page.click('#btn-preview');
    await page.waitForTimeout(250);
    await page.click('.pov-close');
    await page.waitForTimeout(250);
    expect(await isOpen()).toBe(false);

    /* the backdrop */
    await page.click('#btn-preview');
    await page.waitForTimeout(250);
    await page.mouse.click(30, 450);
    await page.waitForTimeout(250);
    expect(await isOpen()).toBe(false);

    /* and the app is fully restored */
    expect(await page.evaluate(() => document.body.className)).toBe('');
  });

  test('printing with the overlay open still emits one resume', async ({ page }) => {
    await openWithSample(page);
    await page.click('#btn-preview');
    await page.waitForTimeout(300);
    await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({
      overlay: getComputedStyle(document.getElementById('preview-overlay')).display,
      sheets: Array.prototype.filter.call(document.querySelectorAll('.resume'),
        el => getComputedStyle(el).display !== 'none' &&
              !el.closest('.preview-overlay') &&
              el.getBoundingClientRect().height > 0).length
    }));
    console.log('print with overlay open ->', JSON.stringify(r));
    expect(r.overlay).toBe('none');
    expect(r.sheets).toBe(1);
  });
});

test.describe('scrolling', () => {
  const geo = (page) => page.evaluate(() => {
    const q = (sel) => document.querySelector(sel);
    const de = document.documentElement;
    const box = (el) => ({
      top: Math.round(el.getBoundingClientRect().top),
      scrollTop: el.scrollTop,
      scrollable: el.scrollHeight > el.clientHeight + 1,
      overflowY: getComputedStyle(el).overflowY
    });
    return {
      pageScrolls: de.scrollHeight > de.clientHeight + 1,
      form: box(q('.form-panel')),
      wrap: box(q('.paper-wrap')),
      resumeTop: Math.round(q('#resume').getBoundingClientRect().top),
      cardTop: Math.round(q('.card').getBoundingClientRect().top),
      windowY: window.scrollY
    };
  });

  test('the editor and the preview scroll independently', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openWithSample(page);

    let g = await geo(page);
    expect(g.pageScrolls, 'the page itself must not scroll on desktop').toBe(false);
    expect(g.form.scrollable, 'the editor panel should have its own scroll').toBe(true);

    /* Scroll the editor: the sheet must not move. */
    await page.evaluate(() => { document.querySelector('.form-panel').scrollTop = 600; });
    await page.waitForTimeout(250);
    const afterEditor = await geo(page);
    expect(afterEditor.form.scrollTop).toBeGreaterThan(500);
    expect(afterEditor.resumeTop, 'the preview moved when the editor scrolled')
      .toBe(g.resumeTop);
    expect(afterEditor.windowY).toBe(0);

    /* Scroll the preview: the editor must not move. */
    const beforeWrap = afterEditor;
    await page.evaluate(() => { document.querySelector('.paper-wrap').scrollTop = 400; });
    await page.waitForTimeout(250);
    const afterPreview = await geo(page);
    expect(afterPreview.wrap.scrollTop).toBeGreaterThan(300);
    expect(afterPreview.form.scrollTop, 'the editor moved when the preview scrolled')
      .toBe(beforeWrap.form.scrollTop);
    expect(afterPreview.cardTop, 'an editor card moved when the preview scrolled')
      .toBe(beforeWrap.cardTop);
  });

  test('cards are never squashed by the panel', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openWithSample(page);
    const heights = await page.$$eval('.form-panel > .card',
      els => els.map(e => Math.round(e.getBoundingClientRect().height)));
    /* Each card must be at least as tall as its own content. */
    const squashed = await page.$$eval('.form-panel > .card',
      els => els.filter(e => e.getBoundingClientRect().height + 2 < e.scrollHeight).length);
    expect(squashed, 'a card was compressed below its content height').toBe(0);
    expect(Math.min.apply(null, heights)).toBeGreaterThan(40);
  });

  test('long resumes scroll inside the preview', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loadLongResume(page, 6);
    const g = await geo(page);
    console.log('long resume -> wrap scrollable:', g.wrap.scrollable, '| page scrolls:', g.pageScrolls);
    expect(g.wrap.scrollable).toBe(true);
    expect(g.pageScrolls).toBe(false);

    await page.evaluate(() => { document.querySelector('.paper-wrap').scrollTop = 99999; });
    await page.waitForTimeout(250);
    const atEnd = await page.evaluate(() => {
      const w = document.querySelector('.paper-wrap');
      return { atEnd: w.scrollTop > 400, resumeBottom: Math.round(document.querySelector('#resume').getBoundingClientRect().bottom) };
    });
    console.log('scrolled to end ->', JSON.stringify(atEnd));
    expect(atEnd.atEnd).toBe(true);
  });

  test('textareas keep their own scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openWithSample(page);
    const r = await page.locator('textarea').first().evaluate((el) => {
      el.scrollTop = 40;
      return { sh: el.scrollHeight, ch: el.clientHeight, top: el.scrollTop,
               overflowY: getComputedStyle(el).overflowY };
    });
    console.log('textarea:', JSON.stringify(r));
    expect(r.overflowY).toBe('auto');
    expect(r.sh).toBeGreaterThan(r.ch + 1);
    expect(r.top).toBeGreaterThan(0);
    /* and the panel did not scroll with it */
    expect(await page.evaluate(() => document.querySelector('.form-panel').scrollTop)).toBe(0);
  });

  test('stacked layout hands scrolling back to the page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWithSample(page);
    const g = await geo(page);
    console.log('phone -> page scrolls:', g.pageScrolls,
                '| form overflow:', g.form.overflowY, '| wrap overflow:', g.wrap.overflowY);
    expect(g.pageScrolls, 'a phone must be able to scroll the page').toBe(true);
    expect(g.form.overflowY, 'no nested scroll trap on the editor').toBe('visible');
    expect(g.wrap.overflowY, 'no nested scroll trap on the preview').toBe('visible');
    /* nothing overflows sideways */
    const horiz = await page.evaluate(() =>
      document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    expect(horiz, 'horizontal page scroll on a phone').toBe(false);
  });

  test('the custom scrollbar is the one in force', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openWithSample(page);
    const r = await page.evaluate(() => {
      const q = (s) => document.querySelector(s);
      return {
        form: q('.form-panel').offsetWidth - q('.form-panel').clientWidth,
        wrap: q('.paper-wrap').offsetWidth - q('.paper-wrap').clientWidth,
        size: getComputedStyle(document.documentElement)
          .getPropertyValue('--scroll-size').trim()
      };
    });
    /* 10px is the custom width; a browser default would be 15-17px. */
    expect(r.size).toBe('10px');
    expect(r.form).toBe(10);
    expect(r.wrap).toBe(10);
  });
});

test.describe('print path', () => {
  test('@page is still A4 with no margins', async ({ page }) => {
    await openSamplePrint(page);
    const rules = await page.evaluate(() => {
      const found = [];
      for (const sheet of Array.from(document.styleSheets)) {
        let rules;
        try { rules = sheet.cssRules; } catch (e) { continue; }
        for (const rule of Array.from(rules)) {
          if (rule.cssText && rule.cssText.includes('@page')) found.push(rule.cssText);
        }
      }
      return found.join(' ');
    });
    /* The CSSOM normalises `size: A4` to lower case. */
    expect(rules).toMatch(/size:\s*a4/i);
    expect(rules).toMatch(/margin:\s*0/);
  });

  test('paper views never reach the printed sheet', async ({ page }) => {
    await openSamplePrint(page);
    /* The export guarantee: the print rules reset the paper tokens, and the
       exporter measures a clone with the screen-only view classes removed. */
    await page.click('[data-paper-view="night"]');
    await page.waitForTimeout(250);

    const measured = await page.evaluate(() => {
      const m = window.ResumeExport.core.build(document.getElementById('resume'));
      return { background: m.background };
    });
    expect(measured.background.toLowerCase()).toBe('#ffffff');
  });
});

async function openSamplePrint(page) {
  await openWithSample(page);
}

test.describe('header alignment', () => {
  const openWithModernSample = async (page) => {
    await openWithSample(page);
    await page.selectOption('#template-select', 'modern');
    await page.waitForTimeout(600);
  };

  /* The ink centre of an element's own text. A getBoundingClientRect on the
     element measures the full-width box, which sits at the same place whatever
     the alignment, so it proves nothing — the range is the real test. */
  const headerState = (page) => page.evaluate(() => {
    const ink = (el) => {
      if (!el) return null;
      const r = document.createRange();
      r.selectNodeContents(el);
      const b = r.getBoundingClientRect();
      return Math.round((b.left + b.width / 2) * 10) / 10;
    };
    const sheet = document.querySelector('#resume').getBoundingClientRect();
    const h = document.querySelector('.res-header');
    return {
      align: getComputedStyle(h).textAlign,
      cls: document.querySelector('#resume').className,
      nameCentre: ink(document.querySelector('.res-name')),
      roleCentre: ink(document.querySelector('.res-role')),
      contactCentre: ink(document.querySelector('.res-contact')),
      titleCentre: ink(document.querySelector('.res-section-title')),
      sheetCentre: Math.round((sheet.left + sheet.width / 2) * 10) / 10,
      pressed: Array.from(document.querySelectorAll('[data-header-align]'))
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => b.dataset.headerAlign)
    };
  });

  /* Idempotent on purpose: the panel is a <details>, so clicking the summary a
     second time closes it and the buttons never become visible. */
  const setAlign = async (page, value) => {
    await page.evaluate(() => {
      const card = document.querySelector('#design-card');
      if (card) card.open = true;
    });
    await page.locator(`[data-header-align="${value}"]`).click();
    await page.waitForTimeout(150);
  };

  test('the control is in the design panel and defaults to template alignment', async ({ page }) => {
    await openWithModernSample(page);
    await page.click('#design-card > summary');

    const buttons = page.locator('#design-card [data-header-align]');
    await expect(buttons).toHaveCount(2);
    await expect(page.locator('[data-header-align="template"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-header-align="center"]')).toHaveAttribute('aria-pressed', 'false');

    // Modern's template alignment is left, not centered.
    const before = await headerState(page);
    expect(before.align).toBe('start');
    expect(before.nameCentre).toBeLessThan(before.sheetCentre - 50);
    expect(before.cls).not.toContain('align-header-center');
  });

  test('switching to center centres the name, job title and contact line', async ({ page }) => {
    await openWithModernSample(page);
    const before = await headerState(page);
    await setAlign(page, 'center');
    const after = await headerState(page);

    expect(after.align).toBe('center');
    expect(after.cls).toContain('align-header-center');
    for (const key of ['nameCentre', 'roleCentre', 'contactCentre']) {
      expect(Math.abs(after[key] - after.sheetCentre)).toBeLessThan(1.5);
    }
    // and it really moved
    expect(after.nameCentre).toBeGreaterThan(before.nameCentre);
  });

  test('switching back to left restores the original layout exactly', async ({ page }) => {
    await openWithModernSample(page);
    const before = await headerState(page);
    await setAlign(page, 'center');
    await setAlign(page, 'template');
    const after = await headerState(page);

    expect(after.align).toBe(before.align);
    expect(after.nameCentre).toBe(before.nameCentre);
    expect(after.contactCentre).toBe(before.contactCentre);
    expect(after.cls).toBe(before.cls);
  });

  test('section headings and body content never move', async ({ page }) => {
    await openWithModernSample(page);
    const before = await headerState(page);
    await setAlign(page, 'center');
    const after = await headerState(page);

    // Header alignment never changes the section titles.
    expect(after.titleCentre).toBe(before.titleCentre);
    const body = await page.evaluate(() => {
      const el = document.querySelector('.res-bullets, .res-para, .res-skill-row');
      return el ? getComputedStyle(el).textAlign : 'none';
    });
    expect(body).not.toBe('center');
  });

  test('the choice survives a reload', async ({ page }) => {
    await openWithModernSample(page);
    await setAlign(page, 'center');

    // save() is debounced
    await expect.poll(async () => page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('resume-builder:data:v1') || '{}');
      return s.design && s.design.headerAlign;
    })).toBe('center');

    await page.reload();
    const after = await headerState(page);
    expect(after.align).toBe('center');
    expect(after.pressed).toEqual(['center']);
    expect(Math.abs(after.nameCentre - after.sheetCentre)).toBeLessThan(1.5);
  });

  test('works across all five templates', async ({ page }) => {
    await openWithModernSample(page);
    const templates = ['modern', 'minimal', 'classic', 'creative', 'compact'];
    const results = [];

    for (const template of templates) {
      await page.evaluate((tpl) => {
        const el = document.querySelector('#template-select');
        el.value = tpl;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, template);
      await page.waitForTimeout(150);

      await setAlign(page, 'template');
      const left = await headerState(page);
      await setAlign(page, 'center');
      const centred = await headerState(page);

      results.push({
        template,
        leftAlign: left.align,
        centredAlign: centred.align,
        nameOffCentre: centred.nameCentre - centred.sheetCentre,
        contactOffCentre: centred.contactCentre - centred.sheetCentre,
        titleUnmoved: centred.titleCentre === left.titleCentre
      });
    }

    for (const r of results) {
      expect(r.centredAlign, r.template).toBe('center');
      expect(Math.abs(r.nameOffCentre), r.template).toBeLessThan(1.5);
      expect(Math.abs(r.contactOffCentre), r.template).toBeLessThan(1.5);
      expect(r.titleUnmoved, r.template).toBe(true);
    }

    // Classic is the one template that centres on its own, so its template
    // state must still report centred; the other four must not.
    expect(results.find((r) => r.template === 'classic').leftAlign).toBe('center');
    for (const r of results.filter((r) => r.template !== 'classic')) {
      expect(r.leftAlign, r.template).toBe('start');
    }
  });

  test('a save written before the setting existed still loads', async ({ page }) => {
    await openWithModernSample(page);
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('resume-builder:data:v1'));
      delete s.design.headerAlign;
      localStorage.setItem('resume-builder:data:v1', JSON.stringify(s));
    });
    await page.reload();

    const after = await headerState(page);
    expect(after.pressed).toEqual(['template']);
    expect(after.align).toBe('start');
    await expect(page.locator('.res-name')).toHaveText(/./);
  });

  test('an unknown alignment value falls back to template alignment', async ({ page }) => {
    await openWithModernSample(page);
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('resume-builder:data:v1'));
      s.design.headerAlign = 'sideways';
      localStorage.setItem('resume-builder:data:v1', JSON.stringify(s));
    });
    await page.reload();

    const after = await headerState(page);
    expect(after.pressed).toEqual(['template']);
    expect(after.cls).not.toContain('align-header-center');
  });

  test('switching alignment never changes resume content', async ({ page }) => {
    await openWithModernSample(page);
    const read = () => page.evaluate(() =>
      JSON.stringify(JSON.parse(localStorage.getItem('resume-builder:data:v1'))));
    const before = await read();

    await setAlign(page, 'center');
    await expect.poll(read).not.toBe(before);
    await setAlign(page, 'template');
    await page.waitForTimeout(600);

    const strip = (json) => {
      const s = JSON.parse(json);
      if (s.design) delete s.design.headerAlign;
      return JSON.stringify(s);
    };
    expect(strip(await read())).toBe(strip(before));
  });

  test('Reset design returns the header to template alignment', async ({ page }) => {
    await openWithModernSample(page);
    await setAlign(page, 'center');
    await page.click('#design-reset');
    await page.waitForTimeout(200);

    const after = await headerState(page);
    expect(after.cls).not.toContain('align-header-center');
    await expect(page.locator('[data-header-align="template"]')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('photo and sidebar template', () => {
  test('blank photo controls and avatar default are safe and disabled', async ({ page }) => {
    await openBlank(page);

    await expect(page.locator('#photo-preview')).toBeHidden();
    await expect(page.locator('#photo-clear')).toBeHidden();
    await expect(page.locator('#photo-pick')).toHaveText('Add photo');
    await expect(page.locator('[data-avatar="off"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-avatar="off"]')).toBeDisabled();
    await expect(page.locator('[data-avatar="on"]')).toBeDisabled();
    await expect(page.locator('#resume .res-avatar')).toHaveCount(0);
  });

  test('sample Sidebar shows its WebP photo while the header-avatar setting is off', async ({ page }) => {
    await openWithSample(page);
    const photo = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).photo);

    expect(photo).toMatch(/^data:image\/webp;base64,/);
    await expect(page.locator('#photo-preview')).toBeVisible();
    await expect(page.locator('#photo-pick')).toHaveText('Change photo');
    await expect(page.locator('[data-avatar="off"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#resume .res-avatar')).toHaveCount(1); // Sidebar always shows the rail photo
  });

  test('avatar toggle renders and persists after reload', async ({ page }) => {
    await openWithSample(page);
    await page.selectOption('#template-select', 'modern');
    await page.waitForTimeout(200);
    await expect(page.locator('#resume .res-avatar')).toHaveCount(0);
    await page.evaluate(() => { document.querySelector('#design-card').open = true; });
    await page.locator('[data-avatar="on"]').click();
    await page.waitForTimeout(700);

    await expect(page.locator('#resume .res-avatar')).toHaveCount(1);
    await expect(page.locator('#resume .res-header')).toHaveClass(/has-avatar/);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#resume .res-avatar')).toHaveCount(1);
    await expect(page.locator('[data-avatar="on"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('removing a photo clears it and disables the avatar switch', async ({ page }) => {
    await openWithSample(page);
    await page.locator('#photo-clear').click();
    await page.waitForTimeout(700);

    const photo = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).photo);
    expect(photo).toBe('');
    await expect(page.locator('#photo-preview')).toBeHidden();
    await expect(page.locator('#photo-clear')).toBeHidden();
    await expect(page.locator('[data-avatar="on"]')).toBeDisabled();
    await expect(page.locator('#resume .res-avatar')).toHaveCount(0);
  });

  test('upload downsizes an image to at most 512 pixels and stores WebP', async ({ page }) => {
    await openBlank(page);
    const base64 = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 400;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createLinearGradient(0, 0, 600, 400);
      gradient.addColorStop(0, '#2563eb');
      gradient.addColorStop(1, '#f97316');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 600, 400);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await page.locator('#photo-file').setInputFiles({
      name: 'test-photo.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64')
    });
    await page.waitForTimeout(700);

    const result = await page.evaluate(() => new Promise((resolve) => {
      const photo = JSON.parse(localStorage.getItem('resume-builder:data:v1')).photo;
      const image = new Image();
      image.onload = () => resolve({ url: photo.slice(0, 24), width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => resolve({ url: 'BROKEN', width: 0, height: 0 });
      image.src = photo;
    }));
    expect(result.url.startsWith('data:image/webp;base64,')).toBe(true);
    expect(result.width).toBeGreaterThan(0);
    expect(result.height).toBeGreaterThan(0);
    expect(Math.max(result.width, result.height)).toBeLessThanOrEqual(512);
    await expect(page.locator('#photo-preview')).toBeVisible();
  });

  test('invalid persisted photo and avatar values normalize safely', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => {
      const key = 'resume-builder:data:v1';
      const state = JSON.parse(localStorage.getItem(key));
      state.photo = 'javascript:alert(1)';
      state.template = 'not-a-template';
      state.design.showAvatar = 'yes';
      localStorage.setItem(key, JSON.stringify(state));
    });
    await page.reload({ waitUntil: 'networkidle' });

    await expect(page.locator('#template-select')).toHaveValue('classic');
    await expect(page.locator('#photo-preview')).toBeHidden();
    await expect(page.locator('[data-avatar="off"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-avatar="on"]')).toBeDisabled();
    await expect(page.locator('#resume .res-avatar')).toHaveCount(0);
  });

  test('photo limit rejects an oversized persisted data URL', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => {
      const key = 'resume-builder:data:v1';
      const state = JSON.parse(localStorage.getItem(key));
      state.photo = 'data:image/png;base64,' + 'A'.repeat(1200000);
      localStorage.setItem(key, JSON.stringify(state));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#photo-preview')).toBeHidden();
    const photo = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('resume-builder:data:v1')).photo);
    expect(photo).toContain('data:image/png;base64,');
    expect(photo.length).toBeGreaterThan(1200000);
  });

  test('Sidebar is available in the gallery and select', async ({ page }) => {
    await openBlank(page);
    await expect(page.locator('[data-template-pick]')).toHaveCount(6);
    await expect(page.locator('[data-template-pick="sidebar"]')).toBeAttached();
    await expect(page.locator('#template-select option[value="sidebar"]')).toHaveCount(1);
  });

  test('sidebar keeps its fixed section split and places the photo in the rail', async ({ page }) => {
    await openWithSample(page);
    await page.click('.tp-head');
    await page.locator('[data-template-pick="sidebar"]').click();
    await page.waitForTimeout(700);

    const columns = await page.evaluate(() => {
      const rail = document.querySelector('#resume .res-rail');
      const main = document.querySelector('#resume .res-main-col');
      return {
        rail: [...rail.querySelectorAll('.res-section-title')].map((el) => el.textContent.trim()),
        main: [...main.querySelectorAll('.res-section-title')].map((el) => el.textContent.trim()),
        header: !!rail.querySelector('.res-header'),
        photo: rail.querySelectorAll('.res-avatar').length
      };
    });
    expect(columns.rail).toEqual(['Education', 'Skills']);
    expect(columns.main).toEqual(['Summary', 'Experience', 'Projects']);
    expect(columns.header).toBe(true);
    expect(columns.photo).toBe(1); // the sidebar always shows its rail photo
  });

  test('sidebar respects section order within each fixed column', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => {
      const key = 'resume-builder:data:v1';
      const state = JSON.parse(localStorage.getItem(key));
      state.sectionOrder = ['projects', 'skills', 'summary', 'experience', 'education'];
      localStorage.setItem(key, JSON.stringify(state));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.click('.tp-head');
    await page.locator('[data-template-pick="sidebar"]').click();
    await page.waitForTimeout(700);

    const order = await page.evaluate(() => ({
      rail: [...document.querySelectorAll('#resume .res-rail .res-section-title')].map((el) => el.textContent.trim()),
      main: [...document.querySelectorAll('#resume .res-main-col .res-section-title')].map((el) => el.textContent.trim())
    }));
    expect(order.rail).toEqual(['Skills', 'Education']);
    expect(order.main).toEqual(['Projects', 'Summary', 'Experience']);
  });

  test('hidden sidebar section is omitted from its column', async ({ page }) => {
    await openWithSample(page);
    await page.evaluate(() => {
      const key = 'resume-builder:data:v1';
      const state = JSON.parse(localStorage.getItem(key));
      state.template = 'sidebar';
      state.sectionHidden = ['skills'];
      localStorage.setItem(key, JSON.stringify(state));
    });
    await page.reload({ waitUntil: 'networkidle' });
    const rail = await page.locator('#resume .res-rail .res-section-title').allTextContents();
    expect(rail.map((title) => title.trim())).toEqual(['Education']);
    await expect(page.locator('#resume .res-main-col .res-section-title')).toHaveCount(3);
  });
});

