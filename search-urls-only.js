// search-urls-only.js - Simple URL collection without browser automation
import fs from "fs";
import dotenv from "dotenv";
import { getJson, config } from "serpapi";
import axios from "axios";

dotenv.config();

// Configure SerpAPI with the key
config.api_key = process.env.SERPAPI_KEY;

// DeepSeek API configuration
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

// HALAL coaching niches only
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
  "entrepreneur coach free training",
  "leadership coach free masterclass",
  "sales coach free course",
  "marketing coach free strategy",
  "wellness coach free program",
  "yoga coach free class"
];

// Function to load used search phrases
function loadUsedSearchPhrases() {
  try {
    if (fs.existsSync('used-search-phrases.txt')) {
      return fs.readFileSync('used-search-phrases.txt', 'utf8').split('\n').filter(q => q.trim());
    }
  } catch (error) {
    console.log('⚠️ Could not load used search phrases file');
  }
  return [];
}

// Function to save used search phrases
function saveUsedSearchPhrases(phrases) {
  try {
    fs.writeFileSync('used-search-phrases.txt', phrases.join('\n'));
  } catch (error) {
    console.log('⚠️ Could not save used search phrases file');
  }
}

// Function to load used URLs
function loadUsedUrls() {
  try {
    if (fs.existsSync('used-leads.txt')) {
      return new Set(fs.readFileSync('used-leads.txt', 'utf8').split('\n').filter(url => url.trim()));
    }
  } catch (error) {
    console.log('⚠️ Could not load used leads file');
  }
  return new Set();
}

// Function to save used URLs
function saveUsedUrls(urls) {
  try {
    fs.writeFileSync('used-leads.txt', Array.from(urls).join('\n'));
  } catch (error) {
    console.log('⚠️ Could not save used leads file');
  }
}

// Function to generate AI-powered search queries
async function generateSearchQueries(usedPhrases = []) {
  console.log('🤖 Generating AI-powered search queries for HALAL coaches only...');
  
  try {
    const usedPhrasesText = usedPhrases.length > 0 ? `\n\nPreviously used search phrases (avoid repeating these):\n${usedPhrases.slice(-20).join('\n')}` : '';
    
    const prompt = `Generate 20 simple, effective Google search queries to find online coaches and course creators who offer lead magnets in exchange for email signups.

ONLY focus on these HALAL niches: ${HALAL_COACHING_NICHES.join(', ')}

Requirements:
- Use SIMPLE search terms that will find real results
- Format: "coaching niche" + "free" + "lead magnet type"
- Examples: "business coach free guide", "fitness coach free challenge", "health coach free webinar"
- Make queries broad enough to find actual results
- Focus on business, fitness, health, productivity, marketing coaches
- NO relationship, dating, or personal relationship content
- Keep it simple and effective
- Be creative and avoid repeating basic terms${usedPhrasesText}

Return ONLY a JSON array of search queries, no other text.`;

    const response = await axios.post(DEEPSEEK_API_URL, {
      model: 'deepseek-chat',
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.8, // Higher temperature for more creativity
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

    // Filter out already used search phrases
    const newQueries = queries.filter(q => !usedPhrases.includes(q));
    
    if (newQueries.length === 0) {
      console.log('⚠️ All AI queries were already used, generating fallback queries');
      queries = FALLBACK_QUERIES.filter(q => !usedPhrases.includes(q));
    } else {
      queries = newQueries;
    }

    console.log(`✅ Generated ${queries.length} new queries`);
    return queries;

  } catch (error) {
    console.log('❌ AI query generation failed:', error.message);
    console.log('🔄 Using fallback queries...');
    return FALLBACK_QUERIES.filter(q => !usedPhrases.includes(q));
  }
}

// Function to filter URLs that look like coaching websites
function isCoachingWebsite(url, title, snippet) {
  const coachingKeywords = [
    'coach', 'coaching', 'consultant', 'consulting', 'mentor', 'mentoring',
    'course', 'training', 'program', 'academy', 'institute', 'masterclass',
    'webinar', 'workshop', 'seminar', 'guide', 'ebook', 'download',
    'free', 'lead', 'magnet', 'opt-in', 'subscribe', 'newsletter'
  ];
  
  const urlLower = url.toLowerCase();
  const titleLower = title.toLowerCase();
  const snippetLower = snippet.toLowerCase();
  
  const hasCoachingKeywords = coachingKeywords.some(keyword => 
    urlLower.includes(keyword) || titleLower.includes(keyword) || snippetLower.includes(keyword)
  );
  
  // Exclude obvious non-coaching sites
  const excludeKeywords = [
    'wikipedia', 'youtube.com', 'facebook.com', 'linkedin.com', 'twitter.com',
    'instagram.com', 'pinterest.com', 'reddit.com', 'quora.com', 'medium.com',
    'pdfcoffee', 'scribd', 'slideshare', 'academia.edu', 'researchgate',
    'job', 'career', 'hiring', 'employment', 'recruiter'
  ];
  
  const hasExcludeKeywords = excludeKeywords.some(keyword => 
    urlLower.includes(keyword) || titleLower.includes(keyword)
  );
  
  return hasCoachingKeywords && !hasExcludeKeywords;
}

async function run() {
  console.log('🚀 Starting Enhanced HALAL Coach URL Collection');
  console.log('===============================================');
  console.log('📊 Getting 100 results per keyword × 20 queries for maximum lead coverage');
  console.log('🔄 Tracking used search phrases and URLs to avoid duplicates');
  console.log('');
  
  // Load previously used data
  const usedPhrases = loadUsedSearchPhrases();
  const usedUrls = loadUsedUrls();
  
  console.log(`📝 Previously used search phrases: ${usedPhrases.length}`);
  console.log(`🔗 Previously processed URLs: ${usedUrls.size}`);
  console.log('');

  // Generate AI-powered search queries
  const queries = await generateSearchQueries(usedPhrases);
  
  if (queries.length === 0) {
    console.log('⚠️ No new search phrases available. All phrases have been used.');
    console.log('🔄 Consider expanding the search criteria or waiting for new content.');
    return;
  }

  const allUrls = new Set(); // Use Set to avoid duplicates within this run
  const qualified = [];
  const skipped = [];
  let totalFound = 0;
  let newUrlsFound = 0;

  for (let i = 0; i < queries.length; i++) {
    const q = queries[i];
    console.log(`\n🔍 [${i + 1}/${queries.length}] Searching: ${q}`);
    
    try {
      const results = await getJson({ q, num: 100 }); // Get 100 results per query
      
      if (!results.organic_results || results.organic_results.length === 0) {
        console.log('   ⚠️ No results found for this query');
        continue;
      }

      console.log(`   📊 Found ${results.organic_results.length} results`);

      for (let r of results.organic_results) {
        const url = r.link;
        const title = r.title || '';
        const snippet = r.snippet || '';
        
        // Skip if we've already seen this URL in this run
        if (allUrls.has(url)) {
          console.log(`   ⏭️ Duplicate in this run: ${url}`);
          continue;
        }
        
        // Skip if we've processed this URL before
        if (usedUrls.has(url)) {
          console.log(`   ⏭️ Previously processed: ${url}`);
          continue;
        }
        
        allUrls.add(url);
        usedUrls.add(url);
        totalFound++;
        newUrlsFound++;
        
        // Check if this looks like a coaching website
        if (isCoachingWebsite(url, title, snippet)) {
          console.log(`   ✅ New coaching site: ${url}`);
          qualified.push({
            url,
            title,
            snippet,
            query: q
          });
        } else {
          console.log(`   ⚠️ Not coaching: ${url}`);
          skipped.push({
            url,
            title,
            snippet,
            reason: 'Not coaching related'
          });
        }
      }
      
      // Small delay between searches
      await new Promise(resolve => setTimeout(resolve, 1000));
      
    } catch (searchError) {
      console.log(`   ❌ Search error: ${searchError.message}`);
    }
  }
  
  // Save updated tracking data
  const updatedPhrases = [...usedPhrases, ...queries];
  saveUsedSearchPhrases(updatedPhrases);
  saveUsedUrls(usedUrls);
  
  // Save results
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
  // Save qualified URLs (fresh leads for Phase 2)
  const qualifiedUrls = qualified.map(item => item.url).join('\n');
  fs.writeFileSync("leads.txt", qualifiedUrls);
  
  // Save detailed results
  const detailedResults = {
    timestamp: new Date().toISOString(),
    totalFound,
    newUrlsFound,
    qualifiedCount: qualified.length,
    skippedCount: skipped.length,
    searchPhrasesUsed: queries,
    qualified: qualified,
    skipped: skipped
  };
  
  fs.writeFileSync(`search-results-${timestamp}.json`, JSON.stringify(detailedResults, null, 2));
  
  console.log('\n📊 DISCOVERY SUMMARY:');
  console.log('===================');
  console.log(`✅ New coaching leads found: ${qualified.length}`);
  console.log(`⚠️ Skipped URLs: ${skipped.length}`);
  console.log(`🔍 Total new URLs processed: ${newUrlsFound}`);
  console.log(`📝 Fresh leads saved to leads.txt`);
  console.log(`📊 Detailed results saved to search-results-${timestamp}.json`);
  console.log(`🔍 Search phrases used: ${queries.length}`);
  console.log(`📚 Total search phrases in database: ${updatedPhrases.length}`);
  
  if (qualified.length > 0) {
    console.log('\n🎯 Ready for Phase 2 qualification!');
    console.log('Run: node phase2.cjs');
    
    console.log('\n📋 Sample qualified leads:');
    qualified.slice(0, 5).forEach((item, index) => {
      console.log(`${index + 1}. ${item.title}`);
      console.log(`   ${item.url}`);
      console.log(`   Query: ${item.query}`);
      console.log('');
    });
  } else {
    console.log('\n⚠️ No new coaching leads found.');
    console.log('💡 All search results may have been previously processed.');
  }
}

// Run the search
run().catch(console.error);