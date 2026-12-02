/* ==========================================================================
   tests/regression.spec.js — existing functionality must be untouched
   --------------------------------------------------------------------------
   The export work added scripts, markup and CSS. These tests prove the
   editor, the templates, the paper views, the theme, the JSON backup and the
   print path all still behave exactly as before.
   ========================================================================== */
const { test, expect } = require('@playwright/test');
const { openWithSample, openBlank } = require('./helpers');

test.describe('editor', () => {
  test('loads the sample resume into the preview', async ({ page }) => {
    await openWithSample(page);
    await expect(page.locator('#resume .res-name')).toHaveText('Sagar Chandpa');
    await expect(page.locator('#resume .res-role')).toHaveText('Web Designer / Front-End Developer');
  });

  test('typing in a field updates the preview', async ({ page }) => {
    await openWithSample(page);
    await page.fill('input[data-path="personal.fullName"]', 'Test Person');
    await page.waitForTimeout(300);
    await expect(page.locator('#resume .res-name')).toHaveText('Test Person');
  });

  test('switching templates changes the preview class', async ({ page }) => {
    await openWithSample(page);
    for (const template of ['classic', 'modern', 'compact']) {
      await page.selectOption('#template-select', template);
      await page.waitForTimeout(200);
      await expect(page.locator('#resume')).toHaveClass(new RegExp('template-' + template));
    }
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
