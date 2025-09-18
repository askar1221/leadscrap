const puppeteer = require('puppeteer');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const robustFormProcessor = require('./robust-form-processor.cjs');
require('dotenv').config();

// Configuration
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

// Test mode configuration
const TEST_MODE = {
  enabled: false, // Disable test mode to process leads.txt
  maxSitesToTest: 10, // Process first 10 leads for testing
  showDetailedLogs: true,
  fixedTestUrls: [
    'https://emilygoldyoga.com',
    'https://www.gregfaxon.com/blog/20k-coach',
    'https://ericpartaker.com'
  ]
};

// Lead qualification criteria
const QUALIFICATION_CRITERIA = {
  businessTypes: ['online coach', 'course creator', 'info product seller', 'digital educator', 'coach trainer', 'mentor', 'consultant', 'trainer', 'instructor', 'facilitator'],
  targetNiche: ['business coaching', 'personal development', 'marketing', 'entrepreneurship', 'health & wellness', 'fitness', 'mindfulness', 'productivity', 'coach training', 'mentoring', 'consulting', 'training', 'education'],
  haramKeywords: ['gambling', 'alcohol', 'casino', 'betting', 'lottery', 'illegal services'],
  minLeadMagnetValue: 'free guide, checklist, template, course, webinar, or newsletter'
};

// Function to read URLs from leads.txt
function readLeadsFromFile() {
  try {
    if (TEST_MODE.enabled) {
      console.log('🧪 TEST MODE: Using fixed test URLs');
      return TEST_MODE.fixedTestUrls;
    }
    
    if (fs.existsSync('leads.txt')) {
      const content = fs.readFileSync('leads.txt', 'utf8');
      const urls = content.split('\n').filter(line => line.trim() && line.startsWith('http'));
      console.log(`📖 Read ${urls.length} URLs from leads.txt`);
      return urls;
    } else {
      console.log('⚠️ leads.txt not found, using test URLs');
      return TEST_MODE.fixedTestUrls;
    }
  } catch (error) {
    console.log('❌ Error reading leads.txt:', error.message);
    console.log('⚠️ Falling back to test URLs');
    return TEST_MODE.fixedTestUrls;
  }
}

// Main execution function
async function main() {
  console.log('🚀 Starting Funnel Radar Phase 2 - Lead Qualification & Research');
  
  let browser;
  try {
    // Launch browser with stable configuration
    browser = await puppeteer.launch({ 
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-web-security',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding'
      ]
    });
    console.log('✅ Browser launched successfully');

    // Set reasonable timeouts
    const page = await browser.newPage();
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(30000);
    console.log('✅ Page created successfully');

    // Process URLs from leads.txt or test URLs
    const urlsToProcess = readLeadsFromFile();
    const maxUrls = TEST_MODE.enabled ? TEST_MODE.maxSitesToTest : urlsToProcess.length;
    
    console.log(`🔍 Processing ${Math.min(maxUrls, urlsToProcess.length)} URLs`);
      
      const results = [];
    const maxConcurrent = 1; // Process 1 URL at a time to avoid browser issues
    const processedDomains = new Set(); // Track domains we've already opted into
    
    // Process URLs sequentially to avoid browser issues
    for (let i = 0; i < Math.min(maxUrls, urlsToProcess.length); i++) {
      const url = urlsToProcess[i];
      console.log(`\n--- Processing (${i + 1}/${Math.min(maxUrls, urlsToProcess.length)}): ${url} ---`);
      
      try {
        // Create a new page for each URL to prevent "Requesting main frame too early" error
        let currentPage = page;
        if (i > 0) {
          console.log('🔄 Creating new page to avoid browser issues...');
          currentPage = await browser.newPage();
          currentPage.setDefaultTimeout(30000);
          currentPage.setDefaultNavigationTimeout(30000);
        }
        
        // Extract domain from URL
        const domain = new URL(url).hostname;
        
        // Skip if we've already processed this domain
        if (processedDomains.has(domain)) {
          console.log(`⏭️  Skipping ${url} - domain ${domain} already processed`);
          results.push({ 
            url, 
            status: 'SKIPPED', 
            reason: `Domain ${domain} already processed`,
            timestamp: new Date().toISOString()
          });
          continue;
        }
        
        // Use the single page for processing
        const result = await analyzeAndQualifyLead(currentPage, url, processedDomains);
          results.push(result);
        
        // Save results after each URL
        await saveResultsToFile(results);
        
        // Close extra pages to prevent memory issues
        if (i > 0 && currentPage !== page) {
          await currentPage.close();
        }
        
        // Small delay between URLs to be respectful
        if (i < Math.min(maxUrls, urlsToProcess.length) - 1) {
          console.log('⏱️ Waiting 3 seconds before next URL...');
          await new Promise(resolve => setTimeout(resolve, 3000));
        }
        
      } catch (error) {
        console.error(`❌ Error processing ${url}:`, error.message);
        results.push({ 
          url, 
          status: 'ERROR', 
          error: error.message,
          timestamp: new Date().toISOString()
        });
        
        // Close extra pages even on error
        if (i > 0 && currentPage !== page) {
          try {
            await currentPage.close();
          } catch (closeError) {
            // Ignore close errors
          }
        }
      }
    }
    
    // Final summary
    console.log('\n📊 FINAL RESULTS SUMMARY:');
    const qualified = results.filter(r => r.status === 'QUALIFIED');
    const rejected = results.filter(r => r.status === 'REJECTED');
    const errors = results.filter(r => r.status === 'ERROR');
    const needsOptInSearch = results.filter(r => r.status === 'NEEDS_OPT_IN_SEARCH');
    const skipped = results.filter(r => r.status === 'SKIPPED');
    const differentLanguage = results.filter(r => r.status === 'DIFFERENT_LANGUAGE');
    
    console.log(`✅ Qualified: ${qualified.length}`);
    console.log(`❌ Rejected: ${rejected.length}`);
    console.log(`⚠️ Errors: ${errors.length}`);
    console.log(`🔍 Need Opt-in Search: ${needsOptInSearch.length}`);
    console.log(`⏭️ Skipped (duplicate domains): ${skipped.length}`);
    console.log(`🌍 Different Language: ${differentLanguage.length}`);
    
    if (qualified.length > 0) {
      console.log('\n🎯 QUALIFIED LEADS:');
      qualified.forEach(r => {
        console.log(`   • ${r.url}`);
        console.log(`     Business: ${r.businessType}`);
        console.log(`     Niche: ${r.niche || 'Unknown'}`);
        console.log(`     Context: ${r.context || 'Unknown'}`);
        console.log(`     Lead Magnet: ${r.leadMagnet.title}`);
        console.log(`     Reason: ${r.qualificationReason}`);
      });
    }
    
    if (rejected.length > 0) {
      console.log('\n🚫 REJECTED LEADS:');
      rejected.forEach(r => {
        console.log(`   • ${r.url} - ${r.rejectionReason}`);
      });
    }
    
    if (needsOptInSearch.length > 0) {
      console.log('\n🔍 LEADS NEEDING OPT-IN SEARCH:');
      needsOptInSearch.forEach(r => {
        console.log(`   • ${r.url}`);
        console.log(`     Business: ${r.businessType}`);
        console.log(`     Niche: ${r.niche || 'Unknown'}`);
        console.log(`     Lead Magnet: ${r.leadMagnet?.title || 'Unknown'}`);
        console.log(`     Opt-in Issue: ${r.optInAttempt?.reason || r.optInError || 'Unknown'}`);
      });
    }
    
    if (differentLanguage.length > 0) {
      console.log('\n🌍 DIFFERENT LANGUAGE LEADS:');
      differentLanguage.forEach(r => {
        console.log(`   • ${r.url}`);
        console.log(`     Language: ${r.detectedLanguage || 'Unknown'}`);
        console.log(`     Reason: ${r.rejectionReason}`);
      });
    }

  } catch (error) {
    console.error('❌ Fatal error:', error);
  } finally {
    if (browser) {
      await browser.close();
      console.log('🔒 Browser closed');
    }
  }
}

// Main lead analysis and qualification function
async function analyzeAndQualifyLead(page, url, processedDomains) {
  try {
    console.log(`🌐 Analyzing ${url} for lead qualification...`);
    
    // Navigate to site with simple approach
    try {
      await page.goto(url, { 
        waitUntil: 'domcontentloaded', 
        timeout: 30000 
      });
      console.log('✅ Page loaded');
    } catch (navError) {
      console.log(`❌ Navigation failed: ${navError.message}`);
      throw new Error(`Navigation failed: ${navError.message}`);
    }

    // Wait for page to stabilize
    await waitMs(3000);
    
    // Step 0: Language detection
    console.log('🌍 Detecting page language...');
    const languageCheck = await detectLanguage(page);
    
    if (!languageCheck.isEnglish) {
      console.log(`❌ Non-English content detected (${languageCheck.detectedLang}) - rejecting`);
      return { 
        url, 
        status: 'DIFFERENT_LANGUAGE', 
        rejectionReason: `Non-English content detected: ${languageCheck.detectedLang} (${languageCheck.source})`,
        detectedLanguage: languageCheck.detectedLang,
        timestamp: new Date().toISOString()
      };
    }
    
    console.log('✅ English content confirmed');
    
    // Step 1: DeepSeek AI analysis for business type and niche
    console.log('🧠 Analyzing business with DeepSeek AI...');
    
    // Check if page is still valid
    try {
      const pageTitle = await page.title();
      console.log(`📄 Page title: ${pageTitle}`);
    } catch (error) {
      console.log(`❌ Page is not valid: ${error.message}`);
      throw new Error(`Page is not valid: ${error.message}`);
    }
    
    const businessAnalysis = await analyzeBusinessWithDeepSeek(page);
    
    if (!businessAnalysis.isTargetNiche) {
      console.log('❌ Not our target niche - rejecting');
      return { 
        url, 
        status: 'REJECTED', 
        rejectionReason: `Not target niche: ${businessAnalysis.reason}`,
        businessType: businessAnalysis.businessType,
        timestamp: new Date().toISOString()
      };
    }
    
    console.log(`✅ Target niche confirmed: ${businessAnalysis.businessType}`);
    
    // Step 2: Haram content check
    console.log('🕌 Checking for haram content...');
    const haramCheck = await checkForHaramContent(page);
    
    if (haramCheck.hasHaramContent) {
      console.log('❌ Haram content detected - rejecting');
      return { 
        url, 
        status: 'REJECTED', 
        rejectionReason: `Haram content: ${haramCheck.reason}`,
        businessType: businessAnalysis.businessType,
        timestamp: new Date().toISOString()
      };
    }
    
    console.log('✅ No haram content detected');
    
    // Step 3: Lead magnet analysis
    console.log('🎁 Analyzing lead magnet value...');
    const leadMagnetAnalysis = await analyzeLeadMagnet(page);
    
    if (!leadMagnetAnalysis.hasValuableLeadMagnet) {
      console.log('❌ No valuable lead magnet - rejecting');
      return {
        url,
        status: 'REJECTED', 
        rejectionReason: `No valuable lead magnet: ${leadMagnetAnalysis.reason}`,
        businessType: businessAnalysis.businessType,
        timestamp: new Date().toISOString()
      };
    }
    
    console.log(`✅ Valuable lead magnet found: ${leadMagnetAnalysis.title}`);
    
    // Step 3.5: Try to opt-in to the list
    console.log('📧 Attempting to opt-in to the list...');
    try {
      const processor = new robustFormProcessor();
      await processor.initialize();
      
      const optInResult = await processor.processSite(url, 'bill.oscar@gmail.com', 'Bill', 'Oscar');
      
      if (optInResult && optInResult.success) {
        console.log(`✅ Successfully opted in! Email: ${optInResult.email || 'bill.oscar@gmail.com'}`);
        await processor.close();
        
        // Mark domain as processed
        const domain = new URL(url).hostname;
        processedDomains.add(domain);
        console.log(`🏷️  Marked domain ${domain} as processed`);
        
        // Continue with qualification
      } else {
        console.log(`⚠️ Could not opt-in: ${optInResult?.reason || 'Unknown error'}`);
        await processor.close();
        // Mark as needs opt-in search
        return {
          url,
          status: 'NEEDS_OPT_IN_SEARCH',
          businessType: businessAnalysis.businessType,
          leadMagnet: leadMagnetAnalysis,
          qualificationReason: 'Qualified but needs opt-in search',
          niche: businessAnalysis.niche,
          timestamp: new Date().toISOString(),
          optInUrl: leadMagnetAnalysis.optInUrl || null,
          optInAttempt: optInResult
        };
      }
    } catch (optInError) {
      console.log(`❌ Opt-in attempt failed: ${optInError.message}`);
      // Mark as needs opt-in search
      return {
        url,
        status: 'NEEDS_OPT_IN_SEARCH',
        businessType: businessAnalysis.businessType,
        leadMagnet: leadMagnetAnalysis,
        qualificationReason: 'Qualified but opt-in failed',
        niche: businessAnalysis.niche,
        timestamp: new Date().toISOString(),
        optInUrl: leadMagnetAnalysis.optInUrl || null,
        optInError: optInError.message
      };
    }
    
    // Step 4: Final qualification check
    console.log('🔍 Final qualification check...');
    const finalQualification = await finalQualificationCheck(page, businessAnalysis, leadMagnetAnalysis);
    
    if (finalQualification.qualified) {
      console.log('✅ Lead QUALIFIED!');
      return {
        url,
        status: 'QUALIFIED',
        businessType: businessAnalysis.businessType,
        leadMagnet: leadMagnetAnalysis,
        qualificationReason: finalQualification.reason,
        niche: businessAnalysis.niche,
        timestamp: new Date().toISOString(),
        optInUrl: leadMagnetAnalysis.optInUrl || null // Track where opt-in was found
      };
    } else {
      console.log('❌ Lead rejected in final check');
      return {
        url,
        status: 'REJECTED',
        rejectionReason: finalQualification.reason,
        businessType: businessAnalysis.businessType,
        timestamp: new Date().toISOString()
      };
    }
    
  } catch (error) {
    console.error(`❌ Error analyzing ${url}:`, error.message);
    return { 
      url, 
      status: 'ERROR', 
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}

// DeepSeek AI analysis for business type and niche
async function analyzeBusinessWithDeepSeek(page) {
  try {
    const pageContent = await page.evaluate(() => {
      return {
        title: document.title || '',
        bodyText: document.body.innerText || '',
        headings: Array.from(document.querySelectorAll('h1, h2, h3')).map(h => h.innerText).join(' | '),
        metaDescription: document.querySelector('meta[name="description"]')?.content || ''
      };
    });
    
    const prompt = `Analyze this website and determine if it's an online coach, course creator, mentor, consultant, or info product business.

WEBSITE CONTENT:
Title: "${pageContent.title}"
Headings: "${pageContent.headings}"
Meta Description: "${pageContent.metaDescription}"
Body Text: "${pageContent.bodyText.substring(0, 3000)}..."

RESPOND IN THIS FORMAT:
IS_COACH: YES/NO
BUSINESS_TYPE: [What type of business this is - online coach, course creator, mentor, consultant, trainer, etc.]
NICHE: [What niche they operate in - business, health, fitness, marketing, etc.]
CONTEXT: [Brief description of what this business does and who they serve]
REASON: [Why you classified it this way - specific evidence from the content]

Focus on whether they teach, coach, mentor, consult, or sell educational content online. Include businesses that train other coaches or serve the coaching industry.`;

    if (!DEEPSEEK_API_KEY) {
      // Local heuristic fallback if no key
      const lowered = pageContent.bodyText.toLowerCase();
      const isTarget = /(course|coaching|coach|workshop|training|masterclass|newsletter|subscribe|opt.?in|mentor|consultant|instructor|facilitator)/.test(lowered);
      const hasNiche = /(business|marketing|entrepreneur|productivity|fitness|wellness|mindfulness|personal.?development|education|consulting)/.test(lowered);
      
      return { 
        isTargetNiche: isTarget && hasNiche, 
        businessType: isTarget ? 'Heuristic Analysis' : 'Not applicable',
        niche: hasNiche ? 'Detected via keywords' : 'Unknown',
        reason: isTarget && hasNiche ? 'Matches target criteria' : 'Does not match target criteria',
        aiResponse: 'No API key - using heuristic'
      };
    }

    const response = await axios.post(DEEPSEEK_API_URL, {
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 300,
      temperature: 0.1
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    const aiResponse = response.data.choices[0].message.content;
    console.log(`🤖 AI Response: ${aiResponse}`);
    
    // Parse AI response
    const lines = aiResponse.split('\n');
    let isCoach = false;
    let businessType = 'Unknown';
    let niche = 'Unknown';
    let context = 'Unknown';
    let reason = 'AI analysis';
    
    for (const line of lines) {
      if (line.startsWith('IS_COACH:')) {
        isCoach = line.split(':')[1]?.trim().toUpperCase() === 'YES';
      } else if (line.startsWith('BUSINESS_TYPE:')) {
        businessType = line.split(':')[1]?.trim() || 'Unknown';
      } else if (line.startsWith('NICHE:')) {
        niche = line.split(':')[1]?.trim() || 'Unknown';
      } else if (line.startsWith('CONTEXT:')) {
        context = line.split(':')[1]?.trim() || 'Unknown';
      } else if (line.startsWith('REASON:')) {
        reason = line.split(':')[1]?.trim() || 'AI analysis';
      }
    }
    
    return { isTargetNiche: isCoach, businessType, niche, context, reason, aiResponse };
    
  } catch (error) {
    console.error('❌ DeepSeek AI analysis failed:', error.message);
    // Fallback: simple heuristic if AI fails
    const pageContent = await page.evaluate(() => document.body.innerText || '');
    const lowered = pageContent.toLowerCase();
    const isTarget = /(course|coaching|coach|workshop|training|masterclass|newsletter|subscribe|mentor|consultant|instructor|facilitator)/.test(lowered);
    const hasNiche = /(business|marketing|entrepreneur|productivity|fitness|wellness|mindfulness|education|consulting)/.test(lowered);
    
            return {
      isTargetNiche: isTarget && hasNiche, 
      businessType: 'Heuristic (AI failed)', 
      niche: 'Unknown',
      reason: 'AI analysis failed, using fallback',
      aiResponse: 'Analysis failed'
    };
  }
}

// Check for haram content using DeepSeek AI
async function checkForHaramContent(page) {
  try {
    const content = await page.evaluate(() => {
      const bodyText = document.body.innerText || '';
      const title = document.title || '';
      const metaDesc = document.querySelector('meta[name="description"]')?.content || '';
      const headings = Array.from(document.querySelectorAll('h1, h2, h3')).map(h => h.innerText).join(' | ');
      
      return { bodyText, title, metaDesc, headings };
    });
    
    const prompt = `Check if this website contains haram (forbidden in Islam) content.

WEBSITE CONTENT:
Title: "${content.title}"
Headings: "${content.headings}"
Meta Description: "${content.metaDesc}"
Body Text: "${content.bodyText.substring(0, 4000)}..."

RESPOND IN THIS FORMAT:
HARAM: YES/NO
REASON: [Why this content is or isn't haram - be specific]
CONTEXT: [What type of content/business this is]

Check for: alcohol, gambling, adult content, dating sites, relationship apps, unethical practices, or other haram content.`;

    if (!DEEPSEEK_API_KEY) {
      // Fallback to basic check if no API key
      const allText = `${content.bodyText} ${content.title} ${content.metaDesc}`.toLowerCase();
      const haramIndicators = ['gambling', 'casino', 'alcohol', 'porn', 'adult', 'betting', 'dating', 'relationship', 'hookup', 'match'];
      const hasHaram = haramIndicators.some(indicator => allText.includes(indicator));
      
      return {
        hasHaramContent: hasHaram,
        reason: hasHaram ? 'Basic check found potential haram content' : 'Basic check passed',
        aiResponse: 'No API key - using basic fallback',
        confidence: 'LOW'
      };
    }

    const response = await axios.post(DEEPSEEK_API_URL, {
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 200,
      temperature: 0.1
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    const aiResponse = response.data.choices[0].message.content;
    console.log(`🤖 Haram Check AI Response: ${aiResponse}`);
    
    // Parse AI response
    const lines = aiResponse.split('\n');
    let haramResult = 'NO';
    let reason = 'AI analysis';
    let context = 'Unknown';
    
    for (const line of lines) {
      if (line.startsWith('HARAM:')) {
        haramResult = line.split(':')[1]?.trim() || 'NO';
      } else if (line.startsWith('REASON:')) {
        reason = line.split(':')[1]?.trim() || 'AI analysis';
      } else if (line.startsWith('CONTEXT:')) {
        context = line.split(':')[1]?.trim() || 'Unknown';
      }
    }
    
    const hasHaramContent = haramResult.toUpperCase() === 'YES';
    
    return {
      hasHaramContent,
      reason: hasHaramContent ? `Haram content detected: ${reason}` : `No haram content: ${reason}`,
      context,
      aiResponse
    };
    
  } catch (error) {
    console.error('❌ Haram content AI check failed:', error.message);
    // Fallback to basic check if AI fails
    const content = await page.evaluate(() => {
      const bodyText = document.body.innerText || '';
      const title = document.title || '';
      const metaDesc = document.querySelector('meta[name="description"]')?.content || '';
      return { bodyText, title, metaDesc };
    });
    
    const allText = `${content.bodyText} ${content.title} ${content.metaDesc}`.toLowerCase();
    const haramIndicators = ['gambling', 'casino', 'alcohol', 'porn', 'adult', 'betting', 'dating', 'relationship', 'hookup', 'match'];
    const hasHaram = haramIndicators.some(indicator => allText.includes(indicator));
    
    return {
      hasHaramContent: hasHaram,
      reason: hasHaram ? 'AI failed - basic check found potential haram content' : 'AI failed - basic check passed',
      aiResponse: 'AI analysis failed, using fallback',
      confidence: 'LOW'
    };
  }
}

// Analyze lead magnet value using DeepSeek AI
async function analyzeLeadMagnet(page) {
  try {
    // First, get the initial page analysis
    const leadMagnetInfo = await page.evaluate(() => {
      // Look for opt-in forms
      const forms = document.querySelectorAll('form');
      const emailInputs = document.querySelectorAll('input[type="email"], input[name*="mail" i]');
      let hasOptInForm = forms.length > 0 && emailInputs.length > 0;
      
      // Look for lead magnet content
      const leadMagnetSelectors = [
        'h1', 'h2', 'h3', '.title', '.headline', '[class*="title"]', '[class*="headline"]'
      ];
      
      let title = '';
      let description = '';
      
      for (const selector of leadMagnetSelectors) {
        const elements = document.querySelectorAll(selector);
        for (const el of elements) {
          const text = el.innerText.trim();
          if (text.length > 10 && text.length < 200 && !title) {
            title = text;
            break;
          }
        }
        if (title) break;
      }
      
      // Look for descriptions
      const descSelectors = ['.description', '.subtitle', '[class*="desc"]', 'p'];
      for (const selector of descSelectors) {
        const elements = document.querySelectorAll(selector);
        for (const el of elements) {
          const text = el.innerText.trim();
          if (text.length > 20 && text.length < 500 && !description) {
            description = text;
            break;
          }
        }
        if (description) break;
      }
      
      // Look for CTA buttons that might lead to opt-ins
      const ctaButtons = document.querySelectorAll('a, button');
      const hasCTAs = Array.from(ctaButtons).some(btn => {
        const text = btn.innerText.toLowerCase();
        return text.includes('download') || text.includes('get') || text.includes('free') || 
               text.includes('guide') || text.includes('access') || text.includes('sign up') ||
               text.includes('opt-in') || text.includes('newsletter') || text.includes('pdf') ||
               text.includes('ebook') || text.includes('checklist') || text.includes('template') ||
               text.includes('start') || text.includes('join') || text.includes('enroll');
      });
      
      // Get CTA button details for interactive testing
      const ctaButtonDetails = Array.from(ctaButtons)
        .filter(btn => {
          const text = btn.innerText.toLowerCase();
          return text.includes('download') || text.includes('get') || text.includes('free') || 
                 text.includes('guide') || text.includes('access') || text.includes('sign up') ||
                 text.includes('opt-in') || text.includes('newsletter') || text.includes('pdf') ||
                 text.includes('ebook') || text.includes('checklist') || text.includes('template') ||
                 text.includes('start') || text.includes('join') || text.includes('enroll');
        })
        .map(btn => ({
          text: btn.innerText.trim(),
          href: btn.href || null,
          type: btn.tagName.toLowerCase(),
          isClickable: btn.onclick || btn.href,
          priority: getButtonPriority(btn.innerText.toLowerCase())
        }));
      
      // Sort buttons by priority (most promising first)
      ctaButtonDetails.sort((a, b) => b.priority - a.priority);
      
      function getButtonPriority(text) {
        if (text.includes('free') && text.includes('pdf')) return 10; // Highest priority
        if (text.includes('free') && (text.includes('guide') || text.includes('course'))) return 9;
        if (text.includes('download') && text.includes('free')) return 8;
        if (text.includes('get') && text.includes('free')) return 7;
        if (text.includes('free')) return 6;
        if (text.includes('pdf') || text.includes('guide')) return 5;
        if (text.includes('download') || text.includes('get')) return 4;
        return 1; // Default priority
      }
      
      return {
        hasOptInForm,
        hasCTAs,
        ctaButtonDetails,
        title: title || 'Unknown',
        description: description || 'No description found',
        bodyText: document.body.innerText || ''
      };
    });
    
    // Now try to interact with CTA buttons to find hidden opt-ins
    let hasHiddenOptIn = false;
    let hiddenOptInDetails = null;
    let optInUrl = null; // Track where we found the opt-in form
    
    if (leadMagnetInfo.hasCTAs && !leadMagnetInfo.hasOptInForm) {
      console.log('🔍 Found CTA buttons but no visible form - checking for hidden opt-ins...');
      
      // Only test the top 2 most promising buttons to avoid infinite clicking
      const buttonsToTest = leadMagnetInfo.ctaButtonDetails.slice(0, 2);
      console.log(`  🎯 Testing top ${buttonsToTest.length} priority buttons: ${buttonsToTest.map(b => `"${b.text}"`).join(', ')}`);
      
      for (const button of buttonsToTest) {
        try {
          console.log(`  🖱️ Testing button: "${button.text}" (Priority: ${button.priority})`);
          
          if (button.href) {
            // If it's a link, navigate to it
            console.log(`    🔗 Following link: ${button.href}`);
            await page.goto(button.href, { waitUntil: 'domcontentloaded', timeout: 15000 });
            await page.waitForTimeout(2000);
            
            // Check if the new page has an opt-in form
            const newPageOptIn = await page.evaluate(() => {
              const forms = document.querySelectorAll('form');
              const emailInputs = document.querySelectorAll('input[type="email"], input[name*="mail" i]');
              return forms.length > 0 && emailInputs.length > 0;
            });
            
            if (newPageOptIn) {
              hasHiddenOptIn = true;
              hiddenOptInDetails = `Found opt-in form after clicking "${button.text}" button`;
              optInUrl = button.href;
              console.log(`  ✅ Found hidden opt-in form on linked page: ${button.href}`);
              break;
            } else {
              console.log(`    ❌ No opt-in form found on linked page`);
            }
          } else {
            // If it's a button, try clicking it
            try {
              console.log(`    🖱️ Clicking button on current page`);
              await page.click(`text="${button.text}"`);
              await page.waitForTimeout(2000);
              
              // Check if clicking revealed an opt-in form
              const revealedOptIn = await page.evaluate(() => {
                const forms = document.querySelectorAll('form');
                const emailInputs = document.querySelectorAll('input[type="email"], input[name*="mail" i]');
                return forms.length > 0 && emailInputs.length > 0;
              });
              
              if (revealedOptIn) {
                hasHiddenOptIn = true;
                hiddenOptInDetails = `Found opt-in form after clicking "${button.text}" button`;
                optInUrl = page.url(); // Current page URL after clicking
                console.log(`  ✅ Found hidden opt-in form after clicking button!`);
                break;
              } else {
                console.log(`    ❌ No opt-in form revealed after clicking`);
              }
            } catch (clickError) {
              console.log(`  ⚠️ Could not click button: ${clickError.message}`);
            }
          }
        } catch (buttonError) {
          console.log(`  ⚠️ Error testing button: ${buttonError.message}`);
        }
      }
      
      // If we navigated away, go back to original page for final analysis
      if (optInUrl && optInUrl !== page.url()) {
        console.log(`  🔄 Returning to original page for final analysis`);
        await page.goBack();
        await page.waitForTimeout(1000);
      }
    }
    
    const prompt = `Check if this website has a lead magnet (something valuable they offer in exchange for email).

WEBSITE CONTENT:
Title: "${leadMagnetInfo.title}"
Description: "${leadMagnetInfo.description}"
Has Opt-in Form: ${leadMagnetInfo.hasOptInForm ? 'YES' : 'NO'}
Has CTA Buttons: ${leadMagnetInfo.hasCTAs ? 'YES' : 'NO'}
Hidden Opt-in Found: ${hasHiddenOptIn ? 'YES' : 'NO'}
Hidden Opt-in Details: ${hiddenOptInDetails || 'NONE'}
Opt-in Found At URL: ${optInUrl || 'NONE'}
CTA Button Details: ${leadMagnetInfo.ctaButtonDetails ? JSON.stringify(leadMagnetInfo.ctaButtonDetails) : 'NONE'}
Body Text: "${leadMagnetInfo.bodyText.substring(0, 3000)}..."

RESPOND IN THIS FORMAT:
HAS_LEAD_MAGNET: YES/NO
WHAT_OFFERING: [What they're offering - guide, checklist, course, webinar, etc.]
REASON: [Why you think they do or don't have a lead magnet]

IMPORTANT: If they have CTA buttons (Download, Get Free, PDF, etc.) but no visible form, they likely have a lead magnet on another page or in a popup. Consider this in your analysis.`;

    if (!DEEPSEEK_API_KEY) {
      // Fallback to basic check if no API key
      const bodyText = leadMagnetInfo.bodyText.toLowerCase();
      const hasLeadMagnet = bodyText.includes('free') || 
                           bodyText.includes('download') || 
                           bodyText.includes('guide') || 
                           bodyText.includes('checklist') || 
                           bodyText.includes('template') || 
                           bodyText.includes('webinar') ||
                           bodyText.includes('newsletter') ||
                           bodyText.includes('opt-in');
      
            // Consider CTA buttons as potential lead magnets even without visible forms
      const isValuable = (leadMagnetInfo.hasOptInForm && hasLeadMagnet) || 
                         (leadMagnetInfo.hasCTAs && hasLeadMagnet);
      
      return {
        hasValuableLeadMagnet: isValuable,
        title: leadMagnetInfo.title,
        description: leadMagnetInfo.description,
        reason: isValuable ? 
          (leadMagnetInfo.hasOptInForm ? 'Has opt-in form and lead magnet content' : 'Has CTA buttons and lead magnet content - likely hidden opt-in') : 
          'No opt-in form or clear lead magnet content',
        leadMagnetType: hasLeadMagnet ? 'Detected via keywords' : 'Unknown',
        aiResponse: 'No API key - using enhanced fallback',
        confidence: 'MEDIUM',
        optInUrl: hasHiddenOptIn ? optInUrl : null
      };
    }

    const response = await axios.post(DEEPSEEK_API_URL, {
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 250,
      temperature: 0.1
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    const aiResponse = response.data.choices[0].message.content;
    console.log(`🤖 Lead Magnet AI Response: ${aiResponse}`);
    
    // Parse AI response
    const lines = aiResponse.split('\n');
    let hasLeadMagnet = false;
    let whatOffering = 'Unknown';
    let reason = 'AI analysis';
    
    for (const line of lines) {
      if (line.startsWith('HAS_LEAD_MAGNET:')) {
        hasLeadMagnet = line.split(':')[1]?.trim().toUpperCase() === 'YES';
      } else if (line.startsWith('WHAT_OFFERING:')) {
        whatOffering = line.split(':')[1]?.trim() || 'Unknown';
      } else if (line.startsWith('REASON:')) {
        reason = line.split(':')[1]?.trim() || 'AI analysis';
      }
    }
    
    return {
      hasValuableLeadMagnet: hasLeadMagnet,
      title: leadMagnetInfo.title,
      description: leadMagnetInfo.description,
      reason: hasLeadMagnet ? `Has lead magnet: ${reason}` : `No lead magnet: ${reason}`,
      leadMagnetType: whatOffering,
      aiResponse
    };
    
  } catch (error) {
    console.error('❌ Lead magnet AI analysis failed:', error.message);
    // Fallback to basic check if AI fails
    const bodyText = leadMagnetInfo?.bodyText?.toLowerCase() || '';
    const hasLeadMagnet = bodyText.includes('free') || 
                         bodyText.includes('download') || 
                         bodyText.includes('guide') || 
                         bodyText.includes('checklist') || 
                         bodyText.includes('template') || 
                         bodyText.includes('webinar') ||
                         bodyText.includes('newsletter') ||
                         bodyText.includes('opt-in');
    
    const isValuable = leadMagnetInfo?.hasOptInForm && hasLeadMagnet;
    
    return {
      hasValuableLeadMagnet: isValuable,
      title: leadMagnetInfo?.title || 'Analysis failed',
      description: leadMagnetInfo?.description || 'Could not analyze',
      reason: isValuable ? 'AI failed - basic check found lead magnet' : 'AI failed - basic check found no lead magnet',
      leadMagnetType: 'Unknown',
      aiResponse: 'AI analysis failed, using fallback',
      confidence: 'LOW'
    };
  }
}

// Final qualification check using DeepSeek AI
async function finalQualificationCheck(page, businessAnalysis, leadMagnetAnalysis) {
  try {
    // Get additional page quality metrics
    const pageQuality = await page.evaluate(() => {
      const hasProfessionalDesign = document.querySelectorAll('img, .logo, .header, .footer').length > 5;
      const hasContactInfo = document.body.innerText.toLowerCase().includes('contact') || 
                            document.body.innerText.toLowerCase().includes('email') ||
                            document.body.innerText.toLowerCase().includes('phone');
      const hasSocialProof = document.body.innerText.toLowerCase().includes('testimonial') || 
                            document.body.innerText.toLowerCase().includes('review') ||
                            document.body.innerText.toLowerCase().includes('client');
      const hasAboutPage = document.body.innerText.toLowerCase().includes('about') || 
                          document.body.innerText.toLowerCase().includes('story') ||
                          document.body.innerText.toLowerCase().includes('mission');
      
      return { hasProfessionalDesign, hasContactInfo, hasSocialProof, hasAboutPage };
    });
    
    const prompt = `Based on the analysis, should this website be accepted as a qualified lead?

ANALYSIS RESULTS:
Business Type: ${businessAnalysis.businessType}
Niche: ${businessAnalysis.niche || 'Unknown'}
Context: ${businessAnalysis.context || 'Unknown'}
Has Lead Magnet: ${leadMagnetAnalysis.hasValuableLeadMagnet ? 'YES' : 'NO'}
Lead Magnet: ${leadMagnetAnalysis.leadMagnetType || 'Unknown'}

RESPOND IN THIS FORMAT:
ACCEPT: YES/NO
REASON: [Why you accepted or rejected this lead - be specific]

Focus on whether this is a legitimate online coach/course creator with a lead magnet.`;

    if (!DEEPSEEK_API_KEY) {
      // Fallback to basic scoring if no API key
      let score = 0;
      let reasons = [];
      
      if (businessAnalysis.isTargetNiche) score += 3;
      if (leadMagnetAnalysis.hasValuableLeadMagnet) score += 2;
      if (pageQuality.hasProfessionalDesign) score += 1;
      if (pageQuality.hasContactInfo) score += 1;
      if (pageQuality.hasSocialProof) score += 1;
      
      const qualified = score >= 5;
      if (qualified) {
        reasons.push('High qualification score');
        if (businessAnalysis.isTargetNiche) reasons.push('Target niche confirmed');
        if (leadMagnetAnalysis.hasValuableLeadMagnet) reasons.push('Valuable lead magnet');
      } else {
        reasons.push(`Low qualification score: ${score}/8`);
        if (!businessAnalysis.isTargetNiche) reasons.push('Not target niche');
        if (!leadMagnetAnalysis.hasValuableLeadMagnet) reasons.push('No valuable lead magnet');
      }
      
      return {
        qualified,
        score,
        reason: reasons.join(' | '),
        aiResponse: 'No API key - using basic scoring',
        confidence: 'LOW'
      };
    }

    const response = await axios.post(DEEPSEEK_API_URL, {
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 300,
      temperature: 0.1
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    const aiResponse = response.data.choices[0].message.content;
    console.log(`🤖 Final Qualification AI Response: ${aiResponse}`);
    
    // Parse AI response
    const lines = aiResponse.split('\n');
    let acceptResult = 'NO';
    let reason = 'AI analysis';
    
    for (const line of lines) {
      if (line.startsWith('ACCEPT:')) {
        acceptResult = line.split(':')[1]?.trim() || 'NO';
      } else if (line.startsWith('REASON:')) {
        reason = line.split(':')[1]?.trim() || 'AI analysis';
      }
    }
    
    const qualified = acceptResult.toUpperCase() === 'YES';
    
    return {
      qualified,
      reason: qualified ? `Accepted: ${reason}` : `Rejected: ${reason}`,
      aiResponse
    };
    
  } catch (error) {
    console.error('❌ Final qualification AI check failed:', error.message);
    // Fallback to basic scoring if AI fails
    const pageQuality = await page.evaluate(() => {
      const hasProfessionalDesign = document.querySelectorAll('img, .logo, .header, .footer').length > 5;
      const hasContactInfo = document.body.innerText.toLowerCase().includes('contact') || 
                            document.body.innerText.toLowerCase().includes('email') ||
                            document.body.innerText.toLowerCase().includes('phone');
      const hasSocialProof = document.body.innerText.toLowerCase().includes('testimonial') || 
                            document.body.innerText.toLowerCase().includes('review') ||
                            document.body.innerText.toLowerCase().includes('client');
      
      return { hasProfessionalDesign, hasContactInfo, hasSocialProof };
    });
    
    // Simple fallback logic
    const qualified = businessAnalysis.isTargetNiche && leadMagnetAnalysis.hasValuableLeadMagnet;
    const reasons = [];
    
    if (qualified) {
      reasons.push('Basic check passed (AI failed)');
      if (businessAnalysis.isTargetNiche) reasons.push('Target niche confirmed');
      if (leadMagnetAnalysis.hasValuableLeadMagnet) reasons.push('Has lead magnet');
    } else {
      reasons.push('Basic check failed (AI failed)');
      if (!businessAnalysis.isTargetNiche) reasons.push('Not target niche');
      if (!leadMagnetAnalysis.hasValuableLeadMagnet) reasons.push('No lead magnet');
    }
    
    return {
      qualified,
      reason: reasons.join(' | '),
      aiResponse: 'AI analysis failed, using fallback'
    };
  }
}

// Save results to file
async function saveResultsToFile(results) {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `phase2-results-${timestamp}.json`;
    
    const data = {
      timestamp: new Date().toISOString(),
      totalAnalyzed: results.length,
      qualified: results.filter(r => r.status === 'QUALIFIED').length,
      rejected: results.filter(r => r.status === 'REJECTED').length,
      errors: results.filter(r => r.status === 'ERROR').length,
      results: results
    };
    
    fs.writeFileSync(filename, JSON.stringify(data, null, 2));
    console.log(`💾 Results saved to ${filename}`);
    
    // Save qualified leads to separate file with opt-in URL tracking
    const qualifiedLeads = results.filter(r => r.status === 'QUALIFIED');
    if (qualifiedLeads.length > 0) {
      const qualifiedContent = qualifiedLeads.map(lead => 
        `${lead.url}\t${lead.optInUrl || ''}\t${lead.businessType}\t${lead.niche || 'Unknown'}\t${lead.leadMagnet?.title || 'Unknown'}`
      ).join('\n');
      
      // Write header
      const header = 'Original URL\tOpt-in Found At URL\tBusiness Type\tNiche\tLead Magnet Title\n';
      fs.writeFileSync('qualified-leads.txt', header + qualifiedContent);
      console.log(`💾 Saved ${qualifiedLeads.length} qualified leads to qualified-leads.txt`);
    }
    
    // Save leads that need opt-in search
    const needsOptInSearch = results.filter(r => r.status === 'NEEDS_OPT_IN_SEARCH');
    if (needsOptInSearch.length > 0) {
      const needsOptInContent = needsOptInSearch.map(lead => 
        `${lead.url}\t${lead.optInUrl || ''}\t${lead.businessType}\t${lead.niche || 'Unknown'}\t${lead.leadMagnet?.title || 'Unknown'}\t${lead.optInAttempt?.reason || lead.optInError || 'N/A'}\t${lead.optInAttempt?.email || 'N/A'}`
      ).join('\n');
      
      // Write header
      const header = 'Original URL\tOpt-in Found At URL\tBusiness Type\tNiche\tLead Magnet Title\tOpt-in Issue\tAttempted Email\n';
      fs.writeFileSync('failed-opt-ins.txt', header + needsOptInContent);
      console.log(`💾 Saved ${needsOptInSearch.length} leads that need opt-in search to failed-opt-ins.txt`);
    }
    
    // Save different language leads
    const differentLanguage = results.filter(r => r.status === 'DIFFERENT_LANGUAGE');
    if (differentLanguage.length > 0) {
      const differentLanguageContent = differentLanguage.map(lead => 
        `${lead.url}\t${lead.detectedLanguage || 'Unknown'}\t${lead.rejectionReason || 'N/A'}`
      ).join('\n');
      
      // Write header
      const header = 'Original URL\tDetected Language\tRejection Reason\n';
      fs.writeFileSync('different-language-leads.txt', header + differentLanguageContent);
      console.log(`💾 Saved ${differentLanguage.length} different language leads to different-language-leads.txt`);
    }
    
  } catch (error) {
    console.error('❌ Failed to save results:', error.message);
  }
}

// Language detection function
async function detectLanguage(page) {
  try {
    const pageContent = await page.evaluate(() => {
      return {
        title: document.title || '',
        bodyText: document.body.innerText || '',
        htmlLang: document.documentElement.lang || '',
        metaLang: document.querySelector('meta[http-equiv="content-language"]')?.content || ''
      };
    });
    
    // Check HTML lang attribute first
    if (pageContent.htmlLang && !pageContent.htmlLang.startsWith('en')) {
      return { isEnglish: false, detectedLang: pageContent.htmlLang, source: 'html-lang' };
    }
    
    // Check meta content-language
    if (pageContent.metaLang && !pageContent.metaLang.startsWith('en')) {
      return { isEnglish: false, detectedLang: pageContent.metaLang, source: 'meta-lang' };
    }
    
    // Simple English detection based on common words
    const text = (pageContent.title + ' ' + pageContent.bodyText).toLowerCase();
    const englishWords = ['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'about', 'contact', 'email', 'phone', 'free', 'download', 'subscribe', 'newsletter'];
    const nonEnglishWords = ['le', 'la', 'les', 'de', 'du', 'des', 'et', 'ou', 'mais', 'dans', 'sur', 'à', 'pour', 'avec', 'par', 'est', 'sont', 'était', 'étaient', 'être', 'été', 'avoir', 'a', 'eu', 'faire', 'fait', 'sera', 'serait', 'pourrait', 'devrait', 'peut', 'pourrait', 'sur', 'contact', 'email', 'téléphone', 'gratuit', 'télécharger', 's\'abonner', 'newsletter'];
    
    const englishCount = englishWords.filter(word => text.includes(word)).length;
    const nonEnglishCount = nonEnglishWords.filter(word => text.includes(word)).length;
    
    // If more non-English words than English, consider it non-English
    if (nonEnglishCount > englishCount && nonEnglishCount > 5) {
      return { isEnglish: false, detectedLang: 'non-english', source: 'content-analysis' };
    }
    
    return { isEnglish: true, detectedLang: 'en', source: 'content-analysis' };
    
  } catch (error) {
    console.log(`⚠️ Language detection failed: ${error.message}`);
    return { isEnglish: true, detectedLang: 'unknown', source: 'fallback' };
  }
}

// Utility function for waiting
function waitMs(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Run the main function
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { analyzeAndQualifyLead, analyzeBusinessWithDeepSeek };

