// Development-only verification for v3.2 Mobile UX upgrades (Items 1-8):
// 9:16 & 1:1 preview height cap + collapsible preview toggle + landscape unsticky,
// 360px topbar zero-overlap + untruncated player time, iOS 16px inputs,
// touch-safe drag (touch-action: none) + ±0.5s duration stepper,
// bottom-fixed 3-tab mobile navigation + viewport-fit=cover safe area,
// zero-clipping 4-button #mobile-quickbar, expanded >= 36-42px touch targets,
// coarse-pointer adaptive copy + MediaRecorder fallback export card.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');

const results = [], errors = [], external = [];
let browser;
const check = async (name, fn) => { await fn(); results.push(name); console.log('PASS', name); };
const fileURL = p => 'file:///' + p.replace(/\\/g, '/');

(async () => {
  await check('Static manifest/SW hygiene: viewport-fit=cover and sw.js cache v3.3', async () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    assert.ok(html.includes('viewport-fit=cover'), 'index.html viewport meta must include viewport-fit=cover');
    assert.match(sw, /making-film-v(3\.[3-9]|[4-9]\.\d+)/, 'sw.js should use cache version >= making-film-v3.3');
  });

  browser = await chromium.launch({ headless: true, channel: process.env.YVM_BROWSER_CHANNEL || 'chrome' });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    acceptDownloads: true
  });
  context.on('page', page => {
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => { if (/^https?:/.test(req.url())) external.push(req.url()); });
  });

  const page = await context.newPage();
  await page.goto(fileURL(path.join(root, 'index.html')));

  await check('Touch device onboarding modal displays touch-only tips and hides desktop-only shortcuts', async () => {
    await page.locator('#enter-studio').click();
    await page.locator('#help').click();
    await page.waitForSelector('#modal[open]');
    const touchCount = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#modal .touch-only')).filter(el => getComputedStyle(el).display !== 'none').length
    );
    const desktopVisible = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#modal .desktop-only')).filter(el => getComputedStyle(el).display !== 'none').length
    );
    assert.ok(touchCount >= 1, 'touch-only guidance should be visible on coarse pointer mobile');
    assert.equal(desktopVisible, 0, 'desktop-only shortcut copy should be hidden on coarse pointer mobile');
    const closeBox = await page.locator('#close-modal').boundingBox();
    assert.ok(closeBox && closeBox.height >= 36 && closeBox.width >= 36, `modal close button too small: ${JSON.stringify(closeBox)}`);
    await page.locator('#close-modal').click();
  });

  await check('360x740 small Android: zero overlap in topbar, full 00:00 / 01:00 player time, bottom-fixed 3-tab bar', async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(80);

    const homeMetrics = await page.evaluate(() => {
      const brand = document.querySelector('.brand').getBoundingClientRect();
      const theme = document.querySelector('#theme-toggle').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        brandRight: Math.round(brand.right),
        themeLeft: Math.round(theme.left),
        themeHeight: Math.round(theme.height)
      };
    });
    assert.equal(homeMetrics.overflow, false, '360px Home should have zero horizontal overflow');
    assert.ok(homeMetrics.brandRight <= homeMetrics.themeLeft - 2, `topbar brand (${homeMetrics.brandRight}) overlaps #theme-toggle (${homeMetrics.themeLeft})`);
    assert.ok(homeMetrics.themeHeight >= 34, `topbar utility button too short: ${homeMetrics.themeHeight}px`);

    // Open sample project in editor
    await page.locator('[data-sample]').first().click();
    await page.waitForSelector('#preview .vp-stage');
    await page.waitForTimeout(80);

    const edMetrics = await page.evaluate(() => {
      const time = document.querySelector('.vp-time');
      const back = document.querySelector('.vp-back');
      const fwd = document.querySelector('.vp-forward');
      const play = document.querySelector('.vp-play');
      const full = document.querySelector('.vp-full');
      const player = document.querySelector('#preview');
      const tabs = document.querySelector('.mobile-editor-tabs');
      const tabBtns = Array.from(document.querySelectorAll('[data-mobile-tab]'));
      const tabsRect = tabs.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        timeText: time.textContent.trim(),
        timeClipped: time.scrollWidth > time.clientWidth + 1,
        backHidden: getComputedStyle(back).display === 'none',
        fwdHidden: getComputedStyle(fwd).display === 'none',
        playHeight: Math.round(play.getBoundingClientRect().height),
        fullRight: Math.round(full.getBoundingClientRect().right),
        playerRight: Math.round(player.getBoundingClientRect().right),
        tabsPosition: getComputedStyle(tabs).position,
        tabsBottom: Math.round(tabsRect.bottom),
        innerHeight: window.innerHeight,
        minTabHeight: Math.min(...tabBtns.map(b => Math.round(b.getBoundingClientRect().height)))
      };
    });
    assert.equal(edMetrics.overflow, false, '360px Editor should have zero horizontal overflow');
    assert.match(edMetrics.timeText, /^\d{2}:\d{2}\s*\/\s*\d{2}:\d{2}$/, `unexpected .vp-time text: ${edMetrics.timeText}`);
    assert.equal(edMetrics.timeClipped, false, `.vp-time should not clip at 360px (${edMetrics.timeText})`);
    assert.equal(edMetrics.backHidden, true, '.vp-back should hide at <= 480px');
    assert.equal(edMetrics.fwdHidden, true, '.vp-forward should hide at <= 480px');
    assert.ok(edMetrics.playHeight >= 36, `.vp-play touch target too short: ${edMetrics.playHeight}px`);
    assert.ok(edMetrics.fullRight <= edMetrics.playerRight + 1, `.vp-full (${edMetrics.fullRight}) clips outside player (${edMetrics.playerRight}) at 360px`);
    assert.equal(edMetrics.tabsPosition, 'fixed', 'mobile bottom tabs should be fixed');
    assert.ok(edMetrics.tabsBottom <= edMetrics.innerHeight + 2 && edMetrics.tabsBottom >= edMetrics.innerHeight - 2,
      `bottom tabs should sit flush at viewport bottom (${edMetrics.tabsBottom} vs ${edMetrics.innerHeight})`);
    assert.ok(edMetrics.minTabHeight >= 42, `bottom tab button height should be >= 42px, got ${edMetrics.minTabHeight}px`);
  });

  await check('390x844 mobile: zero <16px inputs (no iOS zoom) across all 3 panes and expanded touch targets', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(80);

    for (const pane of ['wizard', 'workspace', 'scene']) {
      await page.locator(`[data-mobile-tab="${pane}"]`).click();
      await page.waitForTimeout(60);
      const smallInputs = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll('input:not([type=checkbox]):not([type=range]):not([type=file]), select, textarea'));
        return els
          .filter(el => el.offsetParent !== null)
          .map(el => ({ tag: el.tagName, id: el.id, fs: parseFloat(getComputedStyle(el).fontSize) }))
          .filter(x => x.fs < 16);
      });
      assert.equal(smallInputs.length, 0, `pane ${pane} has <16px inputs that trigger iOS auto-zoom: ${JSON.stringify(smallInputs)}`);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      assert.equal(ov, true, `390px overflow in pane ${pane}`);
    }
  });

  await check('Mobile 4-button quickbar fits in one row with zero clipping and cycles layout/frame/ratio/callout live', async () => {
    await page.locator('[data-mobile-tab="scene"]').click();
    await page.waitForTimeout(50);

    const qb = await page.evaluate(() => {
      const desktop = document.querySelector('#stage-quickbar');
      const mobile = document.querySelector('#mobile-quickbar');
      const btns = Array.from(mobile.querySelectorAll('button'));
      return {
        desktopHidden: getComputedStyle(desktop).display === 'none',
        mobileVisible: getComputedStyle(mobile).display !== 'none',
        clipped: mobile.scrollWidth > mobile.clientWidth + 1,
        btnCount: btns.length,
        minHeight: Math.min(...btns.map(b => Math.round(b.getBoundingClientRect().height)))
      };
    });
    assert.equal(qb.desktopHidden, true, 'desktop #stage-quickbar should be hidden on mobile');
    assert.equal(qb.mobileVisible, true, '#mobile-quickbar should be visible on mobile');
    assert.equal(qb.clipped, false, '#mobile-quickbar should have zero horizontal overflow/clipping');
    assert.equal(qb.btnCount, 4, '#mobile-quickbar should have 4 buttons');
    assert.ok(qb.minHeight >= 36, `#mobile-quickbar buttons too small: ${qb.minHeight}px`);

    const prevLayout = await page.evaluate(() => YVM.store.get().scenes[0].layout);
    await page.locator('[data-mob-cycle="layout"]').click();
    const nextLayout = await page.evaluate(() => YVM.store.get().scenes[0].layout);
    assert.notEqual(nextLayout, prevLayout, 'tapping layout cycle button should advance scene layout');

    const prevFrame = await page.evaluate(() => YVM.store.get().scenes[0].deviceFrame || 'none');
    await page.locator('[data-mob-cycle="frame"]').click();
    const nextFrame = await page.evaluate(() => YVM.store.get().scenes[0].deviceFrame);
    assert.notEqual(nextFrame, prevFrame, 'tapping frame cycle button should advance device frame');

    await page.locator('[data-mob-cycle="ratio"]').click();
    assert.equal(await page.evaluate(() => YVM.store.get().ratio), '9:16', 'tapping ratio cycle button should switch 16:9 -> 9:16');

    await page.locator('#mob-callout-btn').click();
    assert.ok(await page.evaluate(() => !!YVM.store.get().scenes[0].callout), 'tapping #mob-callout-btn should add callout');
  });

  await check('9:16 portrait preview height stays capped (<50% vh) and #mobile-preview-toggle collapses/expands cleanly', async () => {
    // Ratio is already 9:16 from previous step
    await page.waitForTimeout(60);
    const expandedHeight = await page.evaluate(() => Math.round(document.querySelector('.preview-panel').getBoundingClientRect().height));
    assert.ok(expandedHeight <= 420, `9:16 preview panel too tall on 390x844 mobile: ${expandedHeight}px`);

    await page.locator('#mobile-preview-toggle').click();
    await page.waitForTimeout(40);
    const collapsed = await page.evaluate(() => ({
      hasClass: document.querySelector('.preview-panel').classList.contains('preview-collapsed'),
      height: Math.round(document.querySelector('.preview-panel').getBoundingClientRect().height),
      text: document.querySelector('#mobile-preview-toggle').textContent.trim(),
      pressed: document.querySelector('#mobile-preview-toggle').getAttribute('aria-pressed')
    }));
    assert.equal(collapsed.hasClass, true);
    assert.ok(collapsed.height < 75, `collapsed preview should be < 75px, got ${collapsed.height}px`);
    assert.equal(collapsed.text, '펼치기 ▾');
    assert.equal(collapsed.pressed, 'true');

    await page.locator('#mobile-preview-toggle').click();
    await page.waitForTimeout(40);
    const restored = await page.evaluate(() => ({
      hasClass: document.querySelector('.preview-panel').classList.contains('preview-collapsed'),
      text: document.querySelector('#mobile-preview-toggle').textContent.trim(),
      pressed: document.querySelector('#mobile-preview-toggle').getAttribute('aria-pressed')
    }));
    assert.equal(restored.hasClass, false);
    assert.equal(restored.text, '접기 ▴');
    assert.equal(restored.pressed, 'false');

    // Cycle back to 16:9 (9:16 -> 1:1 -> 16:9)
    await page.locator('[data-mob-cycle="ratio"]').click();
    await page.locator('[data-mob-cycle="ratio"]').click();
    assert.equal(await page.evaluate(() => YVM.store.get().ratio), '16:9');
  });

  await check('Touch-safe duration stepper (±0.5s) and touch-action: none on drag handles & callout picker', async () => {
    await page.locator('[data-mobile-tab="scene"]').click();
    await page.waitForTimeout(50);

    const startDur = await page.evaluate(() => YVM.store.get().scenes[0].duration);
    const stepBtnH = await page.locator('#scene-dur-inc').evaluate(el => Math.round(el.getBoundingClientRect().height));
    assert.ok(stepBtnH >= 38, `duration stepper button too short: ${stepBtnH}px`);

    await page.locator('#scene-dur-inc').click();
    const incDur = await page.evaluate(() => YVM.store.get().scenes[0].duration);
    assert.equal(incDur, Math.round((startDur + 0.5) * 10) / 10, 'increment should add 0.5s');
    assert.equal(Number(await page.locator('#scene-duration-input').inputValue()), incDur);

    await page.locator('#scene-dur-dec').click();
    const decDur = await page.evaluate(() => YVM.store.get().scenes[0].duration);
    assert.equal(decDur, startDur, 'decrement should subtract 0.5s');

    // Verify callout pick mode enables touch-action: none on stage
    await page.locator('#mob-callout-btn').click();
    const stageTouch = await page.locator('#preview .vp-stage').evaluate(el => ({
      picking: el.classList.contains('picking-callout'),
      touchAction: getComputedStyle(el).touchAction
    }));
    assert.equal(stageTouch.picking, true);
    assert.equal(stageTouch.touchAction, 'none', '.vp-stage.picking-callout must set touch-action: none');
    // Turn off picking mode
    await page.locator('#mob-callout-btn').click();

    // Verify timeline resize handle touch-action & coarse width
    await page.locator('[data-mobile-tab="workspace"]').click();
    await page.waitForTimeout(50);
    const resizeStyle = await page.locator('.timeline-resize').first().evaluate(el => ({
      touchAction: getComputedStyle(el).touchAction,
      width: parseFloat(getComputedStyle(el).width)
    }));
    assert.equal(resizeStyle.touchAction, 'none', '.timeline-resize must set touch-action: none');
    assert.ok(resizeStyle.width >= 14, `.timeline-resize coarse pointer width should be >= 14px, got ${resizeStyle.width}px`);
  });

  await check('Landscape phone (844x390): unsticky workspace, visible bounded stage, and zero horizontal overflow', async () => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(80);

    const landscape = await page.evaluate(() => {
      const ws = document.querySelector('.workspace');
      const stage = document.querySelector('#preview .vp-stage').getBoundingClientRect();
      return {
        wsPosition: getComputedStyle(ws).position,
        stageW: Math.round(stage.width),
        stageH: Math.round(stage.height),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    });
    assert.notEqual(landscape.wsPosition, 'sticky', 'workspace must unstick in short landscape viewports (max-height: 500px)');
    assert.ok(landscape.stageW >= 200 && landscape.stageH >= 120 && landscape.stageH <= 230,
      `landscape stage should render cleanly bounded, got ${landscape.stageW}x${landscape.stageH}`);
    assert.equal(landscape.overflow, false, '844x390 landscape should have zero horizontal overflow');
  });

  await check('MediaRecorder unsupported browser shows friendly fallback card with HTML/PNG/ZIP 1-click actions', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('[data-mobile-tab="workspace"]').click();
    await page.waitForTimeout(60);

    await page.evaluate(() => {
      window.__origCanExport = YVM.canExportVideo;
      YVM.canExportVideo = () => false;
    });
    await page.locator('#export-video').click();
    await page.waitForSelector('#vid-unsupported-fallback');

    assert.equal(await page.locator('#vid-start').count(), 0, '#vid-start should not render when recording is unsupported');
    assert.ok(await page.locator('#vid-fb-html').isVisible());
    assert.ok(await page.locator('#vid-fb-png').isVisible());
    assert.ok(await page.locator('#vid-fb-zip').isVisible());

    // Clicking standalone HTML fallback should transition smoothly to the export confirmation modal
    await page.locator('#vid-fb-html').click();
    await page.waitForSelector('#quality-export');
    assert.match(await page.locator('#quality-export').textContent(), /단독 HTML/);
    await page.locator('#close-modal').click();

    await page.evaluate(() => {
      if (window.__origCanExport) YVM.canExportVideo = window.__origCanExport;
    });
  });

  assert.equal(errors.length, 0, 'Console/page errors: ' + errors.join('; '));
  assert.equal(external.length, 0, 'External requests detected: ' + external.join(', '));
  console.log(`\nALL ${results.length} v3.2 MOBILE UX CHECKS PASSED (0 console errors, 0 external requests)`);
  await browser.close();
})().catch(async err => {
  console.error('FAIL', err);
  if (browser) await browser.close();
  process.exit(1);
});
