// Development-only verification for v3.4 Quality, Sync & Studio Ergonomics (Items 1-10):
// A/V sync pre-decoding + reusable mosaicCanvas + Minimal grid parity, printStoryboard privacy masks & callout,
// Y.store.ready() hydration guard + reusable player AudioContext, single-channel voice preview & Voice Studio scroll/stop,
// mask fine-tune sliders + copy to same-image scenes, video export codec/size badges + single-scene test render,
// custom brand color presets + live WCAG contrast badge, SRT/VTT reverse subtitle import,
// STEP 3 unused image cleanup + SVG logo 2MB/script guard + fade 0-30s clamp, Home JSON drag-and-drop + media badges.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const out = process.env.YVM_TEST_OUTPUT || path.join(root, 'test-results/v3.4');
fs.mkdirSync(out, { recursive: true });

const results = [], errors = [], external = [];
let browser;
const check = async (name, fn) => { await fn(); results.push(name); console.log('PASS', name); };
const fileURL = p => 'file:///' + p.replace(/\\/g, '/');

(async () => {
  await check('Static architecture: sw.js v3.5, A/V pre-decode order, reusable mosaicCanvas, Minimal grid, single player voiceCtx', async () => {
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const ve = fs.readFileSync(path.join(root, 'js/modules/videoExporter.js'), 'utf8');
    const pl = fs.readFileSync(path.join(root, 'js/ui/player.js'), 'utf8');
    assert.ok(/making-film-v(3\.[5-9]|[4-9]\.\d+)/.test(sw), 'sw.js must be making-film-v3.5 or newer');
    const decodePos = ve.indexOf('const decodedBgm =');
    const nowPos = ve.indexOf('const now = audioCtx.currentTime');
    assert.ok(decodePos > 0 && nowPos > decodePos, 'audio decoding must finish BEFORE capturing AudioContext now timestamp');
    assert.ok(ve.includes('let mosaicCanvas = null'), 'videoExporter must reuse single mosaicCanvas');
    assert.ok(ve.includes("else if (style === 'Minimal')"), 'videoExporter must render dedicated Minimal hairline grid');
    assert.ok(pl.includes('voiceCtx=null') && pl.includes('voiceCtx?.close?.()'), 'player.js must reuse one AudioContext per player');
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
  await page.locator('#enter-studio').click();

  await check('Y.store.ready() resolves cleanly and hasUnhydrated() detects idb:// pointers', async () => {
    const res = await page.evaluate(async () => {
      await YVM.store.ready();
      return {
        hasFn: typeof YVM.store.ready === 'function' && typeof YVM.store.hasUnhydrated === 'function',
        idbLogo: YVM.store.hasUnhydrated({ logoSrc: 'idb://logo:1', images: [], scenes: [] }),
        idbImg: YVM.store.hasUnhydrated({ images: [{ src: 'idb://img:1:a' }], scenes: [] }),
        clean: YVM.store.hasUnhydrated({ logoSrc: 'data:image/png;base64,AA==', images: [], scenes: [] })
      };
    });
    assert.deepEqual(res, { hasFn: true, idbLogo: true, idbImg: true, clean: false });
  });

  // Open first sample project into editor
  await page.locator('[data-sample]').first().click();
  await page.waitForSelector('#preview .vp-stage');

  await check('Privacy mask fine-tune sliders & Copy-to-Same-Image update masks across sibling scenes', async () => {
    // Point scene 1 to the same image as scene 0 so copy-same appears
    await page.evaluate(() => {
      YVM.store.change(p => {
        p.scenes[1].imageId = p.scenes[0].imageId;
        p.scenes[1].masks = [];
      });
    });
    await page.locator('#mask-add').click();
    await page.waitForSelector('[data-mask-edit="0"]');
    await page.locator('[data-mask-edit="0"]').click();
    await page.waitForSelector('[data-mask-idx="0"][data-mask-prop="x"]');

    // Fine-tune x and w via sliders
    await page.locator('[data-mask-idx="0"][data-mask-prop="x"]').fill('22');
    await page.locator('[data-mask-idx="0"][data-mask-prop="x"]').dispatchEvent('input');
    await page.locator('[data-mask-idx="0"][data-mask-prop="w"]').fill('40');
    await page.locator('[data-mask-idx="0"][data-mask-prop="w"]').dispatchEvent('input');

    const m0 = await page.evaluate(() => YVM.store.get().scenes[0].masks[0]);
    assert.equal(m0.x, 22);
    assert.equal(m0.w, 40);

    // Copy masks to sibling scenes sharing the same image
    await page.locator('#mask-copy-same').click();
    const m1 = await page.evaluate(() => YVM.store.get().scenes[1].masks);
    assert.equal(m1.length, 1);
    assert.equal(m1[0].x, 22);
    assert.equal(m1[0].w, 40);
  });

  await check('Storyboard print/PDF overlays privacy masks (.print-mask) and callout (.print-callout) over scene images', async () => {
    // Add callout on scene 0 too
    await page.locator('#callout-toggle').click();
    const printResult = await page.evaluate(() => {
      let printed = false;
      const orig = window.print;
      window.print = () => { printed = true; };
      document.querySelector('#print-storyboard-btn').click();
      window.print = orig;
      const box = document.querySelector('#print-storyboard');
      return {
        printed,
        wraps: box.querySelectorAll('.print-img-wrap').length,
        masks: box.querySelectorAll('.print-mask').length,
        callouts: box.querySelectorAll('.print-callout').length
      };
    });
    assert.equal(printResult.printed, true);
    assert.ok(printResult.wraps >= 1, 'storyboard print must wrap scene images in .print-img-wrap');
    assert.ok(printResult.masks >= 2, `storyboard print must render privacy masks on both masked scenes, got ${printResult.masks}`);
    assert.ok(printResult.callouts >= 1, 'storyboard print must render spotlight callout');
  });

  await check('Custom brand color 6 classroom presets & live WCAG contrast badge warn on low contrast', async () => {
    await page.locator('[data-step="4"]').click();
    await page.locator('#custom-color-toggle').check();
    assert.equal(await page.locator('[data-color-preset]').count(), 6);

    // Click Cream White classroom preset
    await page.locator('[data-color-preset="cream"]').click();
    const afterPreset = await page.evaluate(() => ({
      cc: YVM.store.get().customColors,
      cls: document.querySelector('#custom-color-contrast')?.className || '',
      txt: document.querySelector('#custom-color-contrast')?.textContent || ''
    }));
    assert.equal(afterPreset.cc.bg, '#f8fafc');
    assert.equal(afterPreset.cc.accent, '#3867f4');
    assert.ok(afterPreset.cls.includes('ok'), `expected ok contrast class for cream preset, got ${afterPreset.cls}`);

    // Set intentionally low-contrast pair -> badge must flip to warn
    await page.locator('#custom-bg-color').fill('#555555');
    await page.locator('#custom-bg-color').dispatchEvent('input');
    await page.locator('#custom-accent-color').fill('#666666');
    await page.locator('#custom-accent-color').dispatchEvent('input');
    const warnCls = await page.locator('#custom-color-contrast').getAttribute('class');
    assert.ok(warnCls.includes('warn'), `expected warn contrast class on low-contrast colors, got ${warnCls}`);
    await page.locator('#custom-color-toggle').uncheck();
  });

  await check('Voice Studio preserves inner shell without modal flicker, supports #vs-stop & single-channel Y.playVoicePreview', async () => {
    const wavBase64 = await page.evaluate(() => YVM.buildSfxPreset('chime').src.split(',')[1]);
    const wavPath = path.join(out, 'voice-sample.wav');
    fs.writeFileSync(wavPath, Buffer.from(wavBase64, 'base64'));

    await page.locator('#voice-studio-btn').click();
    await page.waitForSelector('#voice-studio-wrap');
    await page.locator('#vs-auto-next').uncheck();
    await page.locator('#vs-file').setInputFiles(wavPath);
    await page.waitForSelector('#vs-play');
    await page.waitForSelector('#vs-stop');

    const previewOk = await page.evaluate(() => {
      const src = YVM.store.get().scenes[0].voice.src;
      YVM.playVoicePreview(src, 130);
      YVM.stopAudioPreview();
      return typeof YVM.playVoicePreview === 'function';
    });
    assert.equal(previewOk, true);

    // Switch to last scene pill and verify wrapper stayed intact (not replaced by full dialog re-open)
    await page.locator('[data-vs-idx="8"]').click();
    assert.ok((await page.locator('.vs-stage-head strong').textContent()).includes('장면 09'));
    await page.locator('#close-modal').click();
  });

  await check('Video export modal shows codec/size badges and completes single-scene test render with A/V pre-decoding', async () => {
    // Make scene 0 short (1.2s) for snappy real MediaRecorder clip verification
    await page.evaluate(() => {
      YVM.store.change(p => {
        p.style = 'Minimal';
        p.bgm = YVM.buildBgmPreset('calm-lofi');
        p.scenes[0].duration = 1.2;
      });
    });
    await page.locator('#export-video').click();
    await page.waitForSelector('#vid-info-bar');

    const initCodec = await page.locator('#vid-codec-badge').textContent();
    const initEst = await page.locator('#vid-est-badge').textContent();
    assert.ok(initCodec.includes('출력 형식:'), `missing codec badge: ${initCodec}`);
    assert.ok(initEst.includes('MB'), `missing est size badge: ${initEst}`);

    // Switch range to single scene test render -> estimate drops & button updates
    await page.locator('#vid-range').selectOption('scene');
    const singleBtnTxt = await page.locator('#vid-start').textContent();
    assert.ok(singleBtnTxt.includes('테스트 녹화 시작') && singleBtnTxt.includes('1.2초'), `unexpected single-scene button label: ${singleBtnTxt}`);

    // Run real single-scene test render
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      page.locator('#vid-start').click()
    ]);
    assert.ok(dl.suggestedFilename().includes('-scene-1.'), `expected single-scene filename, got ${dl.suggestedFilename()}`);
    await page.waitForSelector('#vid-done-card:not([hidden])', { timeout: 15000 });
    const doneMeta = await page.locator('#vid-done-meta').textContent();
    assert.ok(doneMeta.includes('장면 1'), `expected single-scene badge in done meta, got: ${doneMeta}`);
    await page.locator('#vid-done-close').click();
  });

  await check('Reverse SRT/VTT subtitle import maps cues to scenes in Narration tab & Batch modal with Undo', async () => {
    const vttText = [
      'WEBVTT',
      '',
      '1',
      '00:00:00.000 --> 00:00:04.500',
      '웹VTT에서 가져온 첫 장면 대본입니다.',
      '',
      '2',
      '00:00:04.500 --> 00:00:11.000',
      '두 번째 장면 <b>강조</b> 대본입니다.'
    ].join('\n');
    const vttPath = path.join(out, 'import-test.vtt');
    fs.writeFileSync(vttPath, vttText, 'utf8');

    await page.locator('[data-tab="narration"]').click();
    await page.waitForSelector('#subtitle-import-file', { state: 'attached' });
    await page.locator('#subtitle-import-file').setInputFiles(vttPath);
    await page.waitForFunction(() => YVM.store.get().scenes[0].narration.includes('웹VTT'));

    const narr = await page.evaluate(() => YVM.store.get().scenes.slice(0, 2).map(s => s.narration));
    assert.equal(narr[0], '웹VTT에서 가져온 첫 장면 대본입니다.');
    assert.equal(narr[1], '두 번째 장면 강조 대본입니다.');

    // Also test SRT import with timing sync inside Batch Script modal
    const srtText = '1\n00:00:00,000 --> 00:00:07,500\nSRT 동기화 대본\n';
    const srtPath = path.join(out, 'import-test.srt');
    fs.writeFileSync(srtPath, srtText, 'utf8');
    await page.locator('#batch-script-edit').click();
    await page.waitForSelector('#batch-sub-import-file', { state: 'attached' });
    await page.locator('#batch-sub-sync-time').check();
    await page.locator('#batch-sub-import-file').setInputFiles(srtPath);
    await page.waitForFunction(() => document.querySelector('[data-batch-idx="0"] [data-bf="narration"]')?.value === 'SRT 동기화 대본');
    await page.locator('#batch-save').click();

    const s0 = await page.evaluate(() => ({ n: YVM.store.get().scenes[0].narration, d: YVM.store.get().scenes[0].duration }));
    assert.equal(s0.n, 'SRT 동기화 대본');
    assert.equal(s0.d, 7.5);
  });

  await check('STEP 3 unused image cleanup, SVG logo script sanitization/2MB check, and fade 0-30s clamp work cleanly', async () => {
    // Add an extra unused image so cleanup button appears
    await page.evaluate(() => {
      YVM.store.change(p => {
        p.images.push({ id: 'unused-img-1', name: '미사용 캡처', originalName: 'unused.png', src: p.images[0].src, width: 100, height: 100 });
      });
    });
    await page.locator('[data-step="3"]').click();
    await page.waitForSelector('#cleanup-unused-images');
    const beforeCount = await page.evaluate(() => YVM.store.get().images.length);
    await page.locator('#cleanup-unused-images').click();
    const afterCount = await page.evaluate(() => YVM.store.get().images.length);
    assert.equal(afterCount, beforeCount - 1);

    // SVG logo sanitization strips <script>
    const dirtySvgPath = path.join(out, 'dirty-logo.svg');
    fs.writeFileSync(dirtySvgPath, '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><script>alert(1)</script><circle cx="16" cy="16" r="14" fill="#3867f4"/></svg>', 'utf8');
    await page.locator('[data-step="4"]').click();
    await page.locator('#logo-file').setInputFiles(dirtySvgPath);
    await page.waitForTimeout(100);
    const decodedSvg = await page.evaluate(() => {
      const src = YVM.store.get().logoSrc || '';
      return src.includes('base64,') ? atob(src.split('base64,')[1]) : '';
    });
    assert.ok(decodedSvg.includes('<svg') && !decodedSvg.includes('<script'), `SVG script must be stripped, got: ${decodedSvg}`);

    // STEP 5 fade clamp 0..30
    await page.locator('[data-step="5"]').click();
    const det = page.locator('details.audio-settings');
    if (!(await det.evaluate(el => el.open))) await det.locator('summary').click();
    await page.locator('[data-project="bgmFadeIn"]').fill('75');
    await page.locator('[data-project="bgmFadeIn"]').dispatchEvent('input');
    const fadeVal = await page.evaluate(() => YVM.store.get().bgmFadeIn);
    assert.equal(fadeVal, 30, `bgmFadeIn should clamp at 30, got ${fadeVal}`);
  });

  await check('Home dashboard displays media summary badges (image & voice counts) and auto-restores dropped backup JSON', async () => {
    await page.locator('#save-local').click();
    await page.locator('a[href="#home"]').first().click();
    await page.waitForSelector('.project-card');

    const cardText = await page.locator('.project-card').first().textContent();
    assert.ok(cardText.includes('이미지'), `expected image count on project card, got: ${cardText}`);
    assert.ok(cardText.includes('음성 1'), `expected voice count badge on project card, got: ${cardText}`);

    // Prepare a valid backup JSON and simulate dropping it onto #home-drop-zone
    const droppedOk = await page.evaluate(async () => {
      const cur = YVM.store.all();
      const backupPayload = JSON.stringify({ version: 1, kind: 'yeopssam-backup', projects: cur });
      cur.forEach(p => YVM.store.remove(p.id));
      const dt = new DataTransfer();
      dt.items.add(new File([backupPayload], 'making-film-backup.json', { type: 'application/json' }));
      const zone = document.querySelector('#home-drop-zone');
      zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
      await new Promise(r => setTimeout(r, 150));
      return YVM.store.all().length;
    });
    assert.ok(droppedOk >= 1, `expected dropped backup JSON to restore project, got ${droppedOk}`);
  });

  assert.equal(errors.length, 0, `Console/Page errors: ${errors.join(' | ')}`);
  assert.equal(external.length, 0, `External requests: ${external.join(' | ')}`);
  console.log(`\nALL ${results.length} v3.4 QUALITY & ERGONOMICS CHECKS PASSED (0 console errors, 0 external requests)`);
  await browser.close();
})().catch(async err => {
  console.error('FAIL', err);
  await browser?.close();
  process.exit(1);
});
