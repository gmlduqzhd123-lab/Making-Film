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
  await check('Static architecture: sw.js v4.1 precaches css/intro.css and index.html links intro.css', async () => {
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.ok(sw.includes("making-film-v4.1"), 'sw.js must use making-film-v4.1');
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
      titleFont: getComputedStyle(document.querySelector('.intro-title')).fontFamily.toLowerCase(),
      modalOpen: document.querySelector('#modal').open,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }));
    assert.equal(state.introActive, true);
    assert.equal(state.topbarDisplay, 'none', 'topbar must be hidden on cover');
    assert.equal(state.footerDisplay, 'none', 'footer must be hidden on cover');
    assert.equal(state.themeColor, '#0d1426', 'mobile theme-color should match Midnight Cinema backdrop on cover');
    assert.ok(state.titleFont.includes('serif') || state.titleFont.includes('batang') || state.titleFont.includes('myungjo'), 'intro title must use editorial serif display stack');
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

  await check('Golden ticket CTA enters Midnight Cinema Dark-First Home with editorial serif, ticket CTA & mini projector empty state', async () => {
    await page.locator('#enter-studio').click();
    assert.ok(await page.locator('#new-project').isVisible(), 'Home dashboard must be visible after entering');
    assert.ok(await page.locator('.empty-cinema svg').isVisible(), 'Mini projector mascot empty state must be visible when no projects saved');
    const state = await page.evaluate(() => {
      const rootStyle = getComputedStyle(document.documentElement);
      const bezelStyle = getComputedStyle(document.querySelector('.mock-player'));
      const h1Style = getComputedStyle(document.querySelector('.hero h1'));
      return {
        theme: document.documentElement.dataset.theme,
        introActive: document.body.classList.contains('intro-active'),
        hash: location.hash,
        topbarDisplay: getComputedStyle(document.querySelector('.topbar')).display,
        themeColor: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
        bg: rootStyle.getPropertyValue('--bg').trim().toLowerCase(),
        paper: rootStyle.getPropertyValue('--paper').trim().toLowerCase(),
        gold: rootStyle.getPropertyValue('--gold').trim().toLowerCase(),
        h1Font: h1Style.fontFamily.toLowerCase(),
        hasTicketNotch: document.querySelector('#new-project').classList.contains('ticket-notch'),
        sprocketCount: document.querySelectorAll('.mock-sprocket').length,
        mockBg: bezelStyle.backgroundImage
      };
    });
    assert.equal(state.theme, 'dark', 'default inner theme must be dark-first Midnight Cinema');
    assert.equal(state.introActive, false);
    assert.equal(state.hash, '#home');
    assert.equal(state.topbarDisplay, 'flex');
    assert.equal(state.themeColor, '#0b1220');
    assert.equal(state.bg, '#0b1222', 'dark --bg should match Midnight Cinema Lounge');
    assert.equal(state.paper, '#141e36', 'dark --paper should match Midnight Cinema Lounge');
    assert.equal(state.gold, '#ffe08a', 'dark --gold should be champagne gold #ffe08a');
    assert.ok(state.h1Font.includes('serif') || state.h1Font.includes('batang') || state.h1Font.includes('myungjo'), 'Hero h1 must use editorial serif stack');
    assert.equal(state.hasTicketNotch, true, '#new-project CTA should have ticket-notch styling');
    assert.equal(state.sprocketCount, 2, '.mock-player should have top and bottom film sprockets');
    assert.ok(state.mockBg.includes('gradient'), 'mock-player must use Midnight Cinema gradient');
  });

  await check('Cream Daylight Light Mode toggle & Midnight Editor integrated console work cleanly', async () => {
    await page.locator('#theme-toggle').click();
    const lightTokens = await page.evaluate(() => {
      const rs = getComputedStyle(document.documentElement);
      return {
        theme: document.documentElement.dataset.theme,
        bg: rs.getPropertyValue('--bg').trim().toLowerCase(),
        paper: rs.getPropertyValue('--paper').trim().toLowerCase(),
        themeColor: document.querySelector('meta[name="theme-color"]').getAttribute('content')
      };
    });
    assert.equal(lightTokens.theme, 'light');
    assert.equal(lightTokens.bg, '#faf8f3', 'light --bg should be Cream Daylight #faf8f3');
    assert.equal(lightTokens.paper, '#fffdf9', 'light --paper should be Cream Paper #fffdf9');
    assert.equal(lightTokens.themeColor, '#3867f4');

    // Toggle back to Midnight Cinema Dark Mode and inspect Editor
    await page.locator('#theme-toggle').click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');

    await page.locator('[data-sample="history"]').click();
    await page.waitForSelector('.studio-bezel');
    const editorCheck = await page.evaluate(() => {
      const bezel = document.querySelector('.studio-bezel');
      const controls = bezel.querySelector('.vp-controls');
      const sprocket = document.querySelector('.timeline-sprocket');
      return {
        bezelBg: getComputedStyle(bezel).backgroundImage,
        controlsBg: controls ? getComputedStyle(controls).backgroundColor : '',
        hasSprocket: Boolean(sprocket),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1
      };
    });
    assert.ok(editorCheck.bezelBg.includes('gradient'), 'editor studio bezel must render cinema gradient');
    assert.ok(editorCheck.controlsBg && editorCheck.controlsBg !== 'rgb(255, 255, 255)' && editorCheck.controlsBg !== 'rgb(255, 253, 249)', `integrated dark console should not be opaque light surface, got ${editorCheck.controlsBg}`);
    assert.equal(editorCheck.hasSprocket, true, 'timeline must render film sprocket strip');
    assert.equal(editorCheck.overflow, false, 'dark editor must have zero overflow');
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
