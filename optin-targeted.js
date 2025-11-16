const { chromium } = require('playwright');
const fs = require('fs');

function now() {
  return new Date().toISOString();
}

async function findVisibleEmailInput(page) {
  // 1) Quick checks via Playwright locators
  const quickLocators = [
    page.getByPlaceholder(/email/i),
    page.locator('input[type="email"]'),
    page.locator('input[name*="email" i]'),
    page.locator('input[id*="email" i]'),
    page.locator('input[placeholder*="email" i]')
  ];
  for (const loc of quickLocators) {
    const count = await loc.count().catch(() => 0);
    for (let i = 0; i < count; i++) {
      const nth = loc.nth(i);
      if (await nth.isVisible().catch(() => false)) return nth;
    }
  }
  // 2) Evaluate in page: search visible inputs, including newsletter sections and shadow roots
  const selector = await page.evaluate(() => {
    function isVisible(el) {
      if (!el) return false;
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return el.offsetParent !== null &&
             style.visibility !== 'hidden' &&
             style.display !== 'none' &&
             parseFloat(style.opacity || '1') > 0 &&
             rect.width > 0 && rect.height > 0;
    }
    const keywords = ['newsletter', 'subscribe', 'join', 'email'];
    const candidates = [];
    function collect(root, weightBase = 0) {
      const inputs = root.querySelectorAll('input[type="email"], input[name*="email" i], input[id*="email" i], input[placeholder*="email" i]');
      inputs.forEach(el => {
        if (!isVisible(el)) return;
        let w = weightBase;
        const section = el.closest('section, form, div');
        const text = (section?.innerText || '').toLowerCase();
        if (keywords.some(k => text.includes(k))) w += 10;
        candidates.push({ el, w });
      });
      root.querySelectorAll('*').forEach(n => {
        if (n && n.shadowRoot) collect(n.shadowRoot, weightBase + 2);
      });
    }
    collect(document, 0);
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.w - a.w);
    const target = candidates[0].el;
    if (target.id) return `#${target.id}`;
    const name = target.getAttribute('name');
    if (name) return `input[name=\"${name}\"]`;
    return 'input[type=\"email\"]';
  }).catch(() => null);
  if (selector) {
    const loc = page.locator(selector);
    if (await loc.first().count() && await loc.first().isVisible().catch(() => false)) return loc.first();
  }
  // 3) Scroll and retry quick locators (for offscreen sections like footer)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
  await page.waitForTimeout(800);
  for (const loc of quickLocators) {
    const count = await loc.count().catch(() => 0);
    for (let i = 0; i < count; i++) {
      const nth = loc.nth(i);
      if (await nth.isVisible().catch(() => false)) return nth;
    }
  }
  return null;
}

async function clickLikelyPopupTriggers(page) {
  const texts = [
    'Sign Up', 'Subscribe', 'Request Info', 'Get Updates', 'Join', 'Get Free',
    'Download', 'Learn More', 'Get Access', 'Newsletter', 'Get Instant Access'
  ];
  for (const t of texts) {
    try {
      const btn = page.getByRole('button', { name: new RegExp(t, 'i') });
      if (await btn.count()) {
        if (await btn.first().isVisible()) {
          await btn.first().click({ timeout: 2000 });
          await page.waitForTimeout(1000);
          const email = await findVisibleEmailInput(page);
          if (email) return true;
        }
      }
    } catch {}
    try {
      const link = page.getByText(new RegExp(t, 'i'), { exact: false });
      if (await link.count()) {
        if (await link.first().isVisible()) {
          await link.first().click({ timeout: 2000 });
          await page.waitForTimeout(1000);
          const email = await findVisibleEmailInput(page);
          if (email) return true;
        }
      }
    } catch {}
  }
  return false;
}

async function findNearestSubmitFor(page, emailLocator) {
  // Evaluate in page: climb ancestors, find visible submit/button, avoid known bad classes
  const handle = await emailLocator.elementHandle();
  if (!handle) return null;
  const submitSelector = await page.evaluateHandle((el) => {
    function isVisible(e) {
      if (!e) return false;
      const style = window.getComputedStyle(e);
      const rect = e.getBoundingClientRect();
      return e.offsetParent !== null &&
             style.visibility !== 'hidden' &&
             style.display !== 'none' &&
             parseFloat(style.opacity || '1') > 0 &&
             rect.width > 0 && rect.height > 0;
    }
    function findIn(root) {
      const cands = Array.from(root.querySelectorAll('button, input[type="submit"]'));
      const filtered = cands.filter(btn => {
        const txt = (btn.textContent || '').toLowerCase();
        const cls = (btn.className || '').toLowerCase();
        if (!isVisible(btn)) return false;
        // Avoid obvious non-form submits
        if (cls.includes('search-bar__submit')) return false;
        if (cls.includes('modal__close') || txt === '×') return false;
        if (cls.includes('footer__title')) return false;
        return true;
      });
      // Prefer submit-type buttons
      filtered.sort((a, b) => {
        const aw = a.type === 'submit' ? 2 : 1;
        const bw = b.type === 'submit' ? 2 : 1;
        return bw - aw;
      });
      return filtered[0] || null;
    }
    // Climb up to 6 ancestors
    let cur = el;
    for (let i = 0; i < 6 && cur; i++) {
      const cand = findIn(cur);
      if (cand) return cand;
      cur = cur.parentElement;
    }
    // Fallback: search the closest form
    const form = el.closest('form');
    if (form) {
      const f = findIn(form);
      if (f) return f;
    }
    // Last fallback: page-level (may misfire)
    return findIn(document);
  }, handle);
  if (!submitSelector) return null;
  const submitEl = submitSelector.asElement();
  if (!submitEl) return null;
  return submitEl;
}

async function main() {
  const url = process.argv[2] || 'http://4endurance.co.uk/products/absolute-4endurance';
  const emailValue = process.argv[3] || 'bill.oscar@gmail.com';
  console.log(`[${now()}] Starting targeted opt-in for: ${url}`);

  const browser = await chromium.launch({
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage();
  await page.setExtraHTTPHeaders({
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);

    let emailInput = await findVisibleEmailInput(page);
    if (!emailInput) {
      console.log(`[${now()}] No visible email; trying popup triggers...`);
      await clickLikelyPopupTriggers(page);
      emailInput = await findVisibleEmailInput(page);
    }

    if (!emailInput) {
      console.log(`[${now()}] ❌ No email input found`);
      await browser.close();
      process.exit(1);
    }

    const sel = await emailInput.evaluate((el) => {
      // compute a robust selector
      if (el.id) return `#${el.id}`;
      const name = el.getAttribute('name');
      if (name) return `input[name="${name}"]`;
      return 'input[type="email"]';
    });

    console.log(`[${now()}] Typing into: ${sel}`);
    await emailInput.focus();
    await page.fill(sel, '');
    for (const ch of emailValue) {
      await page.keyboard.type(ch);
      await page.waitForTimeout(15 + Math.random() * 25);
    }
    await page.waitForTimeout(150);
    const readBack = await page.inputValue(sel).catch(() => '');
    console.log(`[${now()}] Readback: "${readBack}"`);
    await page.screenshot({ path: '/Users/bilal/opter/optin-before-submit.png', fullPage: false }).catch(() => {});

    const submitEl = await findNearestSubmitFor(page, emailInput);
    if (!submitEl) {
      console.log(`[${now()}] ❌ No submit found near email`);
      await browser.close();
      process.exit(1);
    }
    console.log(`[${now()}] Clicking submit near email...`);
    await submitEl.click().catch(async () => {
      // fallback
      await page.evaluate((btn) => btn.click(), submitEl);
    });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: '/Users/bilal/opter/optin-after-submit.png', fullPage: false }).catch(() => {});
    console.log(`[${now()}] ✅ Done (screenshots saved: optin-before-submit.png, optin-after-submit.png)`);
  } catch (e) {
    console.log(`[${now()}] ❌ Error: ${e.message}`);
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  main().catch(console.error);
}


