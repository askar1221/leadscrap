// optinBot.js
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteer.use(StealthPlugin());

export async function extractWebsiteContent(url) {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Wait for the body to load
    await page.waitForSelector('body');

    // Extract just the visible text (to reduce GPT tokens)
    const content = await page.evaluate(() => {
      return document.body.innerText;
    });

    await browser.close();
    return content;
  } catch (err) {
    console.error(`❌ Error scraping ${url}:`, err.message);
    await browser.close();
    return null;
  }
}
