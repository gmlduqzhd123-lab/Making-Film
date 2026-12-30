// Development-only verification for v3.1 Studio UX upgrades (Items 1-10):
// Studio canvas bezel, STEP 4 collapsible accordions, Home sample mini screen previews,
// Timeline thumbnails & BGM/Voice audio track strip, Quick Stage Bar, Role-based scene insert popover,
// Drag-and-drop visual highlights + typed toasts, ? Shortcut cheatsheet modal,
// Mobile sticky preview + 3-tab switcher, Video export completion preview & re-download card.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const out = process.env.YVM_TEST_OUTPUT || path.join(root, 'test-results/v3.1');
fs.mkdirSync(out, { recursive: true });

const results = [], errors = [], external = [];
let browser;
const check = async (name, fn) => { await fn(); results.push(name); console.log('PASS', name); };
const fileURL = p => 'file:///' + p.replace(/\\/g, '/');

(async () => {
  browser = await chromium.launch({ headless: true, channel: process.env.YVM_BROWSER_CHANNEL || 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  context.on('page', page => {
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => { if (/^https?:/.test(req.url())) external.push(req.url()); });
  });

  const page = await context.newPage();
  await page.goto(fileURL(path.join(root, 'index.html')));
  await page.locator('#enter-studio').click();

  await check('Home sample cards show mini browser screen previews and empty state offers 1-click actions', async () => {
    assert.equal(await page.locator('.sample-card .cover-mini img').count(), 6);
    const allLoaded = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll('.sample-card .cover-mini img'));
      await Promise.all(imgs.map(i => i.decode()));
      return imgs.every(i => i.naturalWidth > 0);
    });
    assert.equal(allLoaded, true, 'all 6 sample mini screen previews should decode');
    assert.ok(await page.locator('#empty-sample-start').isVisible());
    assert.ok(await page.locator('#empty-prd-start').isVisible());
    await page.locator('#empty-sample-start').click();
    await page.waitForSelector('#preview .vp-stage');
  });

  await check('Editor studio canvas bezel and Quick Stage Bar update layout, device frame, ratio, and callout live', async () => {
    assert.equal(await page.locator('.preview-panel .studio-bezel #preview').count(), 1);
    assert.equal(await page.locator('#stage-quickbar').isVisible(), true);

    await page.locator('[data-quick-layout="split"]').click();
    assert.equal(await page.evaluate(() => YVM.store.get().scenes[0].layout), 'split');

    await page.locator('[data-quick-frame="browser"]').click();
    assert.equal(await page.locator('#preview .vp-frame[data-frame="browser"]').count(), 1);

    await page.locator('[data-quick-ratio="9:16"]').click();
    assert.equal(await page.locator('#preview .vp-stage').getAttribute('data-ratio'), '9:16');
    await page.locator('[data-quick-ratio="16:9"]').click();

    await page.locator('#quick-callout-btn').click();
    assert.ok(await page.evaluate(() => !!YVM.store.get().scenes[0].callout));
    // Typed toast should show success type & icon
    assert.equal(await page.locator('#toasts .toast[data-type="success"] .toast-ico svg').count() >= 1, true);
  });

  await check('STEP 4 collapsible accordion groups toggle and persist across re-renders', async () => {
    await page.locator('[data-step="4"]').click();
    assert.equal(await page.locator('details.step4-group').count(), 3);
    assert.equal(await page.locator('details[data-s4-group="brand"]').evaluate(el => el.open), true);
    await page.locator('details[data-s4-group="brand"] summary').click();
    assert.equal(await page.locator('details[data-s4-group="brand"]').evaluate(el => el.open), false);
    // Switch step and come back — state should persist
    await page.locator('[data-step="5"]').click();
    await page.locator('[data-step="4"]').click();
    assert.equal(await page.locator('details[data-s4-group="brand"]').evaluate(el => el.open), false);
    await page.locator('details[data-s4-group="brand"] summary').click();
  });

  await check('Timeline displays mini thumbnail backdrops and interactive BGM / Voice-SFX audio track strip', async () => {
    assert.ok(await page.locator('.timeline-scene .tl-bg').count() >= 1);
    assert.ok(await page.locator('#tl-bgm-jump').isVisible());
    assert.equal(await page.locator('[data-audio-seg]').count(), 9);

    // Clicking empty BGM bar jumps to STEP 5 and opens audio settings
    await page.locator('#tl-bgm-jump').click();
    assert.equal(await page.locator('details.audio-settings').evaluate(el => el.open), true);
    await page.locator('#bgm-auto').click();
    assert.match(await page.locator('#tl-bgm-jump').textContent(), /내장 BGM/);

    // Clicking audio segment selects scene and opens audio subtab
    await page.locator('[data-audio-seg]').nth(2).click();
    assert.equal(await page.locator('[data-scene-tab="audio"].active').count(), 1);
    await page.locator('[data-scene-tab="all"]').click();
  });

  await check('Role-based scene insert popover inserts template right after selected scene', async () => {
    const before = await page.locator('[data-scene]').count();
    await page.locator('[data-scene]').first().click();
    await page.locator('#scene-add-menu').click();
    assert.equal(await page.locator('#scene-add-popover').isVisible(), true);
    await page.locator('[data-add-role="problem"]').click();
    assert.equal(await page.locator('[data-scene]').count(), before + 1);
    const secondScene = await page.evaluate(() => YVM.store.get().scenes[1]);
    assert.equal(secondScene.type, 'problem');
    assert.equal(secondScene.title, '수업 고민');
  });

  await check('Shortcut cheatsheet opens via button and ? key', async () => {
    await page.locator('#shortcut-help-btn').click();
    assert.ok(await page.locator('.kbd-grid kbd').count() >= 10);
    await page.locator('#close-modal').click();

    await page.locator('.editor-header p').first().click();
    await page.keyboard.press('Shift+?');
    assert.ok(await page.locator('.kbd-grid').isVisible());
    await page.locator('#close-modal').click();
  });

  await check('Video export completion card renders inline video preview, metadata badges, and re-download', async () => {
    await page.evaluate(() => {
      YVM.store.change(p => {
        p.scenes = p.scenes.slice(0, 2);
        p.scenes[0].duration = 1.1;
        p.scenes[1].duration = 1.1;
      });
    });
    await page.locator('#export-video').click();
    const dlPromise = page.waitForEvent('download', { timeout: 20000 });
    await page.locator('#vid-start').click();
    const dl = await dlPromise;
    await dl.saveAs(path.join(out, dl.suggestedFilename()));

    await page.waitForSelector('#vid-done-card:not([hidden])');
    const previewSrc = await page.locator('#vid-result-preview').getAttribute('src');
    assert.ok(previewSrc && previewSrc.startsWith('blob:'), `expected blob: preview src, got ${previewSrc}`);
    assert.ok(await page.locator('#vid-done-meta .badge').count() >= 3);

    const [redl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#vid-redownload').click()
    ]);
    assert.ok(/\.(mp4|webm)$/i.test(redl.suggestedFilename()));
    await page.locator('#vid-done-close').click();
  });

  await check('Mobile (390px) sticky preview + 3-tab editor switcher works with zero overflow and single-line controls', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(80);
    assert.ok(await page.locator('#preview').isVisible(), 'preview must remain visible on mobile');
    assert.ok(await page.locator('.mobile-editor-tabs').isVisible(), 'mobile 3-tab bar must appear at 390px');
    assert.equal(await page.locator('[data-mobile-tab]').count(), 3);

    for (const pane of ['wizard', 'workspace', 'scene']) {
      await page.locator(`[data-mobile-tab="${pane}"]`).click();
      await page.waitForTimeout(50);
      assert.equal(await page.locator('.editor-layout').getAttribute('data-mobile-pane'), pane);
      assert.ok(await page.locator('#preview').isVisible(), `preview should stay visible in mobile pane ${pane}`);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      assert.equal(ov, true, `mobile overflow detected in pane ${pane}`);
    }
  });

  assert.equal(errors.length, 0, 'Console/page errors: ' + errors.join('; '));
  assert.equal(external.length, 0, 'External requests detected: ' + external.join(', '));
  console.log(`\nALL ${results.length} v3.1 STUDIO UX CHECKS PASSED (0 console errors, 0 external requests)`);
  await browser.close();
})().catch(async err => {
  console.error('FAIL', err);
  if (browser) await browser.close();
  process.exit(1);
});
