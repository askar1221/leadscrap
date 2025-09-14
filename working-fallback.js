const { chromium } = require('playwright');
const chalk = require('chalk');

async function workingFallbackSolution() {
    console.log(chalk.blue('🚀 Working Fallback Solution - Let\'s get this working!'));
    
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
            
            // Submit the form with multiple fallback methods
            if (form.submitButtons.length > 0) {
                const submitButton = form.submitButtons[0];
                console.log(chalk.blue(`   Attempting to submit form: ${submitButton.text || submitButton.selector}`));
                
                let submitSuccess = false;
                
                // Method 1: Direct click
                try {
                    console.log(chalk.blue('   Method 1: Direct click...'));
                    await page.click(submitButton.selector, { timeout: 5000 });
                    console.log(chalk.green('✅ Form submitted with direct click!'));
                    submitSuccess = true;
                } catch (error) {
                    console.log(chalk.yellow(`⚠️  Direct click failed: ${error.message}`));
                    
                    // Method 2: Force click
                    try {
                        console.log(chalk.blue('   Method 2: Force click...'));
                        await page.click(submitButton.selector, { force: true, timeout: 5000 });
                        console.log(chalk.green('✅ Form submitted with force click!'));
                        submitSuccess = true;
                    } catch (error2) {
                        console.log(chalk.yellow(`⚠️  Force click failed: ${error2.message}`));
                        
                        // Method 3: Use keyboard (Enter key)
                        try {
                            console.log(chalk.blue('   Method 3: Enter key...'));
                            await page.focus(submitButton.selector);
                            await page.keyboard.press('Enter');
                            console.log(chalk.green('✅ Form submitted with Enter key!'));
                            submitSuccess = true;
                        } catch (error3) {
                            console.log(chalk.yellow(`⚠️  Enter key failed: ${error3.message}`));
                            
                            // Method 4: Use JavaScript click
                            try {
                                console.log(chalk.blue('   Method 4: JavaScript click...'));
                                await page.evaluate((selector) => {
                                    const button = document.querySelector(selector);
                                    if (button) {
                                        button.click();
                                    }
                                }, submitButton.selector);
                                console.log(chalk.green('✅ Form submitted with JavaScript click!'));
                                submitSuccess = true;
                            } catch (error4) {
                                console.log(chalk.yellow(`⚠️  JavaScript click failed: ${error4.message}`));
                                
                                // Method 5: Try to remove blocking elements and click
                                try {
                                    console.log(chalk.blue('   Method 5: Remove blocking elements...'));
                                    
                                    // Remove blocking elements
                                    await page.evaluate(() => {
                                        const blockingElements = document.querySelectorAll('.scrim, .overlay, .popup, .modal, [class*="popup"], [class*="overlay"]');
                                        blockingElements.forEach(element => {
                                            if (element.offsetParent !== null) { // Only remove visible elements
                                                element.style.display = 'none';
                                            }
                                        });
                                    });
                                    
                                    await page.waitForTimeout(1000);
                                    
                                    // Try to click again
                                    await page.click(submitButton.selector, { timeout: 5000 });
                                    console.log(chalk.green('✅ Form submitted after removing blocking elements!'));
                                    submitSuccess = true;
                                    
                                } catch (error5) {
                                    console.log(chalk.yellow(`⚠️  Remove blocking elements failed: ${error5.message}`));
                                    
                                    // Method 6: Try form submission directly
                                    try {
                                        console.log(chalk.blue('   Method 6: Direct form submission...'));
                                        
                                        await page.evaluate(() => {
                                            const forms = document.querySelectorAll('form');
                                            if (forms.length > 0) {
                                                forms[0].submit();
                                            }
                                        });
                                        
                                        console.log(chalk.green('✅ Form submitted directly!'));
                                        submitSuccess = true;
                                        
                                    } catch (error6) {
                                        console.log(chalk.red(`❌ All submission methods failed: ${error6.message}`));
                                    }
                                }
                            }
                        }
                    }
                }
                
                if (submitSuccess) {
                    // Wait for response
                    await page.waitForTimeout(3000);
                    
                    // Check what happened
                    console.log(chalk.blue('   Checking result...'));
                    
                    const result = await page.evaluate(() => {
                        // Check if form is still visible and filled
                        const emailInputs = document.querySelectorAll('input[type="email"], input[name*="email"]');
                        const formStillVisible = emailInputs.length > 0;
                        const formStillFilled = Array.from(emailInputs).some(input => input.value.length > 0);
                        
                        // Check for success/failure messages
                        const pageText = document.body.textContent.toLowerCase();
                        
                        const successIndicators = [
                            'subscription successful', 'successfully subscribed', 'you have been subscribed',
                            'welcome to our newsletter', 'thank you for subscribing', 'subscription confirmed',
                            'email confirmed', 'verification sent', 'check your email',
                            'thank you', 'success', 'welcome', 'subscribed', 'confirmed'
                        ];
                        
                        const failureIndicators = [
                            'captcha', 'verify you are human', 'robot', 'bot',
                            'security check', 'please verify', 'human verification',
                            'access denied', 'blocked', 'suspicious activity',
                            'too many requests', 'rate limit', 'try again later',
                            'invalid email', 'email already exists', 'already subscribed'
                        ];
                        
                        const hasSuccess = successIndicators.some(indicator => pageText.includes(indicator));
                        const hasFailure = failureIndicators.some(indicator => pageText.includes(indicator));
                        
                        // Check for CAPTCHA
                        const hasCaptcha = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id]').length > 0;
                        
                        return {
                            formStillVisible,
                            formStillFilled,
                            hasSuccess,
                            hasFailure,
                            hasCaptcha,
                            pageText: pageText.substring(0, 1000)
                        };
                    });
                    
                    // Analyze results
                    console.log(chalk.cyan('\n🔍 Result Analysis:'));
                    
                    if (result.hasCaptcha) {
                        console.log(chalk.red('❌ CAPTCHA DETECTED! The site is now showing a CAPTCHA.'));
                        console.log(chalk.red('   This means the site detected automated activity and blocked you.'));
                    } else if (result.hasFailure) {
                        console.log(chalk.red('❌ FAILURE! Form submission was blocked or failed!'));
                    } else if (result.hasSuccess) {
                        console.log(chalk.green('🎉 SUCCESS! Form submission was successful!'));
                    } else if (result.formStillVisible && result.formStillFilled) {
                        console.log(chalk.yellow('⚠️  LIKELY FAILURE! Form is still visible and filled, which suggests failure.'));
                    } else {
                        console.log(chalk.yellow('⚠️  UNCLEAR RESULT! Could not determine if submission was successful.'));
                    }
                    
                    console.log(chalk.blue('\n📄 Page content (first 1000 chars):'));
                    console.log(chalk.gray(result.pageText));
                    
                } else {
                    console.log(chalk.red('❌ Could not submit the form with any method'));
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

workingFallbackSolution();

