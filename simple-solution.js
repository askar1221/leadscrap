const puppeteer = require('puppeteer');
const chalk = require('chalk');

async function simpleSolution() {
    console.log(chalk.blue('🚀 Simple Solution - Let\'s get this working!'));
    
    try {
        // Try with the most basic configuration possible
        console.log(chalk.yellow('   Launching browser with basic config...'));
        
        const browser = await puppeteer.launch({
            headless: false,
            args: ['--no-sandbox', '--disable-setuid-sandbox'],
            timeout: 60000,
            slowMo: 100  // Add some delay to make it more stable
        });
        
        console.log(chalk.green('✅ Browser launched successfully!'));
        
        const page = await browser.newPage();
        console.log(chalk.green('✅ Page created!'));
        
        // Set a realistic user agent
        await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // Navigate to the target site
        console.log(chalk.blue('   Navigating to emilygoldyoga.com...'));
        await page.goto('https://www.emilygoldyoga.com/', { 
            waitUntil: 'domcontentloaded',
            timeout: 60000 
        });
        
        console.log(chalk.green('✅ Site loaded successfully!'));
        
        // Wait for page to load
        await page.waitForTimeout(3000);
        
        // Look for email forms
        console.log(chalk.blue('   Looking for email forms...'));
        
        const forms = await page.evaluate(() => {
            const foundForms = [];
            
            // Find all forms
            document.querySelectorAll('form').forEach((form, index) => {
                const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"]');
                const textInputs = form.querySelectorAll('input[type="text"]');
                const submitButtons = form.querySelectorAll('button, input[type="submit"]');
                
                if (emailInputs.length > 0 || (textInputs.length > 0 && submitButtons.length > 0)) {
                    foundForms.push({
                        index,
                        emailInputs: Array.from(emailInputs).map(input => ({
                            selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                            placeholder: input.placeholder
                        })),
                        textInputs: Array.from(textInputs).map(input => ({
                            selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                            placeholder: input.placeholder
                        })),
                        submitButtons: Array.from(submitButtons).map(button => ({
                            selector: button.id ? `#${button.id}` : button.tagName.toLowerCase(),
                            text: button.textContent?.trim()
                        }))
                    });
                }
            });
            
            return foundForms;
        });
        
        if (forms.length === 0) {
            console.log(chalk.red('❌ No email forms found'));
        } else {
            console.log(chalk.green(`✅ Found ${forms.length} form(s)!`));
            
            // Try to fill the first form
            const form = forms[0];
            console.log(chalk.blue('   Attempting to fill form...'));
            
            // Fill email input
            if (form.emailInputs.length > 0) {
                const emailInput = form.emailInputs[0];
                await page.focus(emailInput.selector);
                await page.waitForTimeout(500);
                await page.keyboard.type('bilalas0006@gmail.com');
                console.log(chalk.green('✅ Email filled!'));
            } else if (form.textInputs.length > 0) {
                // Try the first text input
                const textInput = form.textInputs[0];
                await page.focus(textInput.selector);
                await page.waitForTimeout(500);
                await page.keyboard.type('bilalas0006@gmail.com');
                console.log(chalk.green('✅ Email filled in text input!'));
            }
            
            // Wait a bit
            await page.waitForTimeout(2000);
            
            // Try to submit
            if (form.submitButtons.length > 0) {
                const submitButton = form.submitButtons[0];
                console.log(chalk.blue(`   Clicking submit button: ${submitButton.text}`));
                
                await page.click(submitButton.selector);
                console.log(chalk.green('✅ Form submitted!'));
                
                // Wait for response
                await page.waitForTimeout(3000);
            }
        }
        
        // Keep browser open so you can see what happened
        console.log(chalk.blue('⏳ Keeping browser open for 20 seconds...'));
        await page.waitForTimeout(20000);
        
        await browser.close();
        console.log(chalk.green('🎉 Process completed!'));
        
    } catch (error) {
        console.error(chalk.red('❌ Error:'), error.message);
        
        // If it's still a connection issue, let's try a different approach
        if (error.message.includes('socket hang up') || error.message.includes('ECONNRESET')) {
            console.log(chalk.yellow('\n💡 Connection issue detected. Let\'s try a different approach...'));
            
            // Try using a different method
            console.log(chalk.blue('   Trying with different browser settings...'));
            
            try {
                const browser2 = await puppeteer.launch({
                    headless: false,
                    args: [
                        '--no-sandbox',
                        '--disable-setuid-sandbox',
                        '--disable-dev-shm-usage',
                        '--disable-gpu',
                        '--no-first-run',
                        '--disable-extensions',
                        '--disable-plugins',
                        '--disable-images',
                        '--disable-javascript'
                    ],
                    timeout: 60000
                });
                
                console.log(chalk.green('✅ Second attempt successful!'));
                
                const page2 = await browser2.newPage();
                await page2.goto('https://www.emilygoldyoga.com/', { timeout: 60000 });
                console.log(chalk.green('✅ Site loaded on second attempt!'));
                
                // Keep open for 20 seconds
                await page2.waitForTimeout(20000);
                await browser2.close();
                
            } catch (error2) {
                console.error(chalk.red('❌ Second attempt failed:'), error2.message);
                console.log(chalk.yellow('\n🔧 Let\'s try one more approach...'));
                
                // Try with headless mode
                try {
                    const browser3 = await puppeteer.launch({
                        headless: true,
                        args: ['--no-sandbox', '--disable-setuid-sandbox']
                    });
                    
                    console.log(chalk.green('✅ Headless mode works!'));
                    
                    const page3 = await browser3.newPage();
                    await page3.goto('https://www.emilygoldyoga.com/', { timeout: 60000 });
                    console.log(chalk.green('✅ Site loaded in headless mode!'));
                    
                    // Get page content
                    const content = await page3.content();
                    console.log(chalk.blue('   Page loaded successfully in headless mode'));
                    
                    await browser3.close();
                    
                } catch (error3) {
                    console.error(chalk.red('❌ All attempts failed:'), error3.message);
                    console.log(chalk.yellow('\n💡 This appears to be a system-level issue.'));
                    console.log(chalk.gray('   The problem is likely:'));
                    console.log(chalk.gray('   1. macOS security settings blocking the connection'));
                    console.log(chalk.gray('   2. Firewall or antivirus software'));
                    console.log(chalk.gray('   3. Network configuration issue'));
                    console.log(chalk.gray('\n   Try:'));
                    console.log(chalk.gray('   1. Check System Preferences > Security & Privacy'));
                    console.log(chalk.gray('   2. Temporarily disable firewall'));
                    console.log(chalk.gray('   3. Try running from a different network'));
                }
            }
        }
    }
}

simpleSolution();

