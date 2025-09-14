const { chromium } = require('playwright');
const chalk = require('chalk');

async function captchaBypassSolution() {
    console.log(chalk.blue('🚀 CAPTCHA Bypass Solution - Let\'s handle those CAPTCHAs!'));
    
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
                    
                    // Check for CAPTCHA
                    console.log(chalk.blue('   Checking for CAPTCHA...'));
                    
                    const captchaInfo = await page.evaluate(() => {
                        // Look for various CAPTCHA types
                        const recaptchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"]');
                        const hcaptchaElements = document.querySelectorAll('.hcaptcha, [data-hcaptcha-widget-id], iframe[src*="hcaptcha"]');
                        const invisibleCaptcha = document.querySelectorAll('[data-callback], [data-badge], .captcha-invisible');
                        const otherCaptcha = document.querySelectorAll('.captcha, .verification, [class*="captcha"]');
                        
                        const allCaptchaElements = [
                            ...recaptchaElements,
                            ...hcaptchaElements,
                            ...invisibleCaptcha,
                            ...otherCaptcha
                        ];
                        
                        const captchaDetails = Array.from(allCaptchaElements).map(element => ({
                            tagName: element.tagName,
                            className: element.className,
                            id: element.id,
                            src: element.src || '',
                            dataSitekey: element.getAttribute('data-sitekey') || '',
                            dataCallback: element.getAttribute('data-callback') || ''
                        }));
                        
                        return {
                            hasCaptcha: allCaptchaElements.length > 0,
                            captchaCount: allCaptchaElements.length,
                            captchaDetails,
                            hasRecaptcha: recaptchaElements.length > 0,
                            hasHcaptcha: hcaptchaElements.length > 0,
                            hasInvisible: invisibleCaptcha.length > 0
                        };
                    });
                    
                    if (captchaInfo.hasCaptcha) {
                        console.log(chalk.yellow(`⚠️  CAPTCHA DETECTED! Found ${captchaInfo.captchaCount} CAPTCHA element(s)`));
                        
                        // Show CAPTCHA details
                        captchaInfo.captchaDetails.forEach((captcha, index) => {
                            console.log(chalk.gray(`   ${index + 1}. ${captcha.tagName} - ${captcha.className} (sitekey: ${captcha.dataSitekey})`));
                        });
                        
                        // Try different CAPTCHA bypass strategies
                        console.log(chalk.blue('   Attempting CAPTCHA bypass strategies...'));
                        
                        // Strategy 1: Wait and try again (sometimes CAPTCHAs are temporary)
                        console.log(chalk.blue('   Strategy 1: Waiting and retrying...'));
                        await page.waitForTimeout(5000);
                        
                        // Check if CAPTCHA is still there
                        const stillHasCaptcha = await page.evaluate(() => {
                            const captchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id], .captcha, .verification');
                            return captchaElements.length > 0;
                        });
                        
                        if (!stillHasCaptcha) {
                            console.log(chalk.green('✅ CAPTCHA disappeared! Trying to submit again...'));
                            
                            // Try to submit again
                            try {
                                await page.click(submitButton.selector, { timeout: 5000 });
                                console.log(chalk.green('✅ Form submitted after CAPTCHA disappeared!'));
                                await page.waitForTimeout(3000);
                            } catch (error) {
                                console.log(chalk.yellow(`⚠️  Could not submit after CAPTCHA disappeared: ${error.message}`));
                            }
                        } else {
                            console.log(chalk.yellow('⚠️  CAPTCHA is still present'));
                            
                            // Strategy 2: Try to solve invisible CAPTCHA by human-like behavior
                            if (captchaInfo.hasInvisible) {
                                console.log(chalk.blue('   Strategy 2: Attempting invisible CAPTCHA bypass...'));
                                
                                // Human-like behavior to trigger invisible CAPTCHA
                                await page.mouse.move(100, 100);
                                await page.waitForTimeout(1000);
                                await page.mouse.move(200, 200);
                                await page.waitForTimeout(1000);
                                await page.mouse.move(300, 300);
                                await page.waitForTimeout(1000);
                                
                                // Try scrolling
                                await page.evaluate(() => {
                                    window.scrollBy(0, 100);
                                });
                                await page.waitForTimeout(1000);
                                
                                // Try to submit again
                                try {
                                    await page.click(submitButton.selector, { timeout: 5000 });
                                    console.log(chalk.green('✅ Form submitted after human-like behavior!'));
                                    await page.waitForTimeout(3000);
                                } catch (error) {
                                    console.log(chalk.yellow(`⚠️  Could not submit after human-like behavior: ${error.message}`));
                                }
                            }
                            
                            // Strategy 3: Try to bypass with JavaScript
                            if (captchaInfo.hasRecaptcha) {
                                console.log(chalk.blue('   Strategy 3: Attempting reCAPTCHA bypass...'));
                                
                                try {
                                    // Try to inject a fake response
                                    await page.evaluate(() => {
                                        // Look for reCAPTCHA response textarea
                                        const responseTextarea = document.querySelector('textarea[name="g-recaptcha-response"]');
                                        if (responseTextarea) {
                                            responseTextarea.value = 'fake-response-token';
                                            responseTextarea.style.display = 'block';
                                        }
                                        
                                        // Try to trigger the callback
                                        if (typeof window.grecaptcha !== 'undefined') {
                                            window.grecaptcha.getResponse = () => 'fake-response-token';
                                        }
                                    });
                                    
                                    // Wait a bit
                                    await page.waitForTimeout(2000);
                                    
                                    // Try to submit again
                                    await page.click(submitButton.selector, { timeout: 5000 });
                                    console.log(chalk.green('✅ Form submitted with fake reCAPTCHA response!'));
                                    await page.waitForTimeout(3000);
                                    
                                } catch (error) {
                                    console.log(chalk.yellow(`⚠️  reCAPTCHA bypass failed: ${error.message}`));
                                }
                            }
                            
                            // Strategy 4: Try to remove CAPTCHA elements
                            console.log(chalk.blue('   Strategy 4: Attempting to remove CAPTCHA elements...'));
                            
                            try {
                                await page.evaluate(() => {
                                    // Remove CAPTCHA elements
                                    const captchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id], .captcha, .verification');
                                    captchaElements.forEach(element => {
                                        element.remove();
                                    });
                                });
                                
                                // Wait a bit
                                await page.waitForTimeout(2000);
                                
                                // Try to submit again
                                await page.click(submitButton.selector, { timeout: 5000 });
                                console.log(chalk.green('✅ Form submitted after removing CAPTCHA elements!'));
                                await page.waitForTimeout(3000);
                                
                            } catch (error) {
                                console.log(chalk.yellow(`⚠️  CAPTCHA removal failed: ${error.message}`));
                            }
                        }
                        
                        // Final check
                        console.log(chalk.blue('   Final result check...'));
                        
                        const finalResult = await page.evaluate(() => {
                            const pageText = document.body.textContent.toLowerCase();
                            
                            const successIndicators = [
                                'subscription successful', 'successfully subscribed', 'you have been subscribed',
                                'welcome to our newsletter', 'thank you for subscribing', 'subscription confirmed',
                                'email confirmed', 'verification sent', 'check your email'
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
                            
                            // Check if form is still visible and filled
                            const emailInputs = document.querySelectorAll('input[type="email"], input[name*="email"]');
                            const formStillVisible = emailInputs.length > 0;
                            const formStillFilled = Array.from(emailInputs).some(input => input.value.length > 0);
                            
                            return {
                                hasSuccess,
                                hasFailure,
                                formStillVisible,
                                formStillFilled,
                                pageText: pageText.substring(0, 500)
                            };
                        });
                        
                        // Analyze final results
                        console.log(chalk.cyan('\n🔍 Final Result Analysis:'));
                        
                        if (finalResult.hasSuccess) {
                            console.log(chalk.green('🎉 SUCCESS! Form submission was successful after CAPTCHA bypass!'));
                        } else if (finalResult.hasFailure) {
                            console.log(chalk.red('❌ FAILURE! Form submission was still blocked after CAPTCHA bypass attempts.'));
                        } else if (finalResult.formStillVisible && finalResult.formStillFilled) {
                            console.log(chalk.yellow('⚠️  LIKELY FAILURE! Form is still visible and filled after CAPTCHA bypass attempts.'));
                        } else {
                            console.log(chalk.yellow('⚠️  UNCLEAR RESULT! Could not determine if CAPTCHA bypass was successful.'));
                        }
                        
                        console.log(chalk.blue('\n📄 Final page content (first 500 chars):'));
                        console.log(chalk.gray(finalResult.pageText));
                        
                    } else {
                        console.log(chalk.green('✅ No CAPTCHA detected! Form submission should be successful.'));
                        
                        // Check for success/failure
                        const result = await page.evaluate(() => {
                            const pageText = document.body.textContent.toLowerCase();
                            
                            const successIndicators = [
                                'subscription successful', 'successfully subscribed', 'you have been subscribed',
                                'welcome to our newsletter', 'thank you for subscribing', 'subscription confirmed',
                                'email confirmed', 'verification sent', 'check your email'
                            ];
                            
                            const failureIndicators = [
                                'invalid email', 'email already exists', 'already subscribed',
                                'subscription failed', 'error occurred', 'something went wrong'
                            ];
                            
                            const hasSuccess = successIndicators.some(indicator => pageText.includes(indicator));
                            const hasFailure = failureIndicators.some(indicator => pageText.includes(indicator));
                            
                            return {
                                hasSuccess,
                                hasFailure,
                                pageText: pageText.substring(0, 500)
                            };
                        });
                        
                        if (result.hasSuccess) {
                            console.log(chalk.green('🎉 SUCCESS! Form submission was successful!'));
                        } else if (result.hasFailure) {
                            console.log(chalk.red('❌ FAILURE! Form submission failed.'));
                        } else {
                            console.log(chalk.yellow('⚠️  UNCLEAR RESULT! Could not determine if submission was successful.'));
                        }
                        
                        console.log(chalk.blue('\n📄 Page content (first 500 chars):'));
                        console.log(chalk.gray(result.pageText));
                    }
                    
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

captchaBypassSolution();

