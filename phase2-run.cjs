const puppeteer = require('puppeteer');
const axios = require('axios');
const fs = require('fs');
require('dotenv').config();

async function main() {
  console.log('🚀 Starting phase2-run (headless-safe)');
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      defaultViewport: { width: 1280, height: 800 },
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-web-security',
        '--disable-dev-shm-usage',
        '--remote-debugging-port=0'
      ]
    });
    console.log('✅ Browser launched');
    const page = await browser.newPage();
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(30000);
    const url = fs.readFileSync('/Users/bilal/opter/leads.txt', 'utf8').trim();
    console.log(`🌐 Navigating: ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    console.log('✅ Page loaded');
    await page.waitForTimeout(2000);
    console.log('🔍 Checking for visible email inputs...');
    const found = await page.evaluate(() => {
      const email = document.querySelector('input[type=\"email\"]');
      return !!(email && email.offsetParent !== null);
    });
    console.log(`📋 Visible email input: ${found ? 'YES' : 'NO'}`);
  } catch (e) {
    console.error('❌ phase2-run error:', e.message);
  } finally {
    if (browser) await browser.close();
    console.log('🔒 Browser closed');
  }
}

if (require.main === module) {
  main().catch(console.error);
}

