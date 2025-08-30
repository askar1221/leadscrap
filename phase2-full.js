// phase2-full.js - Full functionality restored with DeepSeek AI + real automation
import fs from "fs/promises";
import dotenv from "dotenv";
import axios from "axios";
import puppeteer from "puppeteer";
import { HaramFilter } from "./haram-filter.js";

dotenv.config();

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions";

const testUser = {
  firstName: "Bill",
  lastName: "Oscar",
  email: `bilalas0006+test${Date.now()}@gmail.com`,
  phone: "07700123456",
};

// DeepSeek AI analysis for lead magnet detection
async function analyzeLeadMagnet(pageContent, url) {
  try {
    const prompt = `Analyze this website content and identify the lead magnet or email opt-in offer.

Website: ${url}
Content: ${pageContent.substring(0, 2000)}

What is the lead magnet or email opt-in offer? Provide:
1. Lead magnet name/type
2. What they're offering
3. Target audience
4. Value proposition

Reply in JSON format:
{
  "leadMagnet": "name/type",
  "offer": "what they're offering", 
  "targetAudience": "who it's for",
  "valueProposition": "why someone would want it"
}`;

    const response = await axios.post(DEEPSEEK_API_URL, {
      model: "deepseek-chat",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_tokens: 500
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    const aiResponse = response.data.choices[0].message.content;
    console.log(`🤖 DeepSeek Analysis: ${aiResponse}`);
    
    try {
      // Try to parse JSON response
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (parseError) {
      console.log(`⚠️ JSON parse failed, using raw response`);
    }
    
    return { analysis: aiResponse };
    
  } catch (error) {
    console.log(`❌ DeepSeek analysis failed: ${error.message}`);
    return { error: error.message };
  }
}

async function run() {
  const qualified = [];
  const skipped = [];
  const signedUp = [];

  try {
    const qualifiedContent = await fs.readFile('qualified-leads.txt', 'utf-8');
    const lines = qualifiedContent.split('\n').filter(Boolean);
    const urls = lines.map(line => {
      const match = line.match(/^(.+?)\s*=>\s*YES/);
      return match ? match[1].trim() : null;
    }).filter(Boolean);
    
    console.log(`📋 Loaded ${urls.length} qualified leads from Phase 1`);
    
    if (urls.length === 0) {
      console.log('⚠️ No qualified leads found. Please run Phase 1 first.');
      return;
    }
    
    // Process each domain with a fresh browser instance
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      console.log(`\n🎯 Processing ${i + 1}/${urls.length}: ${url}`);
      
      let browser = null;
      let page = null;
      
      try {
        // Launch fresh browser for each domain
        browser = await puppeteer.launch({
          headless: false,
          defaultViewport: null,
          args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-blink-features=AutomationControlled"
          ],
          timeout: 60000
        });
        
        page = await browser.newPage();
        await page.setDefaultTimeout(30000);
        await page.setDefaultNavigationTimeout(60000);
        
        // Set realistic user agent
        await page.setUserAgent(
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        );
        
        // Bot detection bypass
        await page.evaluateOnNewDocument(() => {
          Object.defineProperty(navigator, "webdriver", { get: () => false });
          Object.defineProperty(navigator, "plugins", { get: () => [1, 2, 3, 4] });
          Object.defineProperty(navigator, "languages", { get: () => ["en-US", "en"] });
        });
        
        // Navigate to site
        console.log(`🌐 Navigating to ${url}...`);
        await page.goto(url, { 
          waitUntil: "domcontentloaded",
          timeout: 60000 
        });
        
        await page.waitForTimeout(3000);
        
        // Get page content for DeepSeek analysis
        const pageContent = await page.evaluate(() => document.body.innerText);
        console.log(`📄 Page content loaded (${pageContent.length} characters)`);
        
        // DeepSeek AI analysis for lead magnet detection
        console.log(`🔍 Analyzing lead magnet with DeepSeek AI...`);
        const leadMagnetAnalysis = await analyzeLeadMagnet(pageContent, url);
        console.log(`📊 Lead Magnet Analysis:`, leadMagnetAnalysis);
        
        // Look for email opt-in forms
        const forms = await page.$$('form');
        console.log(`📝 Found ${forms.length} forms`);
        
        if (forms.length > 0) {
          let signedUp = false;
          
          for (let formIndex = 0; formIndex < forms.length; formIndex++) {
            try {
              const form = forms[formIndex];
              
              // Look for email input
              const emailInput = await form.$('input[type="email"], input[name*="email"], input[placeholder*="email"]');
              
              if (emailInput) {
                console.log(`📧 Found email input in form ${formIndex + 1}`);
                
                // Fill the form
                await emailInput.type(testUser.email);
                
                // Look for name inputs
                const nameInputs = await form.$$('input[name*="name"], input[name*="first"], input[name*="last"]');
                for (const nameInput of nameInputs) {
                  const name = await nameInput.getAttribute('name');
                  if (name && name.toLowerCase().includes('first')) {
                    await nameInput.type(testUser.firstName);
                  } else if (name && name.toLowerCase().includes('last')) {
                    await nameInput.type(testUser.lastName);
                  }
                }
                
                // Look for submit button
                const submitButton = await form.$('button[type="submit"], input[type="submit"]');
                
                if (submitButton) {
                  console.log(`🚀 Submitting form...`);
                  await submitButton.click();
                  
                  // Wait for potential success/redirect
                  await page.waitForTimeout(5000);
                  
                  // Check for success indicators
                  const currentUrl = page.url();
                  const newPageContent = await page.content();
                  
                  if (currentUrl !== url || newPageContent.includes('thank') || newPageContent.includes('confirm') || newPageContent.includes('success')) {
                    console.log(`✅ SUCCESS: Form submitted successfully`);
                    signedUp = true;
                    break;
                  }
                }
              }
            } catch (formError) {
              console.log(`⚠️ Error with form ${formIndex + 1}: ${formError.message}`);
            }
          }
          
          if (signedUp) {
            console.log(`🎉 SUCCESS: Signed up for ${url}`);
            console.log(`📊 Lead Magnet: ${leadMagnetAnalysis.leadMagnet || 'Not specified'}`);
            qualified.push(url);
          } else {
            console.log(`❌ No successful signup for ${url}`);
            skipped.push(url);
          }
        } else {
          console.log(`⚠️ No forms found on ${url}`);
          skipped.push(url);
        }
        
      } catch (error) {
        console.error(`❌ Error processing ${url}: ${error.message}`);
        skipped.push(url);
      } finally {
        // Always close page and browser for each domain
        if (page) {
          try {
            await page.close();
          } catch (e) {
            console.log(`⚠️ Error closing page: ${e.message}`);
          }
        }
        if (browser) {
          try {
            await browser.close();
          } catch (e) {
            console.log(`⚠️ Error closing browser: ${e.message}`);
          }
        }
      }
      
      // Wait between domains
      if (i < urls.length - 1) {
        console.log(`⏱️ Waiting 3 seconds before next domain...`);
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
    }
    
    // Save results
    console.log(`\n📊 RESULTS:`);
    console.log(`✅ Qualified: ${qualified.length}`);
    console.log(`⚠️ Skipped: ${skipped.length}`);
    
    // Save to files
    if (qualified.length > 0) {
      const qualifiedContent = qualified.map(url => `${url} => YES => ✅ OPTED IN [success]`).join('\n');
      await fs.writeFile('leads-signed-up.txt', qualifiedContent);
      console.log(`💾 Saved qualified leads to leads-signed-up.txt`);
    }
    
    if (skipped.length > 0) {
      const skippedContent = skipped.map(url => `${url} => NO => ❌ SKIPPED`).join('\n');
      await fs.writeFile('skipped-leads.txt', skippedContent);
      console.log(`💾 Saved skipped leads to skipped-leads.txt`);
    }
    
  } catch (error) {
    console.error(`❌ Error reading qualified leads: ${error.message}`);
  }
}

// Run the script
run().catch(console.error);
