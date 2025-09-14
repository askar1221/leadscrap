const puppeteer = require('puppeteer');
const chalk = require('chalk');

async function simpleTest() {
    console.log('🧪 Simple Puppeteer Test with different settings...');
    
    try {
        console.log('🚀 Launching browser...');
        
        const browser = await puppeteer.launch({
            headless: false,
            args: [
                '--no-sandbox', 
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--remote-debugging-port=0',
                '--disable-background-timer-throttling',
                '--disable-backgrounding-occluded-windows',
                '--disable-renderer-backgrounding'
            ],
            ignoreDefaultArgs: ['--disable-extensions']
        });
        
        console.log('✅ Browser launched successfully!');
        
        const page = await browser.newPage();
        console.log('✅ Page created successfully!');
        
        await page.goto('https://www.google.com', { timeout: 30000 });
        console.log('✅ Navigated to Google successfully!');
        
        await page.waitForTimeout(3000);
        
        await browser.close();
        console.log('✅ Test completed successfully!');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        
        if (error.message.includes('ECONNRESET')) {
            console.log(chalk.yellow('\n💡 Connection Reset Issue Detected:'));
            console.log(chalk.gray('   This usually means:'));
            console.log(chalk.gray('   1. Firewall/Antivirus is blocking the connection'));
            console.log(chalk.gray('   2. Network configuration issue'));
            console.log(chalk.gray('   3. macOS security settings'));
            console.log(chalk.gray('\n   Try:'));
            console.log(chalk.gray('   1. Temporarily disable firewall/antivirus'));
            console.log(chalk.gray('   2. Check System Preferences > Security & Privacy'));
            console.log(chalk.gray('   3. Try running from a different network'));
        }
        
        console.error('Full error:', error);
    }
}

simpleTest();
