// Development-only verification for Phase 1-3 UI/UX & feature upgrades.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const out = process.env.YVM_TEST_OUTPUT || path.join(root, 'test-results/v2');
fs.mkdirSync(out, { recursive: true });

const results = [], errors = [], external = [];
let browser;
const check = async (name, fn) => { await fn(); results.push(name); console.log('PASS', name); };
const fileURL = p => 'file:///' + p.replace(/\\/g, '/');

function makeToneWav() {
  const rate = 8000, samples = 8000, wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) wav.writeInt16LE(Math.round(Math.sin(i / rate * 440 * Math.PI * 2) * 300), 44 + i * 2);
  return wav;
}

function zipEntries(buffer) {
  const entries = []; let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18), n = buffer.readUInt16LE(offset + 26), extra = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + n).toString();
    const start = offset + 30 + n + extra;
    entries.push({ name, bytes: buffer.subarray(start, start + size) });
    offset = start + size;
  }
  return entries;
}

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

  await check('Offline QR code encoder produces valid matrices & SVG data URLs across versions', async () => {
    const res = await page.evaluate(() => {
      const urls = [
        'https://a.co',
        'https://gmlduqzhd123-lab.github.io/Making-Film/',
        'https://example.org/classroom/' + 'a'.repeat(110)
      ];
      return urls.map(u => {
        const m = YVM.qrMatrix(u);
        const svg = YVM.qrSvgDataUrl(u);
        const size = m.length;
        // Verify top-left 7x7 finder outer border + center 3x3
        const finderOk = m[0][0] === 1 && m[0][6] === 1 && m[6][0] === 1 && m[3][3] === 1 && m[1][1] === 0 && m[size - 8][8] === 1;
        return { size, finderOk, svgPrefix: svg.startsWith('data:image/svg+xml;base64,'), len: svg.length };
      });
    });
    assert.equal(res[0].size, 21); // V1
    assert.ok(res[1].size >= 29);  // V3+
    assert.ok(res[2].size >= 45);  // V7+
    for (const r of res) { assert.ok(r.finderOk); assert.ok(r.svgPrefix); assert.ok(r.len > 200); }
  });

  await check('Zero-KB procedural soundBank builds valid RIFF/WAVE audio for all 7 presets', async () => {
    const checkSfx = await page.evaluate(() => YVM.sfxPresets.map(p => {
      const built = YVM.buildSfxPreset(p.id);
      const raw = atob(built.src.split(',')[1]);
      return { id: p.id, riff: raw.slice(0, 4), wave: raw.slice(8, 12), bytes: raw.length };
    }));
    assert.equal(checkSfx.length, 7);
    for (const s of checkSfx) {
      assert.equal(s.riff, 'RIFF');
      assert.equal(s.wave, 'WAVE');
      assert.ok(s.bytes > 4000);
    }
  });

  await check('Interactive hero mock player opens live sample preview modal', async () => {
    await page.screenshot({ path: path.join(out, 'home-light.png'), fullPage: true });
    await page.locator('#hero-preview-btn').click();
    await page.locator('#hero-demo-player .vp-stage').waitFor();
    await page.waitForTimeout(300);
    await page.locator('#hero-open-editor').click();
    await page.waitForSelector('#preview');
    assert.equal(await page.locator('[data-scene]').count(), 9);
  });

  await check('Right panel exposes editing inputs immediately and partial selection preserves DOM', async () => {
    const captionBox = await page.locator('[data-scene-field="caption"]').boundingBox();
    assert.ok(captionBox && captionBox.y + captionBox.height <= 1000, `caption input should fit within 1000px viewport (got bottom ${captionBox?.y + captionBox?.height})`);
    const previewRef = await page.evaluate(() => { window.__previewNode = document.querySelector('#preview'); return true; });
    assert.ok(previewRef);
    await page.locator('[data-scene]').nth(3).click();
    const samePreview = await page.evaluate(() => document.querySelector('#preview') === window.__previewNode);
    assert.equal(samePreview, true, 'Selecting another scene should not recreate the player DOM');
  });

  await check('Korean labels appear in scene dropdowns and labeled wizard steps render', async () => {
    const animText = await page.locator('[data-scene-field="animation"] option[value="slowZoom"]').textContent();
    assert.ok(animText.includes('확대'), animText);
    const roleText = await page.locator('[data-scene-field="type"] option[value="cta"]').textContent();
    assert.ok(roleText.includes('마무리'), roleText);
    assert.equal(await page.locator('.step-button span').count(), 5);
  });

  await check('Narration live coaching meter detects overflow and auto-fits scene duration', async () => {
    await page.locator('[data-scene-field="duration"]').fill('2');
    await page.locator('[data-scene-field="narration"]').fill('이 장면의 내레이션은 이 초 안에 모두 읽기에는 충분히 긴 교육용 설명 문장입니다. 학생들과 함께 체험해 보세요.');
    assert.ok(await page.locator('#narration-meter.over').isVisible());
    assert.ok(await page.locator('#fit-scene-duration').isVisible());
    await page.locator('#fit-scene-duration').click();
    const newDur = await page.evaluate(() => YVM.store.get().scenes.find(s => s.id === YVM.selectedScene()).duration);
    assert.ok(newDur > 5, `expected auto-fit duration > 5, got ${newDur}`);
    assert.equal(await page.locator('#narration-meter.over').count(), 0);
  });

  await check('Quality score retains small /100 markup during live syncReadouts', async () => {
    await page.locator('[data-scene-field="caption"]').fill('실시간 동기화 확인 문구');
    const hasSmall = await page.locator('.metric .score small').count();
    assert.equal(hasSmall, 1);
  });

  await check('Scene layouts (split/focus/typo), imageFit, shade, and Apply-to-All work', async () => {
    await page.locator('[data-scene-field="layout"]').selectOption('split');
    assert.equal(await page.locator('.vp-shot').getAttribute('data-layout'), 'split');
    await page.locator('[data-scene-field="imageFit"]').selectOption('cover');
    await page.locator('#apply-effects-all').click();
    const allSplit = await page.evaluate(() => YVM.store.get().scenes.every(s => s.layout === 'split' && s.imageFit === 'cover'));
    assert.ok(allSplit);
  });

  await check('CTA ending QR card renders in editor and exported standalone HTML when URL is valid', async () => {
    await page.locator('[data-step="1"]').click();
    await page.locator('[data-project="url"]').fill('https://gmlduqzhd123-lab.github.io/Making-Film/');
    await page.locator('[data-scene]').last().click();
    await page.waitForTimeout(100);
    assert.ok(await page.locator('.vp-qr-card').isVisible());
    await page.screenshot({ path: path.join(out, 'editor-split-qr.png'), fullPage: true });
    const html = await page.evaluate(() => YVM.exportHTML(YVM.store.get()));
    const standalone = await context.newPage();
    await standalone.setContent(html);
    await standalone.evaluate(() => {
      const scrub = document.querySelector('.vp-scrub');
      scrub.value = scrub.max;
      scrub.dispatchEvent(new Event('input'));
    });
    assert.ok(await standalone.locator('.vp-qr-card').isVisible());
    await standalone.close();
  });

  await check('Aspect ratios (9:16, 1:1, 16:9), playback speed, and scene loop work', async () => {
    await page.locator('[data-step="4"]').click();
    await page.locator('[data-ratio="9:16"]').click();
    assert.equal(await page.locator('.vp-stage').getAttribute('data-ratio'), '9:16');
    await page.screenshot({ path: path.join(out, 'editor-9x16.png'), fullPage: true });
    await page.locator('[data-ratio="1:1"]').click();
    assert.equal(await page.locator('.vp-stage').getAttribute('data-ratio'), '1:1');
    await page.locator('[data-ratio="16:9"]').click();
    assert.equal(await page.locator('.vp-stage').getAttribute('data-ratio'), '16:9');
    await page.locator('.vp-speed').click();
    assert.equal(await page.locator('.vp-speed').textContent(), '1.25x');
    await page.locator('.vp-loop').click();
    assert.equal(await page.locator('.vp-loop').getAttribute('aria-pressed'), 'true');
    await page.locator('.vp-loop').click();
  });

  await check('Recommended SFX batch apply, voice upload, ZIP voice packaging, and JSON roundtrip work', async () => {
    await page.locator('[data-step="5"]').click();
    await page.locator('.audio-settings summary').click();
    await page.locator('#apply-recommended-sfx').click();
    assert.ok(await page.evaluate(() => YVM.store.get().scenes.every(s => s.sfx?.src?.startsWith('data:audio/wav;base64,'))));

    const wavFile = path.join(out, 'voice-sample.wav');
    fs.writeFileSync(wavFile, makeToneWav());
    await page.locator('#voice-file').setInputFiles(wavFile);
    await page.waitForFunction(() => YVM.store.get().scenes.some(s => s.voice?.src?.startsWith('data:audio/wav')));

    const zipBytes = await page.evaluate(async () => {
      const blob = await YVM.package(YVM.clone(YVM.store.get()));
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    });
    const entries = zipEntries(Buffer.from(zipBytes));
    assert.ok(entries.some(e => e.name.startsWith('assets/audio/voice-')), 'ZIP should package scene voice audio');
    assert.ok(entries.some(e => e.name.startsWith('assets/audio/sfx-')), 'ZIP should package scene SFX audio');

    const valid = await page.evaluate(() => {
      const p = YVM.validateProject(YVM.clone(YVM.store.get()));
      return p.scenes.some(s => s.voice?.src?.startsWith('data:audio/wav'));
    });
    assert.ok(valid);
  });

  await check('Clipboard paste uploads screenshot image directly in editor', async () => {
    const before = await page.evaluate(() => YVM.store.get().images.length);
    await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 400; c.height = 225;
      c.getContext('2d').fillStyle = '#3867f4'; c.getContext('2d').fillRect(0, 0, 400, 225);
      const blob = await new Promise(res => c.toBlob(res, 'image/png'));
      const file = new File([blob], 'pasted.png', { type: 'image/png' });
      const ev = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'clipboardData', { value: { items: [{ type: 'image/png', getAsFile: () => file }] } });
      window.dispatchEvent(ev);
    });
    await page.waitForFunction(n => YVM.store.get().images.length === n + 1, before);
  });

  await check('Quality one-click rebalance restores target duration and storage compression runs', async () => {
    await page.locator('[data-tab="summary"]').click();
    if (await page.locator('[data-fix="rebalance"]').count()) {
      await page.locator('[data-fix="rebalance"]').click();
    }
    const dur = await page.evaluate(() => YVM.store.get().duration);
    assert.equal(dur, 60);
    const usage = await page.evaluate(() => YVM.store.usage());
    assert.ok(usage.bytes > 0 && usage.percent >= 0);
  });

  await check('Offline browser Canvas + MediaRecorder video export produces a real video file', async () => {
    // Trim to a 2-scene 2.4-second project so real-time recording finishes swiftly in test
    await page.evaluate(() => {
      YVM.store.change(p => {
        p.scenes = p.scenes.slice(0, 2);
        p.scenes[0].duration = 1.2;
        p.scenes[1].duration = 1.2;
        p.scenes[1].type = 'cta';
      });
    });
    await page.locator('#export-video').click();
    const dlPromise = page.waitForEvent('download', { timeout: 20000 });
    await page.locator('#vid-start').click();
    const dl = await dlPromise;
    const savedPath = path.join(out, dl.suggestedFilename());
    await dl.saveAs(savedPath);
    const stat = fs.statSync(savedPath);
    assert.ok(/\.(mp4|webm)$/i.test(dl.suggestedFilename()), dl.suggestedFilename());
    assert.ok(stat.size > 4096, `exported video should be > 4KB, got ${stat.size} bytes`);
    if (await page.locator('#vid-done-close').isVisible()) await page.locator('#vid-done-close').click();
  });

  await check('Dark-first default and theme toggle persist across reload, dashboard search/sort works, and all viewports have zero overflow', async () => {
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await page.locator('#theme-toggle').click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
    await page.locator('#theme-toggle').click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await page.screenshot({ path: path.join(out, 'editor-dark.png'), fullPage: true });

    await page.locator('#save-local').click();
    await page.locator('.brand').click();
    await page.locator('[data-duplicate]').first().click();
    await page.locator('.brand').click();
    await page.screenshot({ path: path.join(out, 'home-dark.png'), fullPage: true });

    assert.ok(await page.locator('#project-search').isVisible());
    await page.locator('#project-search').fill('존재하지않는검색어');
    assert.equal(await page.locator('[data-open]').count(), 0);
    await page.locator('#project-search').fill('');
    assert.ok(await page.locator('[data-open]').count() >= 2);

    await page.reload();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');

    // Verify no overflow across desktop/tablet/mobile in dark mode
    await page.locator('[data-open]').first().click();
    await page.waitForSelector('#preview');
    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.waitForTimeout(50);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `overflow at ${width}px`);
    }
  });

  await check('Zero page errors, console errors, or external requests', async () => {
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  });

  console.log(`${results.length} v2 feature checks passed; ${errors.length} errors.`);
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
}).finally(async () => browser?.close());
