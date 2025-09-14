const { chromium } = require('playwright');
const chalk = require('chalk');

async function smartDetectionSolution() {
    console.log(chalk.blue('🚀 Smart Detection Solution - Let\'s detect if it actually worked!'));
    
    try {
        // Launch browser with Playwright
        console.log(chalk.yellow('   Launching browser with Playwright...'));
        
        const browser = await chromium.launch({
            headless: false, // Keep it visible so you can see what's happening
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        
        console.log(chalk.green('✅ Browser launched successfully!'));
        
        const page = await browser.newPage();
        console.log(chalk.green('✅ Page created!'));
        
        // Set a realistic user agent
        await page.setExtraHTTPHeaders({
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        });
        
        // Navigate to the target site
        console.log(chalk.blue('   Navigating to emilygoldyoga.com...'));
        await page.goto('https://www.emilygoldyoga.com/', { 
            waitUntil: 'domcontentloaded',
            timeout: 60000 
        });
        
        console.log(chalk.green('✅ Site loaded successfully!'));
        
        // Wait for page to load completely
        await page.waitForTimeout(3000);
        
        // Look for email forms
        console.log(chalk.blue('   Scanning for email forms...'));
        
        const forms = await page.evaluate(() => {
            const foundForms = [];
            
            // Find all forms on the page
            document.querySelectorAll('form').forEach((form, index) => {
                const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"], input[placeholder*="email"]');
                const textInputs = form.querySelectorAll('input[type="text"]');
                const submitButtons = form.querySelectorAll('button, input[type="submit"], input[type="button"]');
                
                // Check if this looks like a subscription form
                const formText = form.textContent.toLowerCase();
                const isSubscriptionForm = formText.includes('subscribe') || 
                                        formText.includes('sign up') || 
                                        formText.includes('join') || 
                                        formText.includes('newsletter') ||
                                        formText.includes('email list');
                
                if ((emailInputs.length > 0 || (textInputs.length > 0 && isSubscriptionForm)) && submitButtons.length > 0) {
                    foundForms.push({
                        index,
                        emailInputs: Array.from(emailInputs).map(input => ({
                            selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                            placeholder: input.placeholder,
                            name: input.name,
                            id: input.id,
                            type: input.type,
                            value: input.value
                        })),
                        textInputs: Array.from(textInputs).map(input => ({
                            selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                            placeholder: input.placeholder,
                            name: input.name,
                            id: input.id,
                            type: input.type,
                            value: input.value
                        })),
                        submitButtons: Array.from(submitButtons).map(button => ({
                            selector: button.id ? `#${button.id}` : button.tagName.toLowerCase(),
                            text: button.textContent?.trim(),
                            type: button.type,
                            value: button.value
                        })),
                        isSubscriptionForm
                    });
                }
            });
            
            return foundForms;
        });
        
        if (forms.length === 0) {
            console.log(chalk.red('❌ No email forms found on the page'));
            return;
        }
        
        console.log(chalk.green(`✅ Found ${forms.length} email form(s)!`));
        
        // Process the first form
        const form = forms[0];
        console.log(chalk.cyan(`\n📋 Processing Form:`));
        console.log(chalk.gray(`   Email inputs: ${form.emailInputs.length}`));
        console.log(chalk.gray(`   Text inputs: ${form.textInputs.length}`));
        console.log(chalk.gray(`   Submit buttons: ${form.submitButtons.length}`));
        
        // Fill the form
        console.log(chalk.blue('   Filling form...'));
        
        let formFilled = false;
        
        // Fill email input
        if (form.emailInputs.length > 0) {
            const emailInput = form.emailInputs[0];
            console.log(chalk.blue(`   Filling email input: ${emailInput.selector}`));
            
            try {
                await page.fill(emailInput.selector, 'bilalas0006@gmail.com');
                console.log(chalk.green('✅ Email filled!'));
                formFilled = true;
            } catch (error) {
                console.log(chalk.yellow(`⚠️  Could not fill email input: ${error.message}`));
            }
        }
        
        if (formFilled) {
            // Wait a bit
            await page.waitForTimeout(2000);
            
            // Submit the form
            if (form.submitButtons.length > 0) {
                const submitButton = form.submitButtons[0];
                console.log(chalk.blue(`   Clicking submit button: ${submitButton.text || submitButton.selector}`));
                
                try {
                    // Click the submit button
                    await page.click(submitButton.selector);
                    console.log(chalk.green('✅ Form submitted!'));
                    
                    // Wait for response
                    await page.waitForTimeout(3000);
                    
                    // Smart detection of what happened
                    console.log(chalk.blue('   Analyzing response...'));
                    
                    const analysis = await page.evaluate(() => {
                        const pageText = document.body.textContent.toLowerCase();
                        const pageHTML = document.body.innerHTML.toLowerCase();
                        
                        // Success indicators
                        const successIndicators = [
                            'thank you', 'success', 'welcome', 'subscribed', 
                            'confirmed', 'you\'re in', 'subscription confirmed',
                            'email sent', 'check your email', 'verification',
                            'welcome to our', 'you have been subscribed',
                            'subscription successful', 'thank you for subscribing'
                        ];
                        
                        // Failure/block indicators
                        const failureIndicators = [
                            'captcha', 'verify you are human', 'robot', 'bot',
                            'security check', 'please verify', 'human verification',
                            'access denied', 'blocked', 'suspicious activity',
                            'too many requests', 'rate limit', 'try again later',
                            'invalid email', 'email already exists', 'already subscribed'
                        ];
                        
                        // Check for success
                        const hasSuccess = successIndicators.some(indicator => 
                            pageText.includes(indicator) || pageHTML.includes(indicator)
                        );
                        
                        // Check for failure/block
                        const hasFailure = failureIndicators.some(indicator => 
                            pageText.includes(indicator) || pageHTML.includes(indicator)
                        );
                        
                        // Check for CAPTCHA elements
                        const hasCaptcha = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id]').length > 0;
                        
                        // Check if form is still visible (might indicate failure)
                        const formStillVisible = document.querySelectorAll('form').length > 0;
                        
                        // Check for error messages
                        const errorMessages = document.querySelectorAll('.error, .alert, .warning, .message');
                        const hasErrors = Array.from(errorMessages).some(el => 
                            el.textContent.toLowerCase().includes('error') || 
                            el.textContent.toLowerCase().includes('invalid') ||
                            el.textContent.toLowerCase().includes('failed')
                        );
                        
                        return {
                            hasSuccess,
                            hasFailure,
                            hasCaptcha,
                            formStillVisible,
                            hasErrors,
                            pageText: pageText.substring(0, 500), // First 500 chars for debugging
                            successIndicators: successIndicators.filter(indicator => 
                                pageText.includes(indicator) || pageHTML.includes(indicator)
                            ),
                            failureIndicators: failureIndicators.filter(indicator => 
                                pageText.includes(indicator) || pageHTML.includes(indicator)
                            )
                        };
                    });
                    
                    // Analyze the results
                    console.log(chalk.cyan('\n🔍 Analysis Results:'));
                    
                    if (analysis.hasSuccess) {
                        console.log(chalk.green('🎉 SUCCESS! Form submission was successful!'));
                        console.log(chalk.green(`   Success indicators found: ${analysis.successIndicators.join(', ')}`));
                    } else if (analysis.hasFailure) {
                        console.log(chalk.red('❌ FAILURE! Form submission was blocked or failed!'));
                        console.log(chalk.red(`   Failure indicators found: ${analysis.failureIndicators.join(', ')}`));
                    } else if (analysis.hasCaptcha) {
                        console.log(chalk.yellow('⚠️  CAPTCHA DETECTED! The site is now showing a CAPTCHA.'));
                        console.log(chalk.yellow('   This means the site detected automated activity.'));
                    } else if (analysis.hasErrors) {
                        console.log(chalk.red('❌ ERRORS DETECTED! There are error messages on the page.'));
                    } else if (analysis.formStillVisible) {
                        console.log(chalk.yellow('⚠️  UNCLEAR RESULT! The form is still visible, which might indicate failure.'));
                    } else {
                        console.log(chalk.yellow('⚠️  UNCLEAR RESULT! Could not determine if submission was successful.'));
                    }
                    
                    // Show page content for debugging
                    console.log(chalk.blue('\n📄 Page content (first 500 chars):'));
                    console.log(chalk.gray(analysis.pageText));
                    
                    // Show specific indicators found
                    if (analysis.successIndicators.length > 0) {
                        console.log(chalk.green(`\n✅ Success indicators: ${analysis.successIndicators.join(', ')}`));
                    }
                    if (analysis.failureIndicators.length > 0) {
                        console.log(chalk.red(`\n❌ Failure indicators: ${analysis.failureIndicators.join(', ')}`));
                    }
                    
                } catch (error) {
                    console.log(chalk.yellow(`⚠️  Could not click submit button: ${error.message}`));
                }
            }
        }
        
        // Keep browser open for a bit so you can see what happened
        console.log(chalk.blue('\n⏳ Keeping browser open for 20 seconds so you can see what happened...'));
        await page.waitForTimeout(20000);
        
        await browser.close();
        console.log(chalk.green('🎉 Process completed!'));
        
    } catch (error) {
        console.error(chalk.red('❌ Error:'), error.message);
        console.error(chalk.red('Full error:'), error);
    }
}

smartDetectionSolution();

