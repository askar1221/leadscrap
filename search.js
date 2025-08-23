// search.js
import fs from "fs";
import dotenv from "dotenv";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import { getJson, config } from "serpapi";

dotenv.config();
puppeteer.use(StealthPlugin());

// Configure SerpAPI with the key
config.api_key = process.env.SERPAPI_KEY;

// Google search queries to find new leads
const queries = [
  "business coach free guide intitle:signup",
  "fitness coach free challenge site:.com",
  "muslim coach free webinar",
  "make money online coach download",
  "online course creator lead magnet",
  "life coach free masterclass",
  "copywriting coach free template"
];

// Phase 1: Pure discovery - no filtering needed

async function run() {
  const browser = await puppeteer.launch({ headless: true });
  const qualified = [];
  const skipped = [];

  for (let q of queries) {
    console.log(`\n🔍 Searching: ${q}`);
    const results = await getJson({ q, num: 3 });

    for (let r of results.organic_results || []) {
      const url = r.link;
      console.log(" - Checking:", url);

      try {
        const page = await browser.newPage();
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        const title = await page.title();

        if (title.includes("Cloudflare") || title.toLowerCase().includes("just a moment")) {
          console.log("   ⛔ Blocked by Cloudflare");
          skipped.push(url);
          await page.close();
          continue;
        }

        // Just check if page loads successfully - no content analysis needed
        console.log("   ✅ Page loaded successfully");
        qualified.push(url);
        
        await page.close();
        await new Promise((r) => setTimeout(r, 1000)); // Faster since no AI analysis
      } catch (err) {
        console.log("   ❌ Error:", err.message);
        skipped.push(url);
      }
    }
  }

  await browser.close();
  fs.writeFileSync("leads.txt", qualified.join("\n"));
  fs.writeFileSync("skipped-leads.txt", skipped.join("\n"));
  console.log(`\n✅ Found ${qualified.length} potential leads.`);
  console.log(`📝 Saved to leads.txt for Phase 2 analysis.`);
}

run();

