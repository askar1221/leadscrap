const { chromium } = require('playwright');
const chalk = require('chalk');

async function deepseekAnalysisSolution() {
    console.log(chalk.blue('🚀 DeepSeek Analysis Solution - Let\'s get accurate results!'));
    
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
        
        // Check for and close any popups/modals
        console.log(chalk.blue('   Checking for popups/modals...'));
        
        const popupInfo = await page.evaluate(() => {
            const popupSelectors = [
                '.popup', '.modal', '.overlay', '.scrim', '.yui-popup-container-node',
                '.lightbox', '.dialog', '.popup-container', '.modal-container',
                '[class*="popup"]', '[class*="modal"]', '[class*="overlay"]'
            ];
            
            const foundPopups = [];
            
            popupSelectors.forEach(selector => {
                const elements = document.querySelectorAll(selector);
                elements.forEach((element, index) => {
                    if (element.offsetParent !== null) {
                        foundPopups.push({
                            selector,
                            className: element.className,
                            id: element.id,
                            visible: element.offsetParent !== null
                        });
                    }
                });
            });
            
            const closeButtons = document.querySelectorAll('.close, .close-button, .popup-close, .modal-close, [class*="close"]');
            const closeButtonInfo = Array.from(closeButtons).map(button => ({
                className: button.className,
                id: button.id,
                text: button.textContent?.trim(),
                visible: button.offsetParent !== null
            }));
            
            return {
                foundPopups,
                closeButtons: closeButtonInfo
            };
        });
        
        if (popupInfo.foundPopups.length > 0) {
            console.log(chalk.yellow(`⚠️  Found ${popupInfo.foundPopups.length} popup(s)/modal(s)`));
            
            // Try to close popups
            if (popupInfo.closeButtons.length > 0) {
                console.log(chalk.blue('   Attempting to close popups...'));
                
                for (const closeButton of popupInfo.closeButtons) {
                    if (closeButton.visible) {
                        try {
                            await page.click(`.${closeButton.className.split(' ')[0]}`);
                            console.log(chalk.green(`✅ Closed popup using button: ${closeButton.className}`));
                            await page.waitForTimeout(1000);
                            break;
                        } catch (error) {
                            console.log(chalk.yellow(`⚠️  Could not close popup: ${error.message}`));
                        }
                    }
                }
            } else {
                // Try pressing Escape key
                console.log(chalk.blue('   Trying to close popups with Escape key...'));
                await page.keyboard.press('Escape');
                await page.waitForTimeout(1000);
            }
        }
        
        // Look for email forms
        console.log(chalk.blue('   Scanning for email forms...'));
        
        const forms = await page.evaluate(() => {
            const foundForms = [];
            
            document.querySelectorAll('form').forEach((form, index) => {
                const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"], input[placeholder*="email"]');
                const textInputs = form.querySelectorAll('input[type="text"]');
                const submitButtons = form.querySelectorAll('button, input[type="submit"], input[type="button"]');
                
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
                            value: button.value,
                            className: button.className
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
                    await page.click(submitButton.selector, { timeout: 5000 });
                    console.log(chalk.green('✅ Form submitted!'));
                    
                    // Wait for response
                    await page.waitForTimeout(3000);
                    
                    // Get comprehensive page data for analysis
                    console.log(chalk.blue('   Collecting page data for analysis...'));
                    
                    const pageData = await page.evaluate(() => {
                        // Get all visible text content
                        const allText = document.body.textContent;
                        
                        // Get form-specific content
                        const forms = document.querySelectorAll('form');
                        const formTexts = Array.from(forms).map(form => form.textContent);
                        
                        // Get any success/error messages
                        const messages = document.querySelectorAll('.message, .alert, .notification, .success, .error, .warning, .confirmation');
                        const messageTexts = Array.from(messages).map(msg => msg.textContent);
                        
                        // Get page title and URL
                        const title = document.title;
                        const url = window.location.href;
                        
                        // Check for CAPTCHA elements
                        const captchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id], .captcha, .verification');
                        const hasCaptcha = captchaElements.length > 0;
                        
                        // Check if form is still visible
                        const emailInputs = document.querySelectorAll('input[type="email"], input[name*="email"]');
                        const formStillVisible = emailInputs.length > 0;
                        const formStillFilled = Array.from(emailInputs).some(input => input.value.length > 0);
                        
                        return {
                            allText: allText.substring(0, 2000), // First 2000 chars
                            formTexts: formTexts.map(text => text.substring(0, 500)),
                            messageTexts,
                            title,
                            url,
                            hasCaptcha,
                            formStillVisible,
                            formStillFilled,
                            captchaCount: captchaElements.length
                        };
                    });
                    
                    // Display the collected data
                    console.log(chalk.cyan('\n📄 Page Analysis Data:'));
                    console.log(chalk.gray(`   Title: ${pageData.title}`));
                    console.log(chalk.gray(`   URL: ${pageData.url}`));
                    console.log(chalk.gray(`   Has CAPTCHA: ${pageData.hasCaptcha} (${pageData.captchaCount} elements)`));
                    console.log(chalk.gray(`   Form still visible: ${pageData.formStillVisible}`));
                    console.log(chalk.gray(`   Form still filled: ${pageData.formStillFilled}`));
                    
                    if (pageData.messageTexts.length > 0) {
                        console.log(chalk.blue('   Messages found:'));
                        pageData.messageTexts.forEach((msg, index) => {
                            console.log(chalk.gray(`     ${index + 1}. ${msg}`));
                        });
                    }
                    
                    // Show form texts
                    if (pageData.formTexts.length > 0) {
                        console.log(chalk.blue('   Form content:'));
                        pageData.formTexts.forEach((text, index) => {
                            console.log(chalk.gray(`     Form ${index + 1}: ${text}`));
                        });
                    }
                    
                    // Show first part of page content
                    console.log(chalk.blue('\n📄 Page content (first 1000 chars):'));
                    console.log(chalk.gray(pageData.allText.substring(0, 1000)));
                    
                    // Simple analysis based on common patterns
                    console.log(chalk.cyan('\n🔍 Simple Analysis:'));
                    
                    const lowerText = pageData.allText.toLowerCase();
                    
                    // Look for success indicators
                    const successPatterns = [
                        'thank you', 'success', 'welcome', 'subscribed', 'confirmed',
                        'you\'re in', 'subscription confirmed', 'email sent', 'check your email',
                        'welcome to our', 'you have been subscribed', 'subscription successful'
                    ];
                    
                    const foundSuccessPatterns = successPatterns.filter(pattern => lowerText.includes(pattern));
                    
                    if (foundSuccessPatterns.length > 0) {
                        console.log(chalk.green('🎉 SUCCESS INDICATORS FOUND!'));
                        console.log(chalk.green(`   Found: ${foundSuccessPatterns.join(', ')}`));
                    } else {
                        console.log(chalk.yellow('⚠️  No clear success indicators found'));
                    }
                    
                    // Look for failure indicators
                    const failurePatterns = [
                        'captcha', 'verify you are human', 'robot', 'bot',
                        'security check', 'please verify', 'human verification',
                        'access denied', 'blocked', 'suspicious activity',
                        'too many requests', 'rate limit', 'try again later',
                        'invalid email', 'email already exists', 'already subscribed'
                    ];
                    
                    const foundFailurePatterns = failurePatterns.filter(pattern => lowerText.includes(pattern));
                    
                    if (foundFailurePatterns.length > 0) {
                        console.log(chalk.red('❌ FAILURE INDICATORS FOUND!'));
                        console.log(chalk.red(`   Found: ${foundFailurePatterns.join(', ')}`));
                    } else {
                        console.log(chalk.green('✅ No failure indicators found'));
                    }
                    
                    // Final assessment
                    console.log(chalk.cyan('\n🎯 Final Assessment:'));
                    
                    if (foundSuccessPatterns.length > 0 && foundFailurePatterns.length === 0) {
                        console.log(chalk.green('🎉 LIKELY SUCCESS! Form submission appears to have been successful.'));
                    } else if (foundFailurePatterns.length > 0) {
                        console.log(chalk.red('❌ LIKELY FAILURE! Form submission appears to have been blocked.'));
                    } else if (pageData.hasCaptcha) {
                        console.log(chalk.yellow('⚠️  CAPTCHA DETECTED! The site is showing a CAPTCHA.'));
                    } else {
                        console.log(chalk.yellow('⚠️  UNCLEAR RESULT! Could not determine the outcome with certainty.'));
                    }
                    
                    // If you want to use DeepSeek API for more accurate analysis
                    console.log(chalk.blue('\n💡 For more accurate analysis, you could use DeepSeek API to analyze the page content.'));
                    console.log(chalk.gray('   The page data is collected above and could be sent to DeepSeek for analysis.'));
                    
                } catch (error) {
                    console.log(chalk.yellow(`⚠️  Could not submit form: ${error.message}`));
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

deepseekAnalysisSolution();

