// auto-optin.js
import fs from 'fs';
import readline from 'readline';
import puppeteer from 'puppeteer';
import dotenv from 'dotenv';
dotenv.config();

const EMAIL_TO_USE = process.env.OPTIN_EMAIL || 'bilalas0006@gmail.com';

async function processLead(url) {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

  try {
    console.log(`🔍 Visiting ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });

    // Wait for basic form elements
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });

    // Type email
    await page.type('input[type="email"]', EMAIL_TO_USE, { delay: 100 });

    // Try submitting
    const form = await page.$('form');
    if (form) {
      await form.evaluate(f => f.submit());
      console.log(`✅ Opted in on ${url}`);
    } else {
      // Try click method
      const submitButton = await page.$('button[type="submit"], input[type="submit"]');
      if (submitButton) {
        await submitButton.click();
        console.log(`✅ Clicked submit on ${url}`);
      } else {
        throw new Error('No submit button found');
      }
    }

    await new Promise(r => setTimeout(r, 3000)); // Wait 3s post-submission
  } catch (err) {
    console.error(`❌ Failed on ${url}: ${err.message}`);
    fs.appendFileSync('optin-failed.txt', url + '\n');
  } finally {
    await browser.close();
  }
}

async function run() {
  const fileStream = fs.createReadStream('qualified-leads.txt');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  for await (const line of rl) {
    const [name, url] = line.split('\t');
    if (url) await processLead(url.trim());
  }
}

run();

