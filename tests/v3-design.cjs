// Development-only verification for v3.0 Tracks 1-3 (typography, SVG icons, device frames,
// 8 theme backdrops, focus mode, right-panel filters, 0KB BGM pack, 9-point focus, cover PNG,
// watermark/logo, batch script modal, print storyboard, default style preset, responsive checks).
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const out = process.env.YVM_TEST_OUTPUT || path.join(root, 'test-results/v3');
fs.mkdirSync(out, { recursive: true });

const results = [], errors = [], external = [];
let browser;
const check = async (name, fn) => { await fn(); results.push(name); console.log('PASS', name); };
const fileURL = p => 'file:///' + p.replace(/\\/g, '/');

// Minimal valid 1x1 PNG buffer (blue pixel)
const SAMPLE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const SAMPLE_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="20" fill="#3867f4"/><text x="48" y="60" font-size="36" text-anchor="middle" fill="#fff">Y</text></svg>',
  'utf8'
);

(async () => {
  await check('sw.js v3 precaches icons.js and all listed assets exist on disk', async () => {
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    assert.match(sw, /making-film-v[3-9]/, 'sw.js should use making-film-v3 or newer cache version');
    const block = sw.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/)?.[1] || '';
    const entries = Array.from(block.matchAll(/'([^']+)'/g), m => m[1]);
    assert.ok(entries.includes('./js/modules/icons.js'), 'sw.js APP_SHELL must include ./js/modules/icons.js');
    for (const rel of entries) {
      if (rel === './') continue;
      const full = path.join(root, rel.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(full), `missing precache file: ${rel}`);
    }
  });

  browser = await chromium.launch({ headless: true, channel: process.env.YVM_BROWSER_CHANNEL || 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  context.on('page', page => {
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => { if (/^https?:/.test(req.url())) external.push(req.url()); });
  });

  const page = await context.newPage();
  await page.goto(fileURL(path.join(root, 'index.html')));

  await check('3-way onboarding modal and refined SVG topbar hierarchy work cleanly', async () => {
    await page.locator('#enter-studio').click();
    await page.locator('#help').click();
    assert.ok(await page.locator('#help-sample').isVisible(), 'onboarding should offer #help-sample');
    assert.ok(await page.locator('#help-prd').isVisible(), 'onboarding should offer #help-prd');
    assert.ok(await page.locator('#help-new').isVisible(), 'onboarding should offer #help-new');
    await page.locator('#close-modal').click();

    const topbarInfo = await page.evaluate(() => ({
      themeSvg: !!document.querySelector('#theme-toggle svg'),
      helpSvg: !!document.querySelector('#help svg'),
      installSvg: !!document.querySelector('[data-ys-install] svg'),
      installIsPrimary: !!document.querySelector('[data-ys-install].primary')
    }));
    assert.equal(topbarInfo.themeSvg, true, '#theme-toggle should render inline SVG');
    assert.equal(topbarInfo.helpSvg, true, '#help should render inline SVG');
    assert.equal(topbarInfo.installSvg, true, '[data-ys-install] should render inline SVG');
    assert.equal(topbarInfo.installIsPrimary, false, 'topbar install button should not carry .primary class');
  });

  await check('Home sample filter chips and per-sample live preview modal work', async () => {
    assert.equal(await page.locator('[data-sample]').count(), 6);
    await page.locator('[data-sample-filter="edu"]').click();
    const eduCount = await page.locator('[data-sample]').count();
    assert.ok(eduCount >= 2 && eduCount < 6, `expected filtered edu samples, got ${eduCount}`);
    await page.locator('[data-sample-filter="play"]').click();
    const playCount = await page.locator('[data-sample]').count();
    assert.ok(playCount >= 2 && playCount < 6, `expected filtered play samples, got ${playCount}`);
    await page.locator('[data-sample-filter="all"]').click();
    assert.equal(await page.locator('[data-sample]').count(), 6);

    await page.locator('[data-sample-preview]').first().click();
    await page.waitForSelector('#hero-demo-player .vp-stage');
    assert.ok(await page.locator('#hero-demo-player .vp-controls svg').count() >= 3, 'player controls should render SVG icons');
    await page.locator('#hero-open-editor').click();
    await page.waitForSelector('#preview .vp-stage');
  });

  await check('Focus mode, inline header title, right-panel 4-pill filter, and click-to-focus work', async () => {
    // Inline title edit syncs to store and STEP 1
    await page.locator('#inline-project-title').fill('엽쌤 v3 테스트 앱');
    const storeTitle = await page.evaluate(() => YVM.store.get().title);
    assert.equal(storeTitle, '엽쌤 v3 테스트 앱');

    // Focus mode collapses left wizard
    assert.equal(await page.locator('.editor-layout.focus-mode').count(), 0);
    await page.locator('#focus-mode-toggle').click();
    assert.equal(await page.locator('.editor-layout.focus-mode').count(), 1);
    await page.locator('#focus-mode-toggle').click();
    assert.equal(await page.locator('.editor-layout.focus-mode').count(), 0);

    // Right-panel 4-pill filter
    await page.locator('[data-scene-tab="visual"]').click();
    assert.equal(await page.locator('[data-scene-section="content"]').isHidden(), true);
    assert.equal(await page.locator('[data-scene-section="visual"]').isHidden(), false);
    assert.equal(await page.locator('[data-scene-section="audio"]').isHidden(), true);

    // Preview click-to-focus switches back to content and focuses caption / narration
    await page.locator('#preview .vp-caption').click({ force: true });
    const focusedCaption = await page.evaluate(() => document.activeElement?.dataset?.sceneField || '');
    assert.equal(focusedCaption, 'caption', 'clicking .vp-caption should focus caption textarea');

    await page.locator('#preview .vp-subtitle').click({ force: true });
    const focusedNarration = await page.evaluate(() => document.activeElement?.dataset?.sceneField || '');
    assert.equal(focusedNarration, 'narration', 'clicking .vp-subtitle should focus narration textarea');

    await page.locator('[data-scene-tab="all"]').click();
    assert.equal(await page.locator('[data-scene-section="visual"]').isHidden(), false);
    assert.equal(await page.locator('[data-scene-section="audio"]').isHidden(), false);
  });

  await check('5 Korean font presets, 8 theme backdrops, device mockup frames, 9-point focus, watermark, logo, progress bar', async () => {
    // Device mockup frame & 9-point focus
    await page.locator('[data-scene-field="deviceFrame"]').selectOption('browser');
    assert.equal(await page.locator('#preview .vp-frame[data-frame="browser"]').count(), 1);
    assert.equal(await page.locator('#preview .vp-frame-bar').count(), 1);

    await page.locator('[data-image-pos="0% 0%"]').click();
    const bgPos = await page.evaluate(() => document.querySelector('#preview .vp-image')?.style.backgroundPosition || '');
    assert.ok(bgPos.startsWith('0%'), `expected backgroundPosition to start with 0%, got "${bgPos}"`);

    // Quick scene image upload & STEP 3 image usage badges
    const quickImgPath = path.join(out, 'quick-shot.png');
    fs.writeFileSync(quickImgPath, SAMPLE_PNG);
    const beforeImgs = await page.evaluate(() => YVM.store.get().images.length);
    await page.setInputFiles('#scene-quick-image', quickImgPath);
    await page.waitForFunction(n => YVM.store.get().images.length === n + 1, beforeImgs);
    await page.locator('[data-step="3"]').click();
    assert.ok(await page.locator('.asset-usage').count() >= 1, 'STEP 3 should show .asset-usage badges');
    const usageTexts = await page.locator('.asset-usage').allTextContents();
    assert.ok(usageTexts.some(t => t.includes('장면 1')), `expected 장면 1 usage badge, got ${usageTexts.join(', ')}`);

    // STEP 4: 5 font presets, watermark, logo, progress bar, 8 theme styles
    await page.locator('[data-step="4"]').click();
    assert.equal(await page.locator('[data-font-style]').count(), 5);
    for (const fontId of ['editorial', 'playful', 'impact', 'code', 'modern']) {
      await page.locator(`[data-font-style="${fontId}"]`).click();
      const stageFont = await page.locator('#preview .vp-stage').getAttribute('data-font');
      assert.equal(stageFont, fontId);
    }
    await page.locator('[data-font-style="editorial"]').click();

    await page.locator('[data-project="watermark"]').fill('행복초 엽쌤 제작');
    assert.equal((await page.locator('#preview .vp-watermark').textContent()).trim(), '행복초 엽쌤 제작');

    const logoPath = path.join(out, 'brand-logo.svg');
    fs.writeFileSync(logoPath, SAMPLE_SVG);
    await page.setInputFiles('#logo-file', logoPath);
    await page.waitForSelector('#preview .vp-brand-logo');

    assert.equal(await page.locator('#preview .vp-progress').isVisible(), true);
    await page.locator('#progress-bar-toggle').uncheck();
    assert.equal(await page.locator('#preview .vp-progress').isHidden(), true);
    await page.locator('#progress-bar-toggle').check();
    assert.equal(await page.locator('#preview .vp-progress').isVisible(), true);

    // Verify all 8 theme backdrop styles apply cleanly
    const styles = ['Adventure', 'Emotional', 'Modern Education', 'Game', 'Cinematic', 'Traditional Korea', 'Retro', 'Minimal'];
    for (const st of styles) {
      await page.locator(`[data-style="${st}"]`).click();
      const attr = await page.locator('#preview .vp-stage').getAttribute('data-theme-style');
      assert.equal(attr, st);
    }
    await page.locator('[data-style="Modern Education"]').click();

    // Timeline role colors & media dots
    await page.locator('#callout-toggle').click();
    assert.ok(await page.locator('.timeline-scene[data-role="hook"]').count() >= 1);
    assert.ok(await page.locator('.timeline-scene .tl-dots i.c').count() >= 1);
  });

  await check('0KB 5-track BGM pack builds valid WAV loops and auto-recommend attaches cleanly', async () => {
    const bgmInfo = await page.evaluate(() => {
      return YVM.bgmPresets.map(pr => {
        const res = YVM.buildBgmPreset(pr.id);
        const raw = atob(res.src.split(',')[1]);
        return { id: pr.id, name: res.name, riff: raw.slice(0, 4), wave: raw.slice(8, 12), bytes: raw.length };
      });
    });
    assert.equal(bgmInfo.length, 5);
    for (const track of bgmInfo) {
      assert.equal(track.riff, 'RIFF', `BGM ${track.id} missing RIFF header`);
      assert.equal(track.wave, 'WAVE', `BGM ${track.id} missing WAVE header`);
      assert.ok(track.bytes > 80000, `BGM ${track.id} unexpectedly small: ${track.bytes} bytes`);
    }

    await page.locator('[data-step="5"]').click();
    await page.locator('details.audio-settings summary').click();
    await page.locator('#bgm-auto').click();
    const bgmPreset = await page.evaluate(() => YVM.store.get().bgm?.preset || '');
    assert.ok(bgmPreset, 'bgm-auto should attach a built-in BGM preset');
  });

  await check('Cover thumbnail PNG export produces valid 1280x720 PNG', async () => {
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#export-thumbnail').click()
    ]);
    const pngPath = path.join(out, dl.suggestedFilename());
    await dl.saveAs(pngPath);
    const buf = fs.readFileSync(pngPath);
    assert.ok(buf.length > 4000, `thumbnail PNG too small: ${buf.length} bytes`);
    assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], 'invalid PNG magic bytes');
    const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20);
    assert.equal(width, 1280, `expected 1280px width, got ${width}`);
    assert.equal(height, 720, `expected 720px height, got ${height}`);
  });

  await check('Batch script modal, printable storyboard, and default style preset work', async () => {
    // Batch script modal
    await page.locator('#batch-script-edit').click();
    await page.waitForSelector('.batch-table [data-batch-idx="0"]');
    await page.locator('[data-batch-idx="0"] [data-bf="caption"]').fill('일괄 수정된 첫 장면 문구');
    await page.locator('[data-batch-idx="1"] [data-bf="narration"]').fill('일괄 수정된 두 번째 내레이션입니다.');
    await page.locator('#batch-save').click();
    const updated = await page.evaluate(() => ({
      c0: YVM.store.get().scenes[0].caption,
      n1: YVM.store.get().scenes[1].narration
    }));
    assert.equal(updated.c0, '일괄 수정된 첫 장면 문구');
    assert.equal(updated.n1, '일괄 수정된 두 번째 내레이션입니다.');

    // Print storyboard (mock window.print)
    await page.evaluate(() => { window.__printCalled = 0; window.print = () => { window.__printCalled++; }; });
    await page.locator('#print-storyboard-btn').click();
    const printState = await page.evaluate(() => ({
      called: window.__printCalled,
      cards: document.querySelectorAll('#print-storyboard .print-card').length,
      scenes: YVM.store.get().scenes.length
    }));
    assert.equal(printState.called, 1);
    assert.equal(printState.cards, printState.scenes);

    // Save & clear default style preset
    await page.locator('[data-step="4"]').click();
    await page.locator('#save-default-preset').click();
    const presetCheck = await page.evaluate(() => {
      const f = YVM.store.fresh();
      return { has: YVM.store.hasDefaultPreset(), fontStyle: f.fontStyle, style: f.style, watermark: f.watermark };
    });
    assert.equal(presetCheck.has, true);
    assert.equal(presetCheck.fontStyle, 'editorial');
    assert.equal(presetCheck.style, 'Modern Education');
    assert.equal(presetCheck.watermark, '행복초 엽쌤 제작');

    await page.locator('#clear-default-preset').click();
    const afterClear = await page.evaluate(() => ({
      has: YVM.store.hasDefaultPreset(),
      watermark: YVM.store.fresh().watermark,
      fontStyle: YVM.store.fresh().fontStyle
    }));
    assert.equal(afterClear.has, false);
    assert.equal(afterClear.watermark, '');
    assert.equal(afterClear.fontStyle, 'modern');
  });

  await check('Standalone HTML and ZIP preserve v3 aesthetics, brand logo, and validate cleanly', async () => {
    // Export standalone HTML and verify in fresh page
    await page.locator('[data-export="video.html"]').click();
    const [htmlDl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#quality-export').click()
    ]);
    const htmlPath = path.join(out, 'v3-video.html');
    await htmlDl.saveAs(htmlPath);
    const soloPage = await context.newPage();
    await soloPage.goto(fileURL(htmlPath));
    await soloPage.waitForSelector('.vp-stage');
    const soloState = await soloPage.evaluate(() => ({
      font: document.querySelector('.vp-stage')?.getAttribute('data-font'),
      themeStyle: document.querySelector('.vp-stage')?.getAttribute('data-theme-style'),
      frame: document.querySelector('.vp-frame')?.getAttribute('data-frame'),
      watermark: document.querySelector('.vp-watermark')?.textContent?.trim(),
      hasLogo: !!document.querySelector('.vp-brand-logo') && !document.querySelector('.vp-brand-logo').hidden,
      hasProgress: !!document.querySelector('.vp-progress') && !document.querySelector('.vp-progress').hidden
    }));
    assert.equal(soloState.font, 'editorial');
    assert.equal(soloState.themeStyle, 'Modern Education');
    assert.equal(soloState.frame, 'browser');
    assert.equal(soloState.watermark, '행복초 엽쌤 제작');
    assert.equal(soloState.hasLogo, true);
    assert.equal(soloState.hasProgress, true);
    await soloPage.close();

    // Verify ZIP packaging includes assets/images/brand-logo.svg and validateProject round-trip
    const zipCheck = await page.evaluate(async () => {
      const proj = YVM.clone(YVM.store.get());
      const validated = YVM.validateProject(proj);
      const blob = await YVM.package(proj);
      const text = await blob.text();
      return {
        fontStyle: validated.fontStyle,
        watermark: validated.watermark,
        deviceFrame: validated.scenes[0].deviceFrame,
        imagePos: validated.scenes[0].imagePos,
        hasLogoInZip: text.includes('assets/images/brand-logo.svg')
      };
    });
    assert.equal(zipCheck.fontStyle, 'editorial');
    assert.equal(zipCheck.watermark, '행복초 엽쌤 제작');
    assert.equal(zipCheck.deviceFrame, 'browser');
    assert.equal(zipCheck.imagePos, '0% 0%');
    assert.equal(zipCheck.hasLogoInZip, true, 'ZIP must package brand logo under assets/images/brand-logo.svg');
  });

  await check('Zero horizontal overflow across 1440/1280/1024/768/390 in Editor & Home (Light & Dark)', async () => {
    const widths = [1440, 1280, 1024, 768, 390];
    for (const dark of [false, true]) {
      const isDark = await page.evaluate(() => document.documentElement.dataset.theme === 'dark');
      if (isDark !== dark) await page.locator('#theme-toggle').click();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(60);
        const ov = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth
        }));
        assert.ok(ov.scrollW <= ov.innerW + 1, `Editor overflow (${dark ? 'dark' : 'light'}) at ${width}px: ${ov.scrollW} > ${ov.innerW}`);
      }
    }
    // Check Home at 1440 and 390
    await page.locator('.brand').click();
    await page.waitForSelector('.hero');
    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(60);
      const ov = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth
      }));
      assert.ok(ov.scrollW <= ov.innerW + 1, `Home overflow at ${width}px: ${ov.scrollW} > ${ov.innerW}`);
    }
  });

  assert.equal(errors.length, 0, 'Console/page errors: ' + errors.join('; '));
  assert.equal(external.length, 0, 'External requests detected: ' + external.join(', '));
  console.log(`\nALL ${results.length} v3.0 CHECKS PASSED (0 console errors, 0 external requests)`);
  await browser.close();
})().catch(async err => {
  console.error('FAIL', err);
  if (browser) await browser.close();
  process.exit(1);
});
