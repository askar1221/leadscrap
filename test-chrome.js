import puppeteer from 'puppeteer';

async function testChrome() {
  try {
    console.log('🚀 Testing Chrome launch...');
    const browser = await puppeteer.launch({ 
      headless: false,
      defaultViewport: null
    });
    
    console.log('✅ Chrome launched successfully!');
    
    const page = await browser.newPage();
    console.log('✅ Page created successfully!');
    
    await page.goto('https://www.google.com');
    console.log('✅ Navigated to Google successfully!');
    
    // Keep browser open for 10 seconds so you can see it
    console.log('⏱️ Keeping browser open for 10 seconds...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    await browser.close();
    console.log('✅ Test completed successfully!');
    
  } catch (error) {
    console.error('❌ Chrome test failed:', error.message);
    
    if (error.message.includes('socket hang up')) {
      console.log('\n💡 SOLUTION: You need to install Chrome first!');
      console.log('1. Open Safari');
      console.log('2. Go to https://www.google.com/chrome/');
      console.log('3. Download and install Chrome');
      console.log('4. Then run this test again');
    }
  }
}

testChrome();
