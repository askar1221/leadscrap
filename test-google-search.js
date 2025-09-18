// test-google-search.js - Test Google search functionality
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";

puppeteer.use(StealthPlugin());

async function testGoogleSearch() {
  console.log('🔍 Testing Google search functionality...');
  
  const browser = await puppeteer.launch({ 
    headless: false, // Show browser to see what's happening
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  
  try {
    // Test with a simple query
    const query = "business coach free guide";
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    
    console.log(`Searching: ${searchUrl}`);
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    
    // Wait for results
    await page.waitForTimeout(5000);
    
    // Take a screenshot to see what we get
    await page.screenshot({ path: 'google-search-test.png' });
    console.log('📸 Screenshot saved as google-search-test.png');
    
    // Try to extract results
    const results = await page.evaluate(() => {
      const links = [];
      
      // Try different selectors
      const selectors = [
        'div.g a[href^="http"]',
        'a[href^="http"]',
        '.yuRUbf a[href^="http"]',
        '.g a[href^="http"]',
        'h3 a[href^="http"]'
      ];
      
      console.log('Trying selectors...');
      
      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        console.log(`Selector "${selector}" found ${elements.length} elements`);
        
        elements.forEach((element, index) => {
          if (index < 5) {
            const href = element.getAttribute('href');
            const text = element.textContent?.trim() || 'No title';
            console.log(`Found link: ${href} - ${text}`);
            
            if (href && 
                !href.includes('google.com') && 
                !href.includes('youtube.com') && 
                !href.includes('facebook.com') && 
                !href.includes('linkedin.com')) {
              links.push({
                link: href,
                title: text
              });
            }
          }
        });
        
        if (links.length > 0) {
          console.log(`Found ${links.length} valid links with selector: ${selector}`);
          break;
        }
      }
      
      return links;
    });
    
    console.log(`\n📊 Found ${results.length} results:`);
    results.forEach((result, index) => {
      console.log(`${index + 1}. ${result.title}`);
      console.log(`   ${result.link}\n`);
    });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await browser.close();
  }
}

testGoogleSearch().catch(console.error);
