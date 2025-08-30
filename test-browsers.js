import puppeteer from 'puppeteer';

async function testBrowsers() {
  console.log('🔍 Testing different browser configurations...');
  
  // Test 1: Default (what worked before)
  try {
    console.log('\n🚀 Test 1: Default Puppeteer launch...');
    const browser1 = await puppeteer.launch({ headless: false });
    console.log('✅ Default launch worked!');
    await browser1.close();
  } catch (error) {
    console.log('❌ Default failed:', error.message);
  }
  
  // Test 2: With product specification
  try {
    console.log('\n🚀 Test 2: With product specification...');
    const browser2 = await puppeteer.launch({ 
      headless: false,
      product: 'chrome'
    });
    console.log('✅ Product chrome worked!');
    await browser2.close();
  } catch (error) {
    console.log('❌ Product chrome failed:', error.message);
  }
  
  // Test 3: With executable path detection
  try {
    console.log('\n🚀 Test 3: With executable path...');
    const browser3 = await puppeteer.launch({ 
      headless: false,
      executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    });
    console.log('✅ Executable path worked!');
    await browser3.close();
  } catch (error) {
    console.log('❌ Executable path failed:', error.message);
  }
  
  console.log('\n🔍 Browser detection complete!');
}

testBrowsers();
