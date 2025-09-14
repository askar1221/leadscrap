const { chromium } = require('playwright');
const chalk = require('chalk');

class CompleteFallbackProcessor {
    constructor() {
        this.browser = null;
        this.page = null;
        this.results = [];
    }

    async initialize() {
        console.log(chalk.blue('🚀 Initializing Complete Fallback Processor...'));
        
        this.browser = await chromium.launch({
            headless: false,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        
        console.log(chalk.green('✅ Browser launched successfully!'));
        
        this.page = await this.browser.newPage();
        console.log(chalk.green('✅ Page created!'));
        
        // Set a realistic user agent
        await this.page.setExtraHTTPHeaders({
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        });
    }

    async processSite(url, email = 'bill.oscar@gmail.com') {
        console.log(chalk.cyan(`\n🎯 Processing: ${url}`));
        console.log(chalk.blue(`📧 Using email: ${email}`));
        
        const siteResult = {
            url,
            email,
            success: false,
            status: 'unknown',
            message: '',
            timestamp: new Date().toISOString()
        };
        
        try {
            // Navigate to the site
            console.log(chalk.blue('   Navigating to site...'));
            await this.page.goto(url, { 
                waitUntil: 'domcontentloaded',
                timeout: 60000 
            });
            
            console.log(chalk.green('   ✅ Site loaded successfully!'));
            
            // Wait for page to load completely
            await this.page.waitForTimeout(3000);
            
            // Check for and close any popups/modals
            console.log(chalk.blue('   Checking for popups/modals...'));
            
            const popupInfo = await this.page.evaluate(() => {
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
                console.log(chalk.yellow(`   ⚠️  Found ${popupInfo.foundPopups.length} popup(s)/modal(s)`));
                
                // Try to close popups
                if (popupInfo.closeButtons.length > 0) {
                    console.log(chalk.blue('   Attempting to close popups...'));
                    
                    for (const closeButton of popupInfo.closeButtons) {
                        if (closeButton.visible) {
                            try {
                                await this.page.click(`.${closeButton.className.split(' ')[0]}`);
                                console.log(chalk.green(`   ✅ Closed popup using button: ${closeButton.className}`));
                                await this.page.waitForTimeout(1000);
                                break;
                            } catch (error) {
                                console.log(chalk.yellow(`   ⚠️  Could not close popup: ${error.message}`));
                            }
                        }
                    }
                } else {
                    // Try pressing Escape key
                    console.log(chalk.blue('   Trying to close popups with Escape key...'));
                    await this.page.keyboard.press('Escape');
                    await this.page.waitForTimeout(1000);
                }
            }
            
            // Look for email forms
            console.log(chalk.blue('   Scanning for email forms...'));
            
            const forms = await this.page.evaluate(() => {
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
                console.log(chalk.red('   ❌ No email forms found on the page'));
                siteResult.status = 'no_forms';
                siteResult.message = 'No email forms found';
                return siteResult;
            }
            
            console.log(chalk.green(`   ✅ Found ${forms.length} email form(s)!`));
            
            // Process the first form
            const form = forms[0];
            console.log(chalk.cyan(`   📋 Processing Form:`));
            console.log(chalk.gray(`      Email inputs: ${form.emailInputs.length}`));
            console.log(chalk.gray(`      Text inputs: ${form.textInputs.length}`));
            console.log(chalk.gray(`      Submit buttons: ${form.submitButtons.length}`));
            
            // Fill the form
            console.log(chalk.blue('   Filling form...'));
            
            let formFilled = false;
            
            // Fill email input
            if (form.emailInputs.length > 0) {
                const emailInput = form.emailInputs[0];
                console.log(chalk.blue(`      Filling email input: ${emailInput.selector}`));
                
                try {
                    await this.page.fill(emailInput.selector, email);
                    console.log(chalk.green('      ✅ Email filled!'));
                    formFilled = true;
                } catch (error) {
                    console.log(chalk.yellow(`      ⚠️  Could not fill email input: ${error.message}`));
                }
            }
            
            if (formFilled) {
                // Wait a bit
                await this.page.waitForTimeout(2000);
                
                // Submit the form with multiple fallback methods
                if (form.submitButtons.length > 0) {
                    const submitButton = form.submitButtons[0];
                    console.log(chalk.blue(`   Attempting to submit form: ${submitButton.text || submitButton.selector}`));
                    
                    let submitSuccess = false;
                    
                    // Method 1: Direct click
                    try {
                        console.log(chalk.blue('      Method 1: Direct click...'));
                        await this.page.click(submitButton.selector, { timeout: 5000 });
                        console.log(chalk.green('      ✅ Form submitted with direct click!'));
                        submitSuccess = true;
                    } catch (error) {
                        console.log(chalk.yellow(`      ⚠️  Direct click failed: ${error.message}`));
                        
                        // Method 2: Force click
                        try {
                            console.log(chalk.blue('      Method 2: Force click...'));
                            await this.page.click(submitButton.selector, { force: true, timeout: 5000 });
                            console.log(chalk.green('      ✅ Form submitted with force click!'));
                            submitSuccess = true;
                        } catch (error2) {
                            console.log(chalk.yellow(`      ⚠️  Force click failed: ${error2.message}`));
                            
                            // Method 3: Use keyboard (Enter key)
                            try {
                                console.log(chalk.blue('      Method 3: Enter key...'));
                                await this.page.focus(submitButton.selector);
                                await this.page.keyboard.press('Enter');
                                console.log(chalk.green('      ✅ Form submitted with Enter key!'));
                                submitSuccess = true;
                            } catch (error3) {
                                console.log(chalk.yellow(`      ⚠️  Enter key failed: ${error3.message}`));
                                
                                // Method 4: Use JavaScript click
                                try {
                                    console.log(chalk.blue('      Method 4: JavaScript click...'));
                                    await this.page.evaluate((selector) => {
                                        const button = document.querySelector(selector);
                                        if (button) {
                                            button.click();
                                        }
                                    }, submitButton.selector);
                                    console.log(chalk.green('      ✅ Form submitted with JavaScript click!'));
                                    submitSuccess = true;
                                } catch (error4) {
                                    console.log(chalk.yellow(`      ⚠️  JavaScript click failed: ${error4.message}`));
                                    
                                    // Method 5: Try to remove blocking elements and click
                                    try {
                                        console.log(chalk.blue('      Method 5: Remove blocking elements...'));
                                        
                                        // Remove blocking elements
                                        await this.page.evaluate(() => {
                                            const blockingElements = document.querySelectorAll('.scrim, .overlay, .popup, .modal, [class*="popup"], [class*="overlay"]');
                                            blockingElements.forEach(element => {
                                                if (element.offsetParent !== null) {
                                                    element.style.display = 'none';
                                                }
                                            });
                                        });
                                        
                                        await this.page.waitForTimeout(1000);
                                        
                                        // Try to click again
                                        await this.page.click(submitButton.selector, { timeout: 5000 });
                                        console.log(chalk.green('      ✅ Form submitted after removing blocking elements!'));
                                        submitSuccess = true;
                                        
                                    } catch (error5) {
                                        console.log(chalk.yellow(`      ⚠️  Remove blocking elements failed: ${error5.message}`));
                                        
                                        // Method 6: Try form submission directly
                                        try {
                                            console.log(chalk.blue('      Method 6: Direct form submission...'));
                                            
                                            await this.page.evaluate(() => {
                                                const forms = document.querySelectorAll('form');
                                                if (forms.length > 0) {
                                                    forms[0].submit();
                                                }
                                            });
                                            
                                            console.log(chalk.green('      ✅ Form submitted directly!'));
                                            submitSuccess = true;
                                            
                                        } catch (error6) {
                                            console.log(chalk.red(`      ❌ All submission methods failed: ${error6.message}`));
                                        }
                                    }
                                }
                            }
                        }
                    }
                    
                    if (submitSuccess) {
                        // Wait for response
                        await this.page.waitForTimeout(3000);
                        
                        // Check for CAPTCHA and try bypass strategies
                        console.log(chalk.blue('   Checking for CAPTCHA...'));
                        
                        const captchaInfo = await this.page.evaluate(() => {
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
                            console.log(chalk.yellow(`   ⚠️  CAPTCHA DETECTED! Found ${captchaInfo.captchaCount} CAPTCHA element(s)`));
                            
                            // Show CAPTCHA details
                            captchaInfo.captchaDetails.forEach((captcha, index) => {
                                console.log(chalk.gray(`      ${index + 1}. ${captcha.tagName} - ${captcha.className} (sitekey: ${captcha.dataSitekey})`));
                            });
                            
                            // Try different CAPTCHA bypass strategies
                            console.log(chalk.blue('   Attempting CAPTCHA bypass strategies...'));
                            
                            // Strategy 1: Wait and try again (sometimes CAPTCHAs are temporary)
                            console.log(chalk.blue('      Strategy 1: Waiting and retrying...'));
                            await this.page.waitForTimeout(5000);
                            
                            // Check if CAPTCHA is still there
                            const stillHasCaptcha = await this.page.evaluate(() => {
                                const captchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id], .captcha, .verification');
                                return captchaElements.length > 0;
                            });
                            
                            if (!stillHasCaptcha) {
                                console.log(chalk.green('      ✅ CAPTCHA disappeared! Trying to submit again...'));
                                
                                // Try to submit again
                                try {
                                    await this.page.click(submitButton.selector, { timeout: 5000 });
                                    console.log(chalk.green('      ✅ Form submitted after CAPTCHA disappeared!'));
                                    await this.page.waitForTimeout(3000);
                                } catch (error) {
                                    console.log(chalk.yellow(`      ⚠️  Could not submit after CAPTCHA disappeared: ${error.message}`));
                                }
                            } else {
                                console.log(chalk.yellow('      ⚠️  CAPTCHA is still present'));
                                
                                // Strategy 2: Try to solve invisible CAPTCHA by human-like behavior
                                if (captchaInfo.hasInvisible) {
                                    console.log(chalk.blue('      Strategy 2: Attempting invisible CAPTCHA bypass...'));
                                    
                                    // Human-like behavior to trigger invisible CAPTCHA
                                    await this.page.mouse.move(100, 100);
                                    await this.page.waitForTimeout(1000);
                                    await this.page.mouse.move(200, 200);
                                    await this.page.waitForTimeout(1000);
                                    await this.page.mouse.move(300, 300);
                                    await this.page.waitForTimeout(1000);
                                    
                                    // Try scrolling
                                    await this.page.evaluate(() => {
                                        window.scrollBy(0, 100);
                                    });
                                    await this.page.waitForTimeout(1000);
                                    
                                    // Try to submit again
                                    try {
                                        await this.page.click(submitButton.selector, { timeout: 5000 });
                                        console.log(chalk.green('      ✅ Form submitted after human-like behavior!'));
                                        await this.page.waitForTimeout(3000);
                                    } catch (error) {
                                        console.log(chalk.yellow(`      ⚠️  Could not submit after human-like behavior: ${error.message}`));
                                    }
                                }
                                
                                // Strategy 3: Try to bypass with JavaScript
                                if (captchaInfo.hasRecaptcha) {
                                    console.log(chalk.blue('      Strategy 3: Attempting reCAPTCHA bypass...'));
                                    
                                    try {
                                        // Try to inject a fake response
                                        await this.page.evaluate(() => {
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
                                        await this.page.waitForTimeout(2000);
                                        
                                        // Try to submit again
                                        await this.page.click(submitButton.selector, { timeout: 5000 });
                                        console.log(chalk.green('      ✅ Form submitted with fake reCAPTCHA response!'));
                                        await this.page.waitForTimeout(3000);
                                        
                                    } catch (error) {
                                        console.log(chalk.yellow(`      ⚠️  reCAPTCHA bypass failed: ${error.message}`));
                                    }
                                }
                                
                                // Strategy 4: Try to remove CAPTCHA elements
                                console.log(chalk.blue('      Strategy 4: Attempting to remove CAPTCHA elements...'));
                                
                                try {
                                    await this.page.evaluate(() => {
                                        // Remove CAPTCHA elements
                                        const captchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id], .captcha, .verification');
                                        captchaElements.forEach(element => {
                                            element.remove();
                                        });
                                    });
                                    
                                    // Wait a bit
                                    await this.page.waitForTimeout(2000);
                                    
                                    // Try to submit again
                                    await this.page.click(submitButton.selector, { timeout: 5000 });
                                    console.log(chalk.green('      ✅ Form submitted after removing CAPTCHA elements!'));
                                    await this.page.waitForTimeout(3000);
                                    
                                } catch (error) {
                                    console.log(chalk.yellow(`      ⚠️  CAPTCHA removal failed: ${error.message}`));
                                }
                            }
                        }
                        
                        // Final check
                        console.log(chalk.blue('   Final result check...'));
                        
                        const finalResult = await this.page.evaluate(() => {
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
                            
                            // Check if form is still visible and filled
                            const emailInputs = document.querySelectorAll('input[type="email"], input[name*="email"]');
                            const formStillVisible = emailInputs.length > 0;
                            const formStillFilled = Array.from(emailInputs).some(input => input.value.length > 0);
                            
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
                        
                        // Analyze final results
                        console.log(chalk.cyan('   🔍 Final Result Analysis:'));
                        
                        if (finalResult.hasSuccess) {
                            console.log(chalk.green('   🎉 SUCCESS! Form submission was successful after CAPTCHA bypass!'));
                            siteResult.status = 'success';
                            siteResult.message = 'Form submitted successfully after CAPTCHA bypass';
                            siteResult.success = true;
                        } else if (finalResult.hasFailure) {
                            console.log(chalk.red('   ❌ FAILURE! Form submission was still blocked after CAPTCHA bypass attempts.'));
                            siteResult.status = 'failed';
                            siteResult.message = 'Form submission blocked after CAPTCHA bypass attempts';
                        } else if (finalResult.hasCaptcha) {
                            console.log(chalk.red('   ❌ CAPTCHA DETECTED! The site is now showing a CAPTCHA.'));
                            console.log(chalk.red('      This means the site detected automated activity and blocked you.'));
                            siteResult.status = 'captcha_blocked';
                            siteResult.message = 'CAPTCHA detected - site is blocking automated submissions';
                        } else if (finalResult.formStillVisible && finalResult.formStillFilled) {
                            console.log(chalk.yellow('   ⚠️  LIKELY FAILURE! Form is still visible and filled after CAPTCHA bypass attempts.'));
                            siteResult.status = 'likely_failed';
                            siteResult.message = 'Form still visible and filled after CAPTCHA bypass attempts';
                        } else {
                            console.log(chalk.yellow('   ⚠️  UNCLEAR RESULT! Could not determine if CAPTCHA bypass was successful.'));
                            siteResult.status = 'unclear';
                            siteResult.message = 'Could not determine result after CAPTCHA bypass attempts';
                        }
                        
                        console.log(chalk.blue('   📄 Final page content (first 500 chars):'));
                        console.log(chalk.gray(`      ${finalResult.pageText.substring(0, 500)}`));
                        
                    } else {
                        console.log(chalk.red('   ❌ Could not submit the form with any method'));
                        siteResult.status = 'submit_failed';
                        siteResult.message = 'Could not submit form with any method';
                    }
                }
            } else {
                console.log(chalk.red('   ❌ Could not fill the form'));
                siteResult.status = 'fill_failed';
                siteResult.message = 'Could not fill form';
            }
            
        } catch (error) {
            console.error(chalk.red(`   ❌ Error processing ${url}:`), error.message);
            siteResult.status = 'error';
            siteResult.message = `Error: ${error.message}`;
        }
        
        return siteResult;
    }

    async processMultipleSites(sites, email = 'bill.oscar@gmail.com') {
        console.log(chalk.blue(`🚀 Processing ${sites.length} sites...`));
        
        for (let i = 0; i < sites.length; i++) {
            const site = sites[i];
            console.log(chalk.cyan(`\n📊 Progress: ${i + 1}/${sites.length}`));
            
            const result = await this.processSite(site, email);
            this.results.push(result);
            
            // Wait between sites to avoid being detected as spam
            if (i < sites.length - 1) {
                console.log(chalk.blue('   ⏳ Waiting 5 seconds before next site...'));
                await this.page.waitForTimeout(5000);
            }
        }
        
        // Display summary
        console.log(chalk.cyan('\n📊 FINAL SUMMARY:'));
        console.log(chalk.cyan('='.repeat(50)));
        
        this.results.forEach((result, index) => {
            const statusColor = result.success ? chalk.green : 
                              result.status === 'captcha_blocked' ? chalk.red :
                              result.status === 'success' ? chalk.green :
                              chalk.yellow;
            
            console.log(chalk.blue(`${index + 1}. ${result.url}`));
            console.log(statusColor(`   Status: ${result.status.toUpperCase()}`));
            console.log(chalk.gray(`   Message: ${result.message}`));
            console.log(chalk.gray(`   Time: ${result.timestamp}`));
            console.log('');
        });
        
        // Count results
        const successCount = this.results.filter(r => r.success).length;
        const captchaCount = this.results.filter(r => r.status === 'captcha_blocked').length;
        const failedCount = this.results.filter(r => !r.success && r.status !== 'captcha_blocked').length;
        
        console.log(chalk.cyan('📈 STATISTICS:'));
        console.log(chalk.green(`   ✅ Successful: ${successCount}/${sites.length}`));
        console.log(chalk.red(`   🚫 CAPTCHA Blocked: ${captchaCount}/${sites.length}`));
        console.log(chalk.yellow(`   ❌ Failed: ${failedCount}/${sites.length}`));
    }

    async close() {
        if (this.browser) {
            await this.browser.close();
        }
    }
}

// Main execution
async function main() {
    const sites = [
        'https://www.emilygoldyoga.com/',
        'https://wthncoaching.com/'
    ];
    
    const email = 'bill.oscar@gmail.com';
    
    const processor = new CompleteFallbackProcessor();
    
    try {
        await processor.initialize();
        await processor.processMultipleSites(sites, email);
    } catch (error) {
        console.error(chalk.red('❌ Error:'), error.message);
    } finally {
        await processor.close();
    }
}

// Run if called directly
if (require.main === module) {
    main().catch(console.error);
}

module.exports = CompleteFallbackProcessor;
