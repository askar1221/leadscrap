#!/usr/bin/env node

import fs from "fs";
import puppeteer from "puppeteer";
import dotenv from "dotenv";
import axios from "axios";
import { HaramFilter } from "./haram-filter.js";

dotenv.config();

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

const leadsRaw = fs.readFileSync("leads.txt", "utf-8").split("\n").filter(Boolean);

const leads = leadsRaw.map((line) => {
  const [maybeName, maybeUrl] = line.split(/\t|,| /);
  if (maybeUrl?.startsWith("http")) {
    return { name: maybeName.trim(), url: maybeUrl.trim() };
  } else {
    return { name: "", url: maybeName.trim() };
  }
});

function trimText(text, maxLength = 5000) {
  return text.replace(/\s+/g, " ").slice(0, maxLength);
}

async function analyzePageContent(content) {
  if (!DEEPSEEK_API_KEY) {
    return content.toLowerCase().includes('download') || content.toLowerCase().includes('free') || content.toLowerCase().includes('guide') ? 'YES - Has lead magnet indicators' : 'NO - No clear lead magnet';
  }

  try {
    const trimmed = trimText(content);
    const prompt = `Analyze this website content. Does it look like a COURSE CREATOR or INFO PRODUCT business that offers an EMAIL OPT-IN (free download, masterclass, newsletter)?

IMPORTANT: 
- Lead magnets (free ebooks just for email capture) do NOT count
- Must be actively selling digital products as their business model
- Online coaching businesses qualify
- In-person workshops/retreats do NOT qualify

Reply with just YES or NO and a short reason.`;

    const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: 'Marketing assistant analyzing websites for lead magnet opportunities.' },
        { role: 'user', content: `${prompt}\n\nWebsite content: ${trimmed}` }
      ],
      max_tokens: 100,
      temperature: 0.1
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    return response.data.choices[0].message.content;
  } catch (error) {
    console.log('❌ DeepSeek analysis failed, using basic analysis:', error.message);
    return content.toLowerCase().includes('download') || content.toLowerCase().includes('free') || content.toLowerCase().includes('guide') ? 'YES - Has lead magnet indicators' : 'NO - No clear lead magnet';
  }
}

async function run() {
  let browser;
  try {
    browser = await puppeteer.launch({ 
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      protocolTimeout: 60000, // 60 second timeout
      timeout: 60000
    });
  } catch (error) {
    console.error('❌ Failed to launch browser:', error.message);
    return;
  }
  
  const haramFilter = new HaramFilter();
  const qualified = [];
  const skipped = [];
  const haramBlocked = [];

  for (let lead of leads) {
    const { url, name } = lead;
    
    try {
      console.log(`\n🔍 Scanning: ${url}`);
      
      const page = await browser.newPage();
      
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2000);
        
        const title = await page.title();
        if (title.includes("Cloudflare") || title.toLowerCase().includes("just a moment")) {
          console.log(`⚠️ Skipped due to Cloudflare block: ${url}`);
          skipped.push(`${url} => CLOUDFLARE_BLOCKED`);
          continue;
        }

        const content = await page.evaluate(() => document.body.innerText);
        
        console.log(`🕌 Checking for haram content...`);
        const haramResult = await haramFilter.filterBusiness(content, url);
        
        if (haramResult.isHaram) {
          console.log(`❌ HARAM BLOCKED: ${url} - ${haramResult.haramReasons.join(', ')}`);
          haramBlocked.push(`${url} => HARAM: ${haramResult.haramReasons.join(', ')}`);
          continue;
        }
        
        const result = await analyzePageContent(content);
        console.log(`🔍 AI Verdict: ${result}`);

        if (result.toLowerCase().startsWith("yes")) {
          qualified.push(`${url} => ${result}`);
        } else {
          // Add non-qualified domains to skipped list
          skipped.push(`${url} => NOT_QUALIFIED: ${result}`);
        }
        
      } catch (pageError) {
        console.log(`⚠️ Page error for ${url}: ${pageError.message}`);
        skipped.push(`${url} => PAGE_ERROR`);
      }
      
      // Don't close page - let browser handle it
      
    } catch (err) {
      console.error(`❌ Error scanning ${url}:`, err.message);
      skipped.push(`${url} => ERROR: ${err.message}`);
    }
    
    // Wait between domains
    if (leads.indexOf(lead) < leads.length - 1) {
      console.log(`  ⏱️ Waiting 2 seconds before next domain...`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  await browser.close();

  fs.writeFileSync("qualified-leads.txt", qualified.join("\n"));
  fs.writeFileSync("skipped-leads.txt", skipped.join("\n"));
  fs.writeFileSync("haram-blocked.txt", haramBlocked.join("\n"));

  console.log(`\n✅ Done. Saved ${qualified.length} qualified leads to qualified-leads.txt`);
  console.log(`⚠️ Skipped ${skipped.length} leads to skipped-leads.txt`);
  console.log(`❌ Blocked ${haramBlocked.length} haram leads to haram-blocked.txt`);
}

run().catch(error => {
  console.error('❌ Error in main function:', error);
  process.exit(1);
});
