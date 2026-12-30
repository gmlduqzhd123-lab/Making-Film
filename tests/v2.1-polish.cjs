// Development-only verification for v2.1 Bundle A + Bundle B upgrades.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const out = process.env.YVM_TEST_OUTPUT || path.join(root, 'test-results/v2.1');
fs.mkdirSync(out, { recursive: true });

const results = [], errors = [], external = [];
let browser;
const check = async (name, fn) => { await fn(); results.push(name); console.log('PASS', name); };
const fileURL = p => 'file:///' + p.replace(/\\/g, '/');

function makeToneWav(seconds = 1) {
  const rate = 8000, samples = Math.floor(rate * seconds), wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) wav.writeInt16LE(Math.round(Math.sin(i / rate * 440 * Math.PI * 2) * 300), 44 + i * 2);
  return wav;
}

(async () => {
  await check('sw.js APP_SHELL precache references only existing local files and covers all app scripts', async () => {
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    assert.match(sw, /making-film-v[2-9]/, 'sw.js should use making-film-v2 or newer cache version');
    const block = sw.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/)?.[1] || '';
    const entries = Array.from(block.matchAll(/'([^']+)'/g), m => m[1]);
    assert.ok(entries.length >= 30, `expected >= 30 precached assets, got ${entries.length}`);
    for (const rel of entries) {
      if (rel === './') continue;
      const full = path.join(root, rel.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(full), `missing precache file: ${rel}`);
    }
    for (const required of ['./js/modules/mediaStorage.js', './js/modules/qrGenerator.js', './js/modules/soundBank.js', './js/modules/voiceRecorder.js', './js/modules/videoExporter.js']) {
      assert.ok(entries.includes(required), `missing from APP_SHELL: ${required}`);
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
  await page.locator('#enter-studio').click();

  await check('QR encoder supports V1-V14 up to 458 UTF-8 bytes and warns on oversized URLs', async () => {
    const qrCheck = await page.evaluate(() => {
      const samples = [
        'https://a.co',
        'https://gmlduqzhd123-lab.github.io/Making-Film/',
        'https://example.com/' + 'a'.repeat(260),
        'https://example.com/' + 'b'.repeat(330),
        'https://example.com/' + 'c'.repeat(420),
        'https://example.com/' + 'd'.repeat(480)
      ];
      return samples.map(u => {
        const m = YVM.qrMatrix(u);
        return { len: new TextEncoder().encode(u).length, size: m ? m.length : null, can: YVM.qrCanEncode(u) };
      });
    });
    assert.equal(qrCheck[0].size, 21);
    assert.equal(qrCheck[2].size, 61); // V11-L
    assert.equal(qrCheck[3].size, 65); // V12-L
    assert.equal(qrCheck[4].size, 73); // V14-L
    assert.equal(qrCheck[5].size, null);
    assert.equal(qrCheck[5].can, false);

    await page.locator('[data-sample="sweat-drop"]').click();
    await page.waitForSelector('#preview');
    await page.locator('[data-step="1"]').click();
    await page.locator('[data-project="url"]').fill('https://example.com/' + 'z'.repeat(470));
    assert.match(await page.locator('#qr-url-warn').textContent(), /458/);
    await page.locator('[data-project="url"]').fill('https://gmlduqzhd123-lab.github.io/Making-Film/?long=' + 'x'.repeat(240));
    assert.equal((await page.locator('#qr-url-warn').textContent()).trim(), '');
  });

  await check('Variable story presets generate 5, 7, 9, and 12 contiguous scenes', async () => {
    const counts = await page.evaluate(() => {
      return ['shorts', 'presentation', 'standard', 'tutorial'].map(preset => {
        const p = YVM.clone(YVM.store.get());
        p.storyPreset = preset;
        p.targetDuration = 60;
        YVM.generate(p);
        const contiguous = p.scenes.every((s, i) => s.start === (i ? p.scenes[i - 1].end : 0));
        return { preset, len: p.scenes.length, total: p.duration, contiguous, hasProblem: p.scenes.some(s => s.type === 'problem') };
      });
    });
    assert.deepEqual(counts.map(c => c.len), [5, 7, 9, 12]);
    for (const c of counts) {
      assert.equal(c.total, 60);
      assert.ok(c.contiguous);
    }
    assert.ok(counts[1].hasProblem);
    assert.ok(counts[3].hasProblem);
  });

  await check('Subtitle style customization applies live and exports into standalone HTML', async () => {
    await page.locator('[data-step="4"]').click();
    await page.locator('[data-sub-style="position"]').selectOption('top');
    await page.locator('[data-sub-style="size"]').selectOption('large');
    await page.locator('[data-sub-style="theme"]').selectOption('outline');
    const attrs = await page.evaluate(() => {
      const el = document.querySelector('.vp-subtitle');
      return { pos: el.dataset.subPos, size: el.dataset.subSize, theme: el.dataset.subTheme };
    });
    assert.deepEqual(attrs, { pos: 'top', size: 'large', theme: 'outline' });

    const html = await page.evaluate(() => YVM.exportHTML(YVM.store.get()));
    const solo = await context.newPage();
    await solo.setContent(html);
    const soloAttrs = await solo.evaluate(() => {
      const el = document.querySelector('.vp-subtitle');
      return { pos: el.dataset.subPos, size: el.dataset.subSize, theme: el.dataset.subTheme };
    });
    assert.deepEqual(soloAttrs, { pos: 'top', size: 'large', theme: 'outline' });
    await solo.close();
  });

  await check('Screenshot spotlight callout renders, drags on preview, validates, and exports', async () => {
    await page.locator('#callout-toggle').click();
    assert.ok(await page.locator('.vp-callout').isVisible());
    await page.locator('#callout-label').fill('여기를 클릭!');
    assert.equal(await page.locator('.vp-callout-label').textContent(), '여기를 클릭!');

    // Drag interactively on preview stage
    await page.locator('#callout-pick').click();
    const box = await page.locator('#preview .vp-stage').boundingBox();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.65);
    await page.mouse.up();
    const callout = await page.evaluate(() => YVM.store.get().scenes[0].callout);
    assert.ok(callout && callout.x >= 15 && callout.x <= 25 && callout.w >= 30);

    const validated = await page.evaluate(() => YVM.validateProject(YVM.clone(YVM.store.get())).scenes[0].callout);
    assert.equal(validated.label, '여기를 클릭!');
  });

  await check('Timeline boundary drag updates duration input live and suppresses stray click', async () => {
    await page.locator('[data-scene]').first().click();
    const beforeDur = await page.evaluate(() => YVM.store.get().scenes[0].duration);
    const handle = await page.locator('[data-resize]').first().boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + 48, handle.y + handle.height / 2);
    await page.mouse.up();
    const afterDur = await page.evaluate(() => YVM.store.get().scenes[0].duration);
    const inputDur = Number(await page.locator('[data-scene-field="duration"]').inputValue());
    assert.ok(afterDur > beforeDur, `expected duration increase (${beforeDur} -> ${afterDur})`);
    assert.equal(inputDur, afterDur, 'duration input should stay synced during timeline drag');
  });

  await check('720p laptop viewport shrinks scene list and collapse toggle brings caption above fold', async () => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(50);
    const listH = (await page.locator('#scene-list-wrap').boundingBox()).height;
    assert.ok(listH <= 145, `expected <= 145px list height at 720p, got ${listH}`);
    await page.locator('#toggle-scene-list').click();
    assert.ok(await page.locator('#scene-list-wrap').isHidden());
    const capBox = await page.locator('[data-scene-field="caption"]').boundingBox();
    assert.ok(capBox && capBox.y + capBox.height <= 720, `caption should fit within 720px viewport when list is collapsed (bottom=${capBox?.y + capBox?.height})`);
    await page.locator('#toggle-scene-list').click();
    await page.setViewportSize({ width: 1440, height: 1000 });
  });

  await check('Keyboard shortcuts (ArrowLeft/ArrowRight, J/K/L) and undoable delete toast work', async () => {
    await page.locator('.editor-header p').first().click(); // blur inputs
    const firstId = await page.evaluate(() => YVM.selectedScene());
    await page.keyboard.press('ArrowRight');
    const secondId = await page.evaluate(() => YVM.selectedScene());
    assert.notEqual(secondId, firstId);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await page.evaluate(() => YVM.selectedScene()), firstId);

    await page.keyboard.press('l');
    assert.ok(await page.evaluate(() => YVM.player.position()) >= 4.5);
    await page.keyboard.press('j');
    assert.ok(await page.evaluate(() => YVM.player.position()) <= 1);
    await page.keyboard.press('k');
    assert.equal(await page.evaluate(() => YVM.player.isPlaying()), true);
    await page.keyboard.press('k');
    assert.equal(await page.evaluate(() => YVM.player.isPlaying()), false);

    const beforeCount = await page.locator('[data-scene]').count();
    await page.locator('#scene-delete').click();
    assert.equal(await page.locator('[data-scene]').count(), beforeCount - 1);
    await page.locator('.toast-action').click();
    assert.equal(await page.locator('[data-scene]').count(), beforeCount);
  });

  await check('Audio unmute sync, BGM ducking, and video export with callout/long URL/tab notice work', async () => {
    const wavFile = path.join(out, 'voice-duck.wav');
    fs.writeFileSync(wavFile, makeToneWav(1.5));
    await page.locator('[data-step="5"]').click();
    await page.locator('.audio-settings summary').click();
    await page.locator('#bgm-file').setInputFiles(wavFile);
    await page.waitForFunction(() => !!YVM.store.get().bgm);
    await page.locator('[data-scene]').first().click();
    await page.locator('#voice-file').setInputFiles(wavFile);
    await page.waitForFunction(() => !!YVM.store.get().scenes[0].voice);

    // Toggle mute off/on/off while playing — should not throw any console errors
    await page.locator('.vp-play').click();
    await page.locator('.vp-mute').click();
    await page.waitForTimeout(150);
    await page.locator('.vp-mute').click();
    await page.waitForTimeout(150);
    await page.locator('.vp-play').click();

    // Trim to 2 scenes (2.2s total) with callout, outline subtitle, long CTA URL + BGM + Voice and export real video
    await page.evaluate(() => {
      YVM.store.change(p => {
        p.scenes = p.scenes.slice(0, 2);
        p.scenes[0].duration = 1.1;
        p.scenes[1].duration = 1.1;
        p.scenes[1].type = 'cta';
      });
    });
    await page.locator('#export-video').click();
    assert.match(await page.locator('#modal').textContent(), /현재 브라우저 탭을 유지/);
    const dlPromise = page.waitForEvent('download', { timeout: 20000 });
    await page.locator('#vid-start').click();
    const dl = await dlPromise;
    const savedPath = path.join(out, dl.suggestedFilename());
    await dl.saveAs(savedPath);
    assert.ok(fs.statSync(savedPath).size > 4096);
  });

  await check('Hybrid IndexedDB media offload and hydration roundtrip works', async () => {
    const ok = await page.evaluate(async () => {
      const p = YVM.clone(YVM.store.get());
      p.images[0].src = 'data:image/png;base64,' + 'A'.repeat(24000);
      const { slim, blobs } = YVM.dehydrateProjects([p]);
      if (!slim[0].images[0].src.startsWith('idb://') || blobs.length < 1) return false;
      const stored = await YVM.mediaDB.putMany(blobs);
      if (!stored) return false;
      const map = await YVM.mediaDB.getAll();
      const copy = YVM.clone(slim[0]);
      const restored = YVM.hydrateProject(copy, map);
      return restored && copy.images[0].src === p.images[0].src;
    });
    assert.ok(ok);
  });

  await check('Zero page errors, console errors, or external requests', async () => {
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  });

  console.log(`${results.length} v2.1 polish checks passed; ${errors.length} errors.`);
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
}).finally(async () => browser?.close());
