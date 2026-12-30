// Development-only verification for v3.3 Studio & Reliability upgrades (Items 1-10):
// Standalone mobile 9:16 full-size playback, Canvas parity (browser URL/Game/playful) & deduped canExportVideo,
// logoSrc IDB offload + idb:// card guard + M4A/WEBM audio + maskable icon precache,
// privacy blur/mosaic masks, teleprompter sequential voice studio, 3-channel audio mixer (BGM/SFX/Voice 150%),
// WebVTT (.vtt) + YouTube chapters copy, custom brand colors + contrast text,
// batch script find & replace + dashboard full backup/restore, dynamic theme-color + prefers-reduced-motion.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const out = process.env.YVM_TEST_OUTPUT || path.join(root, 'test-results/v3.3');
fs.mkdirSync(out, { recursive: true });

const results = [], errors = [], external = [];
let browser;
const check = async (name, fn) => { await fn(); results.push(name); console.log('PASS', name); };
const fileURL = p => 'file:///' + p.replace(/\\/g, '/');

(async () => {
  await check('Static hygiene: sw.js v3.4 + maskable icon, deduped canExportVideo, prefers-reduced-motion', async () => {
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const ve = fs.readFileSync(path.join(root, 'js/modules/videoExporter.js'), 'utf8');
    const a11y = fs.readFileSync(path.join(root, 'css/accessibility.css'), 'utf8');
    assert.ok(/making-film-v(3\.[4-9]|[4-9]\.\d+)/.test(sw), 'sw.js should be making-film-v3.4 or newer');
    assert.ok(sw.includes('./assets/icons/icon-maskable-512.png'), 'sw.js should precache icon-maskable-512.png');
    assert.ok(fs.existsSync(path.join(root, 'assets/icons/icon-maskable-512.png')), 'maskable icon must exist on disk');
    const matches = ve.match(/Y\.canExportVideo\s*=/g) || [];
    assert.equal(matches.length, 1, `Y.canExportVideo should be defined once, found ${matches.length}`);
    assert.ok(a11y.includes('prefers-reduced-motion:reduce'), 'accessibility.css must include prefers-reduced-motion');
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

  await check('Dynamic mobile theme-color meta tag syncs with dark-first default and light theme toggle', async () => {
    const defaultColor = await page.locator('meta[name="theme-color"]').getAttribute('content');
    assert.equal(defaultColor, '#0b1220');
    await page.locator('#theme-toggle').click();
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#3867f4');
    await page.locator('#theme-toggle').click();
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#0b1220');
  });

  await check('IndexedDB mediaStorage offloads/hydrates logoSrc and readAudio accepts .m4a/.webm', async () => {
    const res = await page.evaluate(async () => {
      const bigLogo = 'data:image/png;base64,' + 'A'.repeat(24000);
      const proj = { id: 'p-logo', images: [], logoSrc: bigLogo, scenes: [] };
      const { slim, blobs } = YVM.dehydrateProjects([proj]);
      const blobMap = new Map(blobs.map(b => [b.id, b.dataUrl]));
      const dehydratedSrc = slim[0].logoSrc;
      const hydrated = YVM.hydrateProject(slim[0], blobMap);

      const m4aFile = new File([new Uint8Array([0, 0, 0, 24])], 'memo.m4a', { type: 'audio/mp4' });
      const readRes = await YVM.readAudio(m4aFile);
      return {
        dehydratedSrc,
        hydrated,
        matches: slim[0].logoSrc === bigLogo,
        m4aOk: readRes.src.startsWith('data:audio/mp4;base64,')
      };
    });
    assert.ok(res.dehydratedSrc.startsWith('idb://logo:'), `expected idb://logo:, got ${res.dehydratedSrc}`);
    assert.equal(res.hydrated, true);
    assert.equal(res.matches, true);
    assert.equal(res.m4aOk, true);
  });

  // Open first sample project
  await page.locator('[data-sample]').first().click();
  await page.waitForSelector('#preview .vp-stage');

  await check('Privacy blur/mosaic masks add via quick button & stage drag, render in preview, validate, and export in PNG', async () => {
    await page.locator('#mask-add').click();
    assert.equal(await page.locator('#preview .vp-mask').count(), 1);
    assert.equal(await page.locator('.mask-row').count(), 1);

    // Drag-add a second mask directly on stage
    await page.locator('#mask-pick').click();
    assert.equal(await page.locator('#preview .vp-stage.picking-mask').count(), 1);
    const box = await page.locator('#preview .vp-stage').boundingBox();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.35);
    await page.mouse.up();
    assert.equal(await page.locator('#preview .vp-mask').count(), 2);
    assert.equal(await page.locator('.mask-row').count(), 2);

    // Delete first mask
    await page.locator('[data-mask-del="0"]').click();
    assert.equal(await page.locator('#preview .vp-mask').count(), 1);

    // Validate roundtrip & export PNG with Game + playful + browser + customColors + mask
    const pngSize = await page.evaluate(async () => {
      YVM.store.change(p => {
        p.style = 'Game';
        p.fontStyle = 'playful';
        p.url = 'https://school.example.kr/app';
        p.scenes[0].deviceFrame = 'browser';
      });
      const validated = YVM.validateProject(YVM.clone(YVM.store.get()));
      if (validated.scenes[0].masks.length !== 1) throw new Error('masks lost on validateProject');
      const blob = await YVM.exportThumbnailPNG(validated, 0, false);
      return blob.size;
    });
    assert.ok(pngSize > 3000, `expected valid PNG thumbnail with masks/browser/Game/playful, got ${pngSize}B`);
  });

  await check('Custom brand colors update preview CSS variables and auto-pick dark text on light backgrounds', async () => {
    await page.locator('[data-step="4"]').click();
    await page.locator('#custom-color-toggle').check();
    await page.locator('#custom-bg-color').fill('#102a43');
    await page.locator('#custom-accent-color').fill('#f59e0b');
    let vars = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('#preview'));
      return { bg: s.getPropertyValue('--video-bg').trim(), accent: s.getPropertyValue('--video-accent').trim(), text: s.getPropertyValue('--video-text').trim() };
    });
    assert.equal(vars.bg, '#102a43');
    assert.equal(vars.accent, '#f59e0b');
    assert.equal(vars.text, '#fff');

    // Light background should flip --video-text to dark ink (#1e293b)
    await page.locator('#custom-bg-color').fill('#f8fafc');
    vars = await page.evaluate(() => getComputedStyle(document.querySelector('#preview')).getPropertyValue('--video-text').trim());
    assert.equal(vars, '#1e293b');
    await page.locator('#custom-color-toggle').uncheck();
  });

  await check('3-channel audio mixer (BGM / SFX / Voice up to 150%) updates independently and validates cleanly', async () => {
    await page.locator('[data-step="5"]').click();
    const det = page.locator('details.audio-settings');
    if (!(await det.evaluate(el => el.open))) await det.locator('summary').click();

    await page.locator('#bgm-volume').fill('20');
    await page.locator('#bgm-volume').dispatchEvent('input');
    await page.locator('#sfx-volume').fill('85');
    await page.locator('#sfx-volume').dispatchEvent('input');
    await page.locator('#voice-volume').fill('135');
    await page.locator('#voice-volume').dispatchEvent('input');

    assert.equal(await page.locator('#volume-label').textContent(), '20%');
    assert.equal(await page.locator('#sfx-volume-label').textContent(), '85%');
    assert.equal(await page.locator('#voice-volume-label').textContent(), '135%');

    const vols = await page.evaluate(() => {
      const v = YVM.validateProject(YVM.clone(YVM.store.get()));
      return { bgm: v.bgmVolume, sfx: v.sfxVolume, voice: v.voiceVolume };
    });
    assert.deepEqual(vols, { bgm: 20, sfx: 85, voice: 135 });
  });

  await check('WebVTT (.vtt) subtitle export, ZIP packaging, and YouTube chapters generator work cleanly', async () => {
    const checkData = await page.evaluate(async () => {
      const p = YVM.store.get();
      const vtt = YVM.vtt(p);
      const yt = YVM.youtubeChapters(p);
      const files = YVM.exportFiles(p);
      const zipBlob = await YVM.package(YVM.clone(p));
      const zipText = new TextDecoder().decode(new Uint8Array(await zipBlob.arrayBuffer()));
      return { vtt, yt, hasVttFile: typeof files['subtitles-ko.vtt'] === 'string', zipHasVtt: zipText.includes('subtitles/subtitles-ko.vtt') };
    });
    assert.ok(checkData.vtt.startsWith('WEBVTT\n\n'), 'VTT must start with WEBVTT header');
    assert.match(checkData.vtt, /\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}/, 'VTT must use dot milliseconds');
    assert.equal(checkData.hasVttFile, true);
    assert.equal(checkData.zipHasVtt, true, 'ZIP package should include subtitles/subtitles-ko.vtt');
    assert.ok(checkData.yt.includes('00:00 '), 'YouTube chapters must start at 00:00');
    assert.ok(checkData.yt.includes('📌 타임라인 챕터'));

    const [vttDl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-export="subtitles-ko.vtt"]').click()
    ]);
    assert.equal(vttDl.suggestedFilename(), 'subtitles-ko.vtt');

    await page.locator('#copy-yt-chapters').click();
    assert.ok(await page.locator('#toasts .toast').count() >= 1);
  });

  await check('Teleprompter sequential voice studio navigates scenes, edits script, uploads voice with auto-next, and fits durations', async () => {
    await page.locator('#voice-studio-btn').click();
    await page.waitForSelector('#voice-studio-card');
    assert.equal(await page.locator('.vs-pill').count(), 9);

    // Edit teleprompter script for scene 0
    await page.locator('#vs-script').fill('선생님 프롬프터 테스트 내레이션입니다.');
    assert.equal(await page.evaluate(() => YVM.store.get().scenes[0].narration), '선생님 프롬프터 테스트 내레이션입니다.');

    // Build a valid tiny WAV file and upload via #vs-file — auto-next should jump to scene 2 (index 1)
    const wavPath = path.join(out, 'voice-sample.wav');
    const wavBase64 = await page.evaluate(() => YVM.buildSfxPreset('chime').src.split(',')[1]);
    fs.writeFileSync(wavPath, Buffer.from(wavBase64, 'base64'));
    await page.locator('#vs-file').setInputFiles(wavPath);
    await page.waitForTimeout(150);

    const afterUpload = await page.evaluate(() => ({
      hasVoice0: !!YVM.store.get().scenes[0].voice?.src,
      activePillText: document.querySelector('.vs-pill.active')?.textContent.trim()
    }));
    assert.equal(afterUpload.hasVoice0, true, 'scene 0 should have uploaded voice');
    assert.match(afterUpload.activePillText, /^02\s/, `expected auto-next to scene 02, got ${afterUpload.activePillText}`);

    await page.locator('#vs-fit-all').click();
    await page.locator('#close-modal').click();
  });

  await check('Batch script modal Find & Replace updates matching scenes cleanly', async () => {
    await page.locator('#batch-script-edit').click();
    await page.waitForSelector('#batch-find');
    await page.locator('#batch-find').fill('프롬프터');
    await page.locator('#batch-replace').fill('스튜디오');
    await page.locator('#batch-replace-all').click();
    await page.locator('#batch-save').click();
    const updated = await page.evaluate(() => YVM.store.get().scenes[0].narration);
    assert.ok(updated.includes('스튜디오'), `expected replaced text in scene 0 narration, got: ${updated}`);
  });

  await check('Standalone 9:16 video.html renders full-size (>450px tall) on 390x844 mobile without editor 200px cap', async () => {
    const htmlPath = path.join(out, 'standalone-916.html');
    const htmlContent = await page.evaluate(() => {
      const p = YVM.clone(YVM.store.get());
      p.ratio = '9:16';
      return YVM.exportHTML(p, true);
    });
    assert.ok(htmlContent.includes('viewport-fit=cover'), 'standalone HTML must include viewport-fit=cover');
    fs.writeFileSync(htmlPath, htmlContent, 'utf8');

    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const mobPage = await mobCtx.newPage();
    mobPage.on('pageerror', err => errors.push(err.message));
    await mobPage.goto(fileURL(htmlPath));
    await mobPage.waitForSelector('.vp-stage[data-ratio="9:16"]');
    await mobPage.waitForTimeout(80);
    const metrics = await mobPage.evaluate(() => {
      const st = document.querySelector('.vp-stage').getBoundingClientRect();
      return {
        w: Math.round(st.width),
        h: Math.round(st.height),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    });
    assert.equal(metrics.overflow, false, 'standalone 9:16 mobile page should have zero overflow');
    assert.ok(metrics.h >= 450, `standalone 9:16 stage should render full-size (>=450px) on mobile, got ${metrics.w}x${metrics.h}`);
    await mobCtx.close();
  });

  await check('Dashboard full backup downloads all projects, restores cleanly, and guards idb:// pre-hydration thumbnails', async () => {
    // Save current project & create a second saved project
    await page.locator('#save-local').click();
    await page.locator('a[href="#home"]').first().click();
    await page.waitForSelector('#backup-all-projects');

    // Duplicate first project so we have 2 projects
    await page.locator('[data-duplicate]').first().click();
    assert.equal(await page.locator('.project-card').count(), 2);

    // Download full backup JSON
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#backup-all-projects').click()
    ]);
    const backupPath = path.join(out, dl.suggestedFilename());
    await dl.saveAs(backupPath);
    const parsed = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    assert.equal(parsed.kind, 'yeopssam-backup');
    assert.equal(parsed.projects.length, 2);

    // Delete both projects from browser storage
    await page.evaluate(() => {
      YVM.store.all().forEach(p => YVM.store.remove(p.id));
    });
    await page.reload();
    await page.waitForSelector('#restore-all-projects');
    assert.equal(await page.locator('.project-card').count(), 0);

    // Restore via #backup-file
    await page.locator('#backup-file').setInputFiles(backupPath);
    await page.waitForSelector('.project-card');
    assert.equal(await page.locator('.project-card').count(), 2, 'backup restore should recreate both projects');

    // Verify idb:// thumbnail guard never emits broken <img src="idb://...">
    const idbImgCount = await page.evaluate(() => {
      const p = YVM.store.all()[0];
      p.images = [{ id: 'x', name: 'x', src: 'idb://img:test:x' }];
      localStorage.setItem('yeopssam-projects-v1', JSON.stringify([p]));
      return document.querySelectorAll('img[src^="idb://"]').length;
    });
    await page.reload();
    await page.waitForSelector('.project-card');
    const brokenAfterReload = await page.locator('img[src^="idb://"]').count();
    assert.equal(idbImgCount, 0);
    assert.equal(brokenAfterReload, 0, 'projectCard must guard idb:// srcs before hydration');
  });

  assert.equal(errors.length, 0, 'Console/page errors: ' + errors.join('; '));
  assert.equal(external.length, 0, 'External requests detected: ' + external.join(', '));
  console.log(`\nALL ${results.length} v3.3 STUDIO & RELIABILITY CHECKS PASSED (0 console errors, 0 external requests)`);
  await browser.close();
})().catch(async err => {
  console.error('FAIL', err);
  if (browser) await browser.close();
  process.exit(1);
});
