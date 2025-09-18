// search-simple-halal.js - Simple working search for HALAL coaches only
import fs from "fs";
import dotenv from "dotenv";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import { getJson, config } from "serpapi";
import axios from "axios";

dotenv.config();
puppeteer.use(StealthPlugin());

// Configure SerpAPI with the key
config.api_key = process.env.SERPAPI_KEY;

// DeepSeek API configuration
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

// HALAL coaching niches only - business, fitness, health, productivity
const HALAL_COACHING_NICHES = [
  'business coaching',
  'fitness coaching',
  'health coaching',
  'mindset coaching',
  'career coaching',
  'financial coaching',
  'productivity coaching',
  'leadership coaching',
  'sales coaching',
  'marketing coaching',
  'copywriting coaching',
  'course creation',
  'online business',
  'entrepreneurship',
  'personal development',
  'wellness coaching',
  'yoga coaching',
  'nutrition coaching',
  'weight loss coaching',
  'executive coaching',
  'team coaching',
  'communication coaching',
  'confidence coaching',
  'stress management coaching',
  'time management coaching',
  'goal setting coaching'
];

// Simple fallback queries - HALAL only
const FALLBACK_QUERIES = [
  "business coach free guide",
  "fitness coach free challenge", 
  "health coach free webinar",
  "online course creator lead magnet",
  "make money online coach download",
  "copywriting coach free template",
  "mindset coach free assessment",
  "career coach free consultation",
  "productivity coach free checklist",
  "entrepreneur coach free training"
];

// Function to generate AI-powered search queries
async function generateSearchQueries() {
  console.log('🤖 Generating AI-powered search queries for HALAL coaches only...');
  
  try {
    const prompt = `Generate 8 simple, effective Google search queries to find online coaches and course creators who offer lead magnets in exchange for email signups.

ONLY focus on these HALAL niches: ${HALAL_COACHING_NICHES.join(', ')}

Requirements:
- Use SIMPLE search terms that will find real results
- Format: "coaching niche" + "free" + "lead magnet type"
- Examples: "business coach free guide", "fitness coach free challenge", "health coach free webinar"
- Make queries broad enough to find actual results
- Focus on business, fitness, health, productivity, marketing coaches
- NO relationship, dating, or personal relationship content
- Keep it simple and effective

Return ONLY a JSON array of search queries, no other text.`;

    const response = await axios.post(DEEPSEEK_API_URL, {
      model: 'deepseek-chat',
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 600
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    const aiResponse = response.data.choices[0].message.content.trim();
    
    // Parse the JSON response
    let queries = [];
    try {
      // Clean up the response to extract JSON
      const jsonMatch = aiResponse.match(/\[.*\]/s);
      if (jsonMatch) {
        queries = JSON.parse(jsonMatch[0]);
      } else {
        // Fallback: try to parse the entire response
        queries = JSON.parse(aiResponse);
      }
    } catch (parseError) {
      console.log('⚠️ Could not parse AI response, using fallback queries');
      queries = FALLBACK_QUERIES;
    }

    console.log(`✅ Generated ${queries.length} queries`);
    return queries;

  } catch (error) {
    console.log('❌ AI query generation failed:', error.message);
    console.log('🔄 Using fallback queries...');
    return FALLBACK_QUERIES;
  }
}

// Function to check if page has lead magnet indicators
async function hasLeadMagnetIndicators(page) {
  try {
    return await page.evaluate(() => {
      const text = document.body.innerText.toLowerCase();
      const indicators = [
        'free', 'download', 'guide', 'checklist', 'template', 'masterclass',
        'webinar', 'challenge', 'course', 'training', 'workshop', 'consultation',
        'signup', 'subscribe', 'join', 'get access', 'lead magnet', 'opt-in',
        'newsletter', 'email list', 'exclusive', 'bonus', 'gift', 'special offer'
      ];
      
      const hasIndicators = indicators.some(indicator => text.includes(indicator));
      
      // Also check for form elements
      const hasForms = document.querySelectorAll('form, input[type="email"], input[placeholder*="email"], input[placeholder*="Email"]').length > 0;
      
      return hasIndicators || hasForms;
    });
  } catch (error) {
    return false;
  }
}

async function run() {
  console.log('🚀 Starting Simple HALAL Coach Search');
  console.log('=====================================');
  
  // Generate AI-powered search queries
  const queries = await generateSearchQueries();
  
  const browser = await puppeteer.launch({ 
    headless: true,
    args: [
      '--no-sandbox', 
      '--disable-setuid-sandbox', 
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--no-first-run',
      '--disable-extensions',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding'
    ],
    protocolTimeout: 120000
  });
  
  const qualified = [];
  const skipped = [];
  let totalProcessed = 0;

  for (let i = 0; i < queries.length; i++) {
    const q = queries[i];
    console.log(`\n🔍 [${i + 1}/${queries.length}] Searching: ${q}`);
    
    try {
      const results = await getJson({ q, num: 5 });
      
      if (!results.organic_results || results.organic_results.length === 0) {
        console.log('   ⚠️ No results found for this query');
        continue;
      }

      console.log(`   📊 Found ${results.organic_results.length} results`);

      for (let r of results.organic_results) {
        const url = r.link;
        totalProcessed++;
        console.log(`   - Checking: ${url}`);

        try {
          const page = await browser.newPage();
          await page.setDefaultTimeout(30000);
          
          await page.goto(url, { 
            waitUntil: "domcontentloaded", 
            timeout: 30000 
          });
          
          // Wait a bit for page to fully load
          await new Promise(resolve => setTimeout(resolve, 3000));
          
          const title = await page.title();

          if (title.includes("Cloudflare") || title.toLowerCase().includes("just a moment")) {
            console.log('   ⛔ Blocked by Cloudflare');
            skipped.push(url);
            await page.close();
            continue;
          }

          // Check if page has potential lead magnet indicators
          const hasIndicators = await hasLeadMagnetIndicators(page);

          if (hasIndicators) {
            console.log('   ✅ Page loaded with lead magnet indicators');
            qualified.push(url);
          } else {
            console.log('   ⚠️ Page loaded but no lead magnet indicators found');
            skipped.push(url);
          }
          
          await page.close();
          await new Promise((r) => setTimeout(r, 3000)); // 3 second delay between requests
          
        } catch (err) {
          console.log(`   ❌ Error: ${err.message}`);
          skipped.push(url);
        }
      }
      
    } catch (searchError) {
      console.log(`   ❌ Search error: ${searchError.message}`);
    }
  }

  await browser.close();
  
  // Save results
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.writeFileSync("leads.txt", qualified.join("\n"));
  fs.writeFileSync("skipped-leads.txt", skipped.join("\n"));
  
  console.log('\n📊 DISCOVERY SUMMARY:');
  console.log('===================');
  console.log(`✅ New potential leads found: ${qualified.length}`);
  console.log(`⚠️ Skipped URLs: ${skipped.length}`);
  console.log(`🔍 Total URLs processed: ${totalProcessed}`);
  console.log(`📝 Results saved to leads.txt`);
  
  if (qualified.length > 0) {
    console.log('\n🎯 Ready for Phase 2 qualification!');
    console.log('Run: node phase2.cjs');
  } else {
    console.log('\n⚠️ No new leads found.');
  }
}

// Run the search
run().catch(console.error);
