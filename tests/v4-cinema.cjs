// v4.0 E2E regression tests: Concept 2 Midnight Cinema Lounge pre-entry cover screen,
// skip-intro persistence, quick flows (Enter Studio / PRD / Samples / Revisit #intro),
// and harmonized inner Light & Dark Midnight Cinema Lounge design across desktop & mobile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(__dirname, '..');
const fileURL = p => 'file://' + encodeURI(p.replace(/\\/g, '/'));
const errors = [];
const external = [];
const results = [];
let browser;

async function check(name, fn) {
  await fn();
  results.push(name);
  console.log('PASS', name);
}

(async () => {
  await check('Static architecture: sw.js v4.0 precaches css/intro.css and index.html links intro.css', async () => {
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.ok(sw.includes("making-film-v4.0"), 'sw.js must use making-film-v4.0');
    assert.ok(sw.includes('./css/intro.css'), 'sw.js must precache ./css/intro.css');
    assert.ok(fs.existsSync(path.join(root, 'css/intro.css')), 'css/intro.css must exist');
    assert.ok(html.includes('href="css/intro.css"'), 'index.html must load css/intro.css');
  });

  browser = await chromium.launch({ headless: true, channel: process.env.YVM_BROWSER_CHANNEL || 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  context.on('page', page => {
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => { if (/^https?:/.test(req.url())) external.push(req.url()); });
  });

  const page = await context.newPage();
  await page.goto(fileURL(path.join(root, 'index.html')));

  await check('Fresh load renders full-bleed Concept 2 Midnight Cinema cover with projector mascot & golden ticket CTA', async () => {
    assert.ok(await page.locator('#cinema-intro').isVisible(), '#cinema-intro must be visible on fresh load');
    assert.ok(await page.locator('.intro-mascot-svg').isVisible(), 'projector mascot SVG must be visible');
    assert.ok(await page.locator('#enter-studio').isVisible(), 'golden ticket CTA #enter-studio must be visible');
    assert.ok(await page.locator('#intro-prd').isVisible(), '#intro-prd CTA must be visible');
    assert.ok(await page.locator('#intro-samples').isVisible(), '#intro-samples link must be visible');
    const state = await page.evaluate(() => ({
      introActive: document.body.classList.contains('intro-active'),
      topbarDisplay: getComputedStyle(document.querySelector('.topbar')).display,
      footerDisplay: getComputedStyle(document.querySelector('footer')).display,
      themeColor: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
      modalOpen: document.querySelector('#modal').open,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    assert.equal(state.introActive, true);
    assert.equal(state.topbarDisplay, 'none', 'topbar must be hidden on cover');
    assert.equal(state.footerDisplay, 'none', 'footer must be hidden on cover');
    assert.equal(state.themeColor, '#0d1426', 'mobile theme-color should match Midnight Cinema backdrop on cover');
    assert.equal(state.modalOpen, false, 'onboarding modal should not auto-cover the intro screen');
    assert.equal(state.overflow, false, 'desktop 1440px cover must have zero horizontal overflow');
  });

  await check('Responsive cover screen has zero horizontal overflow across 1024, 768, 390 and 360 widths', async () => {
    for (const [w, h] of [[1024, 768], [768, 900], [390, 844], [360, 740], [844, 390]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(40);
      const metrics = await page.evaluate(() => {
        const btn = document.querySelector('#enter-studio').getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          btnWidth: Math.round(btn.width),
          btnHeight: Math.round(btn.height)
        };
      });
      assert.equal(metrics.overflow, false, `cover overflow at ${w}x${h}`);
      assert.ok(metrics.btnHeight >= 44, `ticket CTA height >= 44px at ${w}x${h}, got ${metrics.btnHeight}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check('Golden ticket CTA enters harmonized Home studio and restores topbar, footer & theme-color', async () => {
    await page.locator('#enter-studio').click();
    assert.ok(await page.locator('#new-project').isVisible(), 'Home dashboard must be visible after entering');
    const state = await page.evaluate(() => {
      const rootStyle = getComputedStyle(document.documentElement);
      const bezelStyle = getComputedStyle(document.querySelector('.mock-player'));
      return {
        introActive: document.body.classList.contains('intro-active'),
        hash: location.hash,
        topbarDisplay: getComputedStyle(document.querySelector('.topbar')).display,
        themeColor: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
        goldToken: rootStyle.getPropertyValue('--gold').trim(),
        mockBg: bezelStyle.backgroundImage
      };
    });
    assert.equal(state.introActive, false);
    assert.equal(state.hash, '#home');
    assert.equal(state.topbarDisplay, 'flex');
    assert.equal(state.themeColor, '#3867f4');
    assert.ok(state.goldToken.length > 0, '--gold cinema token must be defined');
    assert.ok(state.mockBg.includes('gradient'), 'mock-player must use Midnight Cinema gradient');
  });

  await check('Dark Mode applies true Midnight Cinema Lounge palette and harmonizes Home & Editor', async () => {
    await page.locator('#theme-toggle').click();
    const darkTokens = await page.evaluate(() => {
      const rs = getComputedStyle(document.documentElement);
      return {
        bg: rs.getPropertyValue('--bg').trim().toLowerCase(),
        paper: rs.getPropertyValue('--paper').trim().toLowerCase(),
        gold: rs.getPropertyValue('--gold').trim().toLowerCase(),
        themeColor: document.querySelector('meta[name="theme-color"]').getAttribute('content')
      };
    });
    assert.equal(darkTokens.bg, '#0b1222', 'dark --bg should match Midnight Cinema Lounge');
    assert.equal(darkTokens.paper, '#141e36', 'dark --paper should match Midnight Cinema Lounge');
    assert.equal(darkTokens.gold, '#ffe08a', 'dark --gold should be champagne gold #ffe08a');
    assert.equal(darkTokens.themeColor, '#0b1220');

    await page.locator('[data-sample="history"]').click();
    await page.waitForSelector('.studio-bezel');
    const editorCheck = await page.evaluate(() => ({
      bezelBg: getComputedStyle(document.querySelector('.studio-bezel')).backgroundImage,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    assert.ok(editorCheck.bezelBg.includes('gradient'), 'editor studio bezel must render cinema gradient');
    assert.equal(editorCheck.overflow, false, 'dark editor must have zero overflow');
    await page.locator('#theme-toggle').click();
  });

  await check('Revisit cover via #intro topbar link, test #intro-prd and #intro-samples shortcuts', async () => {
    await page.locator('a.nav-intro').click();
    assert.ok(await page.locator('#cinema-intro').isVisible(), 'clicking nav-intro should reopen cover');
    await page.locator('#intro-prd').click();
    assert.ok(await page.locator('#modal[open]').isVisible(), '#intro-prd should open PRD import modal');
    assert.ok(await page.locator('#prd-text').isVisible(), 'PRD text input should be ready');
    await page.locator('#close-modal').click();

    await page.locator('a.nav-intro').click();
    assert.ok(await page.locator('#cinema-intro').isVisible());
    await page.locator('#intro-samples').click();
    assert.equal(await page.evaluate(() => location.hash), '#samples');
    assert.equal(await page.locator('[data-sample]').count(), 6);
  });

  await check('Skip-intro checkbox persists in localStorage across reload to root URL', async () => {
    await page.locator('a.nav-intro').click();
    await page.locator('#intro-skip').check();
    assert.equal(await page.evaluate(() => localStorage.getItem('yeopssam-skip-intro')), '1');
    await page.goto(fileURL(path.join(root, 'index.html')));
    assert.equal(await page.locator('#cinema-intro').count(), 0, 'root URL should skip intro when preference is enabled');
    assert.ok(await page.locator('#new-project').isVisible(), 'should land directly on Home dashboard');

    // Explicit #intro hash still lets user revisit cover and uncheck preference
    await page.locator('a.nav-intro').click();
    assert.ok(await page.locator('#cinema-intro').isVisible());
    assert.equal(await page.locator('#intro-skip').isChecked(), true);
    await page.locator('#intro-skip').uncheck();
    assert.equal(await page.evaluate(() => localStorage.getItem('yeopssam-skip-intro')), null);
  });

  await check('Tablet 768px and Mobile 360px topbars have zero overlap and zero overflow', async () => {
    await page.locator('#enter-studio').click();
    await page.setViewportSize({ width: 768, height: 900 });
    await page.waitForTimeout(60);
    const tab = await page.evaluate(() => {
      const brand = document.querySelector('.brand').getBoundingClientRect();
      const navIntro = document.querySelector('a.nav-intro').getBoundingClientRect();
      return {
        brandRight: Math.round(brand.right),
        navIntroLeft: Math.round(navIntro.left),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    });
    assert.ok(tab.brandRight < tab.navIntroLeft, `768px brand(${tab.brandRight}) must not overlap nav-intro(${tab.navIntroLeft})`);
    assert.equal(tab.overflow, false, '768px Home must have zero overflow');

    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(60);
    const mob = await page.evaluate(() => {
      const navIntro = document.querySelector('a.nav-intro');
      const brand = document.querySelector('.brand').getBoundingClientRect();
      const theme = document.querySelector('#theme-toggle').getBoundingClientRect();
      return {
        navIntroDisplay: getComputedStyle(navIntro).display,
        brandRight: Math.round(brand.right),
        themeLeft: Math.round(theme.left),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    });
    assert.equal(mob.navIntroDisplay, 'none', '.nav-intro must stay hidden on mobile <= 767px');
    assert.ok(mob.brandRight < mob.themeLeft, `360px topbar brand(${mob.brandRight}) must not overlap theme(${mob.themeLeft})`);
    assert.equal(mob.overflow, false, '360px Home must have zero overflow');
  });

  await check('Zero console errors, page errors, or third-party requests', async () => {
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  });

  console.log(`\nv4-cinema: ${results.length} checks passed; 0 errors.`);
})().catch(error => {
  console.error('FAIL', error);
  process.exitCode = 1;
}).finally(async () => {
  await browser?.close();
});
