const puppeteer = require('puppeteer');
const chalk = require('chalk');

async function tryAlternativeApproach() {
    console.log(chalk.blue('🚀 Trying Alternative Approach...'));
    
    try {
        // Try with minimal configuration
        console.log(chalk.yellow('   Attempting to launch browser with minimal config...'));
        
        const browser = await puppeteer.launch({
            headless: false,
            args: ['--no-sandbox'],
            timeout: 30000
        });
        
        console.log(chalk.green('✅ Browser launched!'));
        
        const page = await browser.newPage();
        console.log(chalk.green('✅ Page created!'));
        
        // Try to navigate to a simple page first
        console.log(chalk.blue('   Testing navigation to Google...'));
        await page.goto('https://www.google.com', { timeout: 30000 });
        console.log(chalk.green('✅ Navigation successful!'));
        
        // Wait a bit
        await page.waitForTimeout(3000);
        
        // Now try the target site
        console.log(chalk.blue('   Now trying the target site...'));
        await page.goto('https://www.emilygoldyoga.com/', { timeout: 30000 });
        console.log(chalk.green('✅ Target site loaded!'));
        
        // Wait and keep browser open
        console.log(chalk.blue('⏳ Keeping browser open for 30 seconds...'));
        await page.waitForTimeout(30000);
        
        await browser.close();
        console.log(chalk.green('✅ Test completed successfully!'));
        
    } catch (error) {
        console.error(chalk.red('❌ Alternative approach failed:'), error.message);
        
        // Try one more time with different settings
        console.log(chalk.yellow('   Trying one more time with different settings...'));
        
        try {
            const browser2 = await puppeteer.launch({
                headless: false,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-gpu',
                    '--no-first-run',
                    '--no-zygote',
                    '--single-process'
                ],
                timeout: 30000
            });
            
            console.log(chalk.green('✅ Second attempt successful!'));
            
            const page2 = await browser2.newPage();
            await page2.goto('https://www.emilygoldyoga.com/', { timeout: 30000 });
            console.log(chalk.green('✅ Target site loaded on second attempt!'));
            
            // Keep open for 30 seconds
            console.log(chalk.blue('⏳ Keeping browser open for 30 seconds...'));
            await page2.waitForTimeout(30000);
            
            await browser2.close();
            
        } catch (error2) {
            console.error(chalk.red('❌ Second attempt also failed:'), error2.message);
            console.log(chalk.yellow('\n💡 This appears to be a system-level issue.'));
            console.log(chalk.gray('   Possible solutions:'));
            console.log(chalk.gray('   1. Check macOS Security & Privacy settings'));
            console.log(chalk.gray('   2. Try running from a different terminal'));
            console.log(chalk.gray('   3. Check if any security software is blocking the connection'));
            console.log(chalk.gray('   4. Try running: sudo node alternative-approach.js'));
        }
    }
}

tryAlternativeApproach();

