// search-ai-working.js - Working AI-powered search for business/fitness coaches
import fs from "fs";
import dotenv from "dotenv";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import axios from "axios";

dotenv.config();
puppeteer.use(StealthPlugin());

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

// Lead magnet types to target
const LEAD_MAGNET_TYPES = [
  'free guide',
  'free checklist', 
  'free template',
  'free masterclass',
  'free webinar',
  'free challenge',
  'free course',
  'free download',
  'free training',
  'free workshop',
  'free consultation',
  'free assessment',
  'free quiz',
  'free toolkit',
  'free resource',
  'free blueprint',
  'free workbook',
  'free planner',
  'free strategy session',
  'free discovery call'
];

// Function to load previously used queries to avoid repetition
function loadUsedQueries() {
  const usedQueriesFile = 'used-queries.txt';
  if (fs.existsSync(usedQueriesFile)) {
    const content = fs.readFileSync(usedQueriesFile, 'utf8');
    return content.split('\n').filter(line => line.trim());
  }
  return [];
}

// Function to save used queries
function saveUsedQueries(queries) {
  const usedQueriesFile = 'used-queries.txt';
  const existingQueries = loadUsedQueries();
  const allQueries = [...new Set([...existingQueries, ...queries])];
  fs.writeFileSync(usedQueriesFile, allQueries.join('\n'));
}

// Function to generate AI-powered search queries
async function generateSearchQueries() {
  console.log('🤖 Generating AI-powered search queries for HALAL coaches only...');
  
  const usedQueries = loadUsedQueries();
  console.log(`📋 Found ${usedQueries.length} previously used queries`);
  
  try {
    const prompt = `Generate 10 simple, effective Google search queries to find online coaches and course creators who offer lead magnets in exchange for email signups.

ONLY focus on these HALAL niches: ${HALAL_COACHING_NICHES.join(', ')}

And these lead magnet types: ${LEAD_MAGNET_TYPES.join(', ')}

Requirements:
- Use SIMPLE search terms that will find real results
- Format: "coaching niche" + "free" + "lead magnet type"
- Examples: "business coach free guide", "fitness coach free challenge", "health coach free webinar"
- Make queries broad enough to find actual results
- Focus on business, fitness, health, productivity, marketing coaches
- NO relationship, dating, or personal relationship content
- Keep it simple and effective

IMPORTANT: Avoid these previously used query patterns:
${usedQueries.slice(-10).join('\n')}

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
      max_tokens: 800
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
      queries = getFallbackQueries();
    }

    // Filter out queries that are too similar to previously used ones
    const filteredQueries = queries.filter(query => {
      return !usedQueries.some(usedQuery => {
        const similarity = calculateSimilarity(query.toLowerCase(), usedQuery.toLowerCase());
        return similarity > 0.7; // Skip if more than 70% similar
      });
    });

    console.log(`✅ Generated ${queries.length} queries, ${filteredQueries.length} after filtering duplicates`);
    return filteredQueries;

  } catch (error) {
    console.log('❌ AI query generation failed:', error.message);
    console.log('🔄 Using fallback queries...');
    return getFallbackQueries();
  }
}

// Simple similarity calculation
function calculateSimilarity(str1, str2) {
  const words1 = str1.split(' ');
  const words2 = str2.split(' ');
  const commonWords = words1.filter(word => words2.includes(word));
  return commonWords.length / Math.max(words1.length, words2.length);
}

// Fallback queries if AI fails - HALAL only
function getFallbackQueries() {
  const baseQueries = [
    "business coach free guide",
    "fitness coach free challenge", 
    "health coach free webinar",
    "online course creator lead magnet",
    "make money online coach download",
    "copywriting coach free template",
    "mindset coach free assessment",
    "career coach free consultation",
    "productivity coach free checklist",
    "entrepreneur coach free training",
    "marketing coach free toolkit",
    "sales coach free resource",
    "leadership coach free workshop",
    "wellness coach free guide",
    "yoga coach free class"
  ];
  
  // Add some randomization to avoid repetition
  return baseQueries.sort(() => Math.random() - 0.5).slice(0, 8);
}

// Function to check if URL is already processed
function isUrlAlreadyProcessed(url, processedUrls) {
  try {
    const domain = new URL(url).hostname;
    return processedUrls.some(processedUrl => {
      try {
        return new URL(processedUrl).hostname === domain;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

// Function to load previously processed URLs
function loadProcessedUrls() {
  const files = ['leads.txt', 'qualified-leads.txt', 'failed-opt-ins.txt', 'skipped-leads.txt', 'different-language-leads.txt'];
  const processedUrls = new Set();
  
  files.forEach(file => {
    if (fs.existsSync(file)) {
      const content = fs.readFileSync(file, 'utf8');
      const lines = content.split('\n');
      lines.forEach(line => {
        const url = line.split('\t')[0].trim(); // Get first column (URL)
        if (url && url.startsWith('http')) {
          processedUrls.add(url);
        }
      });
    }
  });
  
  return Array.from(processedUrls);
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

// Function to perform Google search using Puppeteer with better selectors
async function performGoogleSearch(query, page) {
  try {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=10`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    
    // Wait for results to load
    await page.waitForTimeout(3000);
    
    // Extract search results with multiple selectors
    const results = await page.evaluate(() => {
      const links = [];
      
      // Try multiple selectors for Google results
      const selectors = [
        'div.g a[href^="http"]',
        'a[href^="http"]',
        '.yuRUbf a[href^="http"]',
        '.g a[href^="http"]'
      ];
      
      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        elements.forEach((element, index) => {
          if (index < 10 && links.length < 10) { // Limit to 10 results
            const href = element.getAttribute('href');
            if (href && 
                !href.includes('google.com') && 
                !href.includes('youtube.com') && 
                !href.includes('facebook.com') && 
                !href.includes('linkedin.com') &&
                !href.includes('instagram.com') &&
                !href.includes('twitter.com')) {
              links.push({
                link: href,
                title: element.textContent?.trim() || 'No title'
              });
            }
          }
        });
        
        if (links.length > 0) break; // If we found results, stop trying other selectors
      }
      
      return links;
    });
    
    return { organic_results: results };
  } catch (error) {
    throw new Error(`Search failed: ${error.message}`);
  }
}

async function run() {
  console.log('🚀 Starting AI-Powered Lead Discovery System (HALAL COACHES ONLY)');
  console.log('===============================================================');
  
  // Load previously processed URLs to avoid duplicates
  const processedUrls = loadProcessedUrls();
  console.log(`📋 Found ${processedUrls.length} previously processed URLs`);
  
  // Generate AI-powered search queries
  const queries = await generateSearchQueries();
  
  if (queries.length === 0) {
    console.log('⚠️ No new queries generated. All queries may be too similar to previously used ones.');
    console.log('🔄 Consider clearing used-queries.txt or wait for more diverse AI generation.');
    return;
  }
  
  const browser = await puppeteer.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  
  const page = await browser.newPage();
  const qualified = [];
  const skipped = [];
  let duplicateCount = 0;
  let totalProcessed = 0;

  for (let i = 0; i < queries.length; i++) {
    const q = queries[i];
    console.log(`\n🔍 [${i + 1}/${queries.length}] Searching: ${q}`);
    
    try {
      const results = await performGoogleSearch(q, page);
      
      if (!results.organic_results || results.organic_results.length === 0) {
        console.log('   ⚠️ No results found for this query');
        continue;
      }

      console.log(`   📊 Found ${results.organic_results.length} results`);

      for (let r of results.organic_results) {
        const url = r.link;
        totalProcessed++;
        console.log(`   - Checking: ${url}`);
        
        // Skip if already processed
        if (isUrlAlreadyProcessed(url, processedUrls)) {
          console.log('   ⏭️ Already processed (skipping)');
          duplicateCount++;
          continue;
        }

        try {
          const newPage = await browser.newPage();
          await newPage.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
          const title = await newPage.title();

          if (title.includes("Cloudflare") || title.toLowerCase().includes("just a moment")) {
            console.log('   ⛔ Blocked by Cloudflare');
            skipped.push(url);
            await newPage.close();
            continue;
          }

          // Check if page has potential lead magnet indicators
          const hasIndicators = await hasLeadMagnetIndicators(newPage);

          if (hasIndicators) {
            console.log('   ✅ Page loaded with lead magnet indicators');
            qualified.push(url);
          } else {
            console.log('   ⚠️ Page loaded but no lead magnet indicators found');
            skipped.push(url);
          }
          
          await newPage.close();
          await new Promise((r) => setTimeout(r, 2000)); // 2 second delay between requests
          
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
  
  // Save AI-generated queries for reference and to prevent repetition
  saveUsedQueries(queries);
  fs.writeFileSync(`ai-queries-${timestamp}.txt`, queries.join('\n'));
  
  console.log('\n📊 DISCOVERY SUMMARY:');
  console.log('===================');
  console.log(`✅ New potential leads found: ${qualified.length}`);
  console.log(`⚠️ Skipped URLs: ${skipped.length}`);
  console.log(`⏭️ Duplicate URLs skipped: ${duplicateCount}`);
  console.log(`🔍 Total URLs processed: ${totalProcessed}`);
  console.log(`🤖 AI queries generated: ${queries.length}`);
  console.log(`📝 Results saved to leads.txt`);
  console.log(`💾 AI queries saved to ai-queries-${timestamp}.txt`);
  console.log(`📋 Used queries updated in used-queries.txt`);
  
  if (qualified.length > 0) {
    console.log('\n🎯 Ready for Phase 2 qualification!');
    console.log('Run: node phase2.cjs');
  } else {
    console.log('\n⚠️ No new leads found. Consider:');
    console.log('- Waiting for AI to generate more diverse queries');
    console.log('- Clearing used-queries.txt to reset query history');
    console.log('- Checking if all niches have been thoroughly searched');
  }
}

// Run the enhanced scraper
run().catch(console.error);
