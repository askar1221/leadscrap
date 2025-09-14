const { chromium } = require('playwright');
const chalk = require('chalk');

async function debugEmilyGold() {
    console.log(chalk.blue('🚀 Debugging Emily Gold Yoga...'));
    
    const browser = await chromium.launch({ 
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    
    // Set realistic user agent
    await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });
    
    console.log(chalk.blue('   Navigating to site...'));
    await page.goto('https://www.emilygoldyoga.com/');
    await page.waitForTimeout(3000);
    
    // Close any popups
    console.log(chalk.blue('   Checking for popups...'));
    try {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(1000);
    } catch (error) {
        console.log(chalk.yellow('   No popups to close'));
    }
    
    // Fill and submit form
    console.log(chalk.blue('   Filling email form...'));
    await page.fill('#email-yui_3_17_2_1_1526472207424_18496-field', 'bill.oscar@gmail.com');
    await page.waitForTimeout(1000);
    
    console.log(chalk.blue('   Submitting form...'));
    await page.click('button[type="submit"]');
    await page.waitForTimeout(5000);
    
    // Get all text on the page
    console.log(chalk.blue('   Analyzing page content...'));
    const pageText = await page.evaluate(() => document.body.textContent);
    
    console.log(chalk.cyan('\n=== PAGE TEXT AFTER SUBMISSION ==='));
    console.log(chalk.gray(pageText.substring(0, 2000))); // First 2000 chars
    console.log(chalk.cyan('=== END PAGE TEXT ===\n'));
    
    // Check for specific success indicators
    const successCheck = await page.evaluate(() => {
        const text = document.body.textContent.toLowerCase();
        
        // Look for actual success messages
        const successIndicators = [
            'thank you for subscribing',
            'subscription successful', 
            'successfully subscribed',
            'you have been subscribed',
            'welcome to our newsletter',
            'subscription confirmed',
            'email confirmed',
            'verification sent',
            'check your email',
            'you\'re now subscribed',
            'subscription complete',
            'welcome to the list'
        ];
        
        const foundSuccess = successIndicators.filter(indicator => text.includes(indicator));
        
        // Check form state
        const emailInput = document.querySelector('input[type="email"]');
        const formStillVisible = emailInput !== null;
        const formStillFilled = emailInput?.value.length > 0;
        
        // Check for CAPTCHA
        const hasCaptcha = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id]').length > 0;
        
        // Check for loading indicators
        const loadingIndicators = ['loading', 'please wait', 'processing', 'submitting', 'sending'];
        const hasLoading = loadingIndicators.some(indicator => text.includes(indicator));
        
        return {
            foundSuccess,
            formStillVisible,
            formStillFilled,
            hasCaptcha,
            hasLoading,
            emailValue: emailInput?.value || 'no email input found'
        };
    });
    
    console.log(chalk.cyan('=== SUCCESS CHECK RESULTS ==='));
    console.log(chalk.gray(`Found success indicators: ${successCheck.foundSuccess.length > 0 ? successCheck.foundSuccess.join(', ') : 'NONE'}`));
    console.log(chalk.gray(`Form still visible: ${successCheck.formStillVisible ? 'YES' : 'NO'}`));
    console.log(chalk.gray(`Form still filled: ${successCheck.formStillFilled ? 'YES' : 'NO'}`));
    console.log(chalk.gray(`Email value: "${successCheck.emailValue}"`));
    console.log(chalk.gray(`CAPTCHA detected: ${successCheck.hasCaptcha ? 'YES' : 'NO'}`));
    console.log(chalk.gray(`Loading detected: ${successCheck.hasLoading ? 'YES' : 'NO'}`));
    console.log(chalk.cyan('=== END SUCCESS CHECK ===\n'));
    
    // Determine actual result
    console.log(chalk.cyan('=== FINAL RESULT ANALYSIS ==='));
    
    if (successCheck.foundSuccess.length > 0) {
        console.log(chalk.green('🎉 REAL SUCCESS! Found actual success indicators!'));
        console.log(chalk.green(`   Success indicators: ${successCheck.foundSuccess.join(', ')}`));
    } else if (successCheck.hasCaptcha) {
        console.log(chalk.red('❌ CAPTCHA BLOCKED! Site is showing CAPTCHA.'));
    } else if (successCheck.formStillVisible && successCheck.formStillFilled) {
        console.log(chalk.yellow('⚠️  LIKELY FAILURE! Form is still visible and filled.'));
    } else if (successCheck.hasLoading) {
        console.log(chalk.yellow('⏳ STILL LOADING! Page is still processing.'));
    } else {
        console.log(chalk.yellow('❓ UNCLEAR RESULT! No clear success or failure indicators.'));
    }
    
    console.log(chalk.cyan('=== END ANALYSIS ===\n'));
    
    await browser.close();
}

debugEmilyGold().catch(console.error);
