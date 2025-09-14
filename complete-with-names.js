const { chromium } = require('playwright');
const chalk = require('chalk');

class CompleteWithNames {
    constructor() {
        this.browser = null;
        this.page = null;
        this.results = [];
    }

    async initialize() {
        console.log(chalk.blue('🚀 Initializing Complete With Names...'));
        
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

    async humanLikeType(selector, text) {
        try {
            // Focus on the input
            await this.page.focus(selector);
            await this.page.waitForTimeout(500);
            
            // Clear the input first
            await this.page.fill(selector, '');
            await this.page.waitForTimeout(200);
            
            // Type with human-like delays
            for (let i = 0; i < text.length; i++) {
                await this.page.keyboard.type(text[i]);
                // Random delay between keystrokes (50-150ms)
                const delay = Math.floor(Math.random() * 100) + 50;
                await this.page.waitForTimeout(delay);
            }
            
            // Sometimes pause mid-typing (human behavior)
            if (Math.random() > 0.7) {
                await this.page.waitForTimeout(Math.floor(Math.random() * 500) + 300);
            }
            
            await this.page.waitForTimeout(200);
            
        } catch (error) {
            console.log(chalk.yellow(`⚠️  Could not type in ${selector}: ${error.message}`));
        }
    }

    async waitForResult(maxWaitTime = 30000) {
        console.log(chalk.blue(`   ⏳ Waiting for result (max ${maxWaitTime/1000}s)...`));
        
        const startTime = Date.now();
        let lastStatus = '';
        let stableCount = 0;
        
        while (Date.now() - startTime < maxWaitTime) {
            const currentStatus = await this.page.evaluate(() => {
                const pageText = document.body.textContent.toLowerCase();
                
                // Check for success indicators
                const successIndicators = [
                    'thank you for subscribing', 'subscription successful', 'successfully subscribed',
                    'you have been subscribed', 'welcome to our newsletter', 'subscription confirmed',
                    'email confirmed', 'verification sent', 'check your email',
                    'you\'re now subscribed', 'subscription complete', 'welcome to the list'
                ];
                
                // Check for failure indicators
                const failureIndicators = [
                    'captcha', 'verify you are human', 'robot', 'bot',
                    'security check', 'please verify', 'human verification',
                    'access denied', 'blocked', 'suspicious activity',
                    'too many requests', 'rate limit', 'try again later',
                    'invalid email', 'email already exists', 'already subscribed',
                    'subscription failed', 'error occurred', 'something went wrong'
                ];
                
                // Check for loading indicators
                const loadingIndicators = [
                    'loading', 'please wait', 'processing', 'submitting',
                    'sending', 'please hold', 'working'
                ];
                
                const hasSuccess = successIndicators.some(indicator => pageText.includes(indicator));
                const hasFailure = failureIndicators.some(indicator => pageText.includes(indicator));
                const hasLoading = loadingIndicators.some(indicator => pageText.includes(indicator));
                
                // Check if form is still visible and filled
                const emailInputs = document.querySelectorAll('input[type="email"], input[name*="email"]');
                const formStillVisible = emailInputs.length > 0;
                const formStillFilled = Array.from(emailInputs).some(input => input.value.length > 0);
                
                // Check for CAPTCHA
                const hasCaptcha = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id]').length > 0;
                
                // Check for specific success messages in forms
                const forms = document.querySelectorAll('form');
                const formSuccessMessages = Array.from(forms).map(form => form.textContent.toLowerCase());
                const hasFormSuccess = formSuccessMessages.some(formText => 
                    formText.includes('thank you') || formText.includes('success') || formText.includes('subscribed')
                );
                
                return {
                    hasSuccess,
                    hasFailure,
                    hasLoading,
                    hasCaptcha,
                    formStillVisible,
                    formStillFilled,
                    hasFormSuccess,
                    status: hasSuccess || hasFormSuccess ? 'success' : 
                           hasFailure ? 'failure' : 
                           hasLoading ? 'loading' : 
                           hasCaptcha ? 'captcha' : 
                           formStillVisible && formStillFilled ? 'likely_failed' : 'unclear'
                };
            });
            
            // If status changed, reset stable count
            if (currentStatus.status !== lastStatus) {
                lastStatus = currentStatus.status;
                stableCount = 0;
                console.log(chalk.blue(`      Status changed to: ${currentStatus.status}`));
            } else {
                stableCount++;
            }
            
            // If we have a clear result, return it
            if (currentStatus.status === 'success') {
                console.log(chalk.green('      ✅ SUCCESS detected!'));
                return { ...currentStatus, finalStatus: 'success' };
            }
            
            if (currentStatus.status === 'failure' || currentStatus.status === 'captcha') {
                console.log(chalk.red(`      ❌ ${currentStatus.status.toUpperCase()} detected!`));
                return { ...currentStatus, finalStatus: currentStatus.status };
            }
            
            // If status has been stable for 3 checks (6 seconds), and it's not loading, we can conclude
            if (stableCount >= 3 && currentStatus.status !== 'loading') {
                console.log(chalk.yellow(`      ⚠️  Status stable: ${currentStatus.status}`));
                return { ...currentStatus, finalStatus: currentStatus.status };
            }
            
            // Wait 2 seconds before next check
            await this.page.waitForTimeout(2000);
        }
        
        // Timeout reached
        console.log(chalk.yellow(`      ⏰ Timeout reached after ${maxWaitTime/1000}s`));
        return { ...currentStatus, finalStatus: 'timeout' };
    }

    async processSite(url, email = 'bill.oscar@gmail.com', firstName = 'Bill', lastName = 'Oscar') {
        console.log(chalk.cyan(`\n🎯 Processing: ${url}`));
        console.log(chalk.blue(`📧 Using email: ${email}`));
        console.log(chalk.blue(`👤 Using name: ${firstName} ${lastName}`));
        
        const siteResult = {
            url,
            email,
            firstName,
            lastName,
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
            
            // Fill the form with human-like typing
            console.log(chalk.blue('   Filling form with human-like typing...'));
            
            let formFilled = false;
            
            // Fill email input with human-like typing
            if (form.emailInputs.length > 0) {
                const emailInput = form.emailInputs[0];
                console.log(chalk.blue(`      Typing email input: ${emailInput.selector}`));
                
                try {
                    await this.humanLikeType(emailInput.selector, email);
                    console.log(chalk.green('      ✅ Email typed with human-like behavior!'));
                    formFilled = true;
                } catch (error) {
                    console.log(chalk.yellow(`      ⚠️  Could not type email input: ${error.message}`));
                }
            }
            
            // Fill first name and last name inputs
            if (form.textInputs.length > 0) {
                console.log(chalk.blue('   Filling name inputs...'));
                
                for (const input of form.textInputs) {
                    const lowerName = input.name?.toLowerCase();
                    const lowerId = input.id?.toLowerCase();
                    const lowerPlaceholder = input.placeholder?.toLowerCase();
                    
                    if (firstName && (lowerName?.includes('first') || lowerId?.includes('first') || lowerPlaceholder?.includes('first') || lowerName?.includes('fname'))) {
                        console.log(chalk.blue(`      Typing first name input: ${input.selector}`));
                        try {
                            await this.humanLikeType(input.selector, firstName);
                            console.log(chalk.green(`      ✅ First name typed: ${firstName}`));
                        } catch (error) {
                            console.log(chalk.yellow(`      ⚠️  Could not type first name: ${error.message}`));
                        }
                    } else if (lastName && (lowerName?.includes('last') || lowerId?.includes('last') || lowerPlaceholder?.includes('last') || lowerName?.includes('lname'))) {
                        console.log(chalk.blue(`      Typing last name input: ${input.selector}`));
                        try {
                            await this.humanLikeType(input.selector, lastName);
                            console.log(chalk.green(`      ✅ Last name typed: ${lastName}`));
                        } catch (error) {
                            console.log(chalk.yellow(`      ⚠️  Could not type last name: ${error.message}`));
                        }
                    }
                }
            }
            
            if (formFilled) {
                // Wait a bit
                await this.page.waitForTimeout(2000);
                
                // Submit the form with smart fallback (only when needed)
                if (form.submitButtons.length > 0) {
                    const submitButton = form.submitButtons[0];
                    console.log(chalk.blue(`   Attempting to submit form: ${submitButton.text || submitButton.selector}`));
                    
                    let submitSuccess = false;
                    
                    // Method 1: Direct click (try first)
                    try {
                        console.log(chalk.blue('      Method 1: Direct click...'));
                        await this.page.click(submitButton.selector, { timeout: 5000 });
                        console.log(chalk.green('      ✅ Form submitted with direct click!'));
                        submitSuccess = true;
                    } catch (error) {
                        console.log(chalk.yellow(`      ⚠️  Direct click failed: ${error.message}`));
                        
                        // Method 2: Force click (only if direct click fails)
                        try {
                            console.log(chalk.blue('      Method 2: Force click...'));
                            await this.page.click(submitButton.selector, { force: true, timeout: 5000 });
                            console.log(chalk.green('      ✅ Form submitted with force click!'));
                            submitSuccess = true;
                        } catch (error2) {
                            console.log(chalk.yellow(`      ⚠️  Force click failed: ${error2.message}`));
                            
                            // Method 3: Use keyboard (Enter key) - only if clicks fail
                            try {
                                console.log(chalk.blue('      Method 3: Enter key...'));
                                await this.page.focus(submitButton.selector);
                                await this.page.keyboard.press('Enter');
                                console.log(chalk.green('      ✅ Form submitted with Enter key!'));
                                submitSuccess = true;
                            } catch (error3) {
                                console.log(chalk.yellow(`      ⚠️  Enter key failed: ${error3.message}`));
                                
                                // Method 4: JavaScript click - only if all above fail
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
                                    console.log(chalk.red(`      ❌ All submission methods failed: ${error4.message}`));
                                }
                            }
                        }
                    }
                    
                    if (submitSuccess) {
                        // Wait for response with smart waiting
                        const result = await this.waitForResult(30000); // Wait up to 30 seconds
                        
                        // Check for CAPTCHA and try bypass strategies
                        if (result.finalStatus === 'captcha' || result.hasCaptcha) {
                            console.log(chalk.blue('   🔧 CAPTCHA detected! Trying bypass strategies...'));
                            
                            // Strategy 1: Remove CAPTCHA elements
                            console.log(chalk.blue('      Strategy 1: Remove CAPTCHA elements...'));
                            try {
                                await this.page.evaluate(() => {
                                    const captchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id], .captcha, .verification');
                                    captchaElements.forEach(element => {
                                        element.remove();
                                    });
                                });
                                
                                await this.page.waitForTimeout(2000);
                                
                                // Try to submit again
                                await this.page.click(submitButton.selector, { timeout: 5000 });
                                console.log(chalk.green('      ✅ Form submitted after removing CAPTCHA elements!'));
                                await this.page.waitForTimeout(3000);
                                
                                // Check result again
                                const newResult = await this.waitForResult(15000);
                                if (newResult.finalStatus === 'success') {
                                    console.log(chalk.green('   🎉 SUCCESS after CAPTCHA bypass!'));
                                    siteResult.status = 'success';
                                    siteResult.message = 'Form submitted successfully after CAPTCHA bypass';
                                    siteResult.success = true;
                                } else {
                                    console.log(chalk.red('   ❌ CAPTCHA bypass failed!'));
                                    siteResult.status = 'captcha_blocked';
                                    siteResult.message = 'CAPTCHA bypass failed - site is blocking automated submissions';
                                }
                            } catch (error) {
                                console.log(chalk.yellow(`      ⚠️  CAPTCHA removal failed: ${error.message}`));
                                siteResult.status = 'captcha_blocked';
                                siteResult.message = 'CAPTCHA detected and bypass failed';
                            }
                        } else {
                            // Analyze the result
                            console.log(chalk.cyan('   🔍 Final Result Analysis:'));
                            
                            if (result.finalStatus === 'success') {
                                console.log(chalk.green('   🎉 SUCCESS! Form submission was successful!'));
                                siteResult.status = 'success';
                                siteResult.message = 'Form submitted successfully';
                                siteResult.success = true;
                            } else if (result.finalStatus === 'failure') {
                                console.log(chalk.red('   ❌ FAILURE! Form submission was blocked or failed!'));
                                siteResult.status = 'failed';
                                siteResult.message = 'Form submission failed or was blocked';
                            } else if (result.finalStatus === 'timeout') {
                                console.log(chalk.yellow('   ⏰ TIMEOUT! Waited 30 seconds but no clear result.'));
                                siteResult.status = 'timeout';
                                siteResult.message = 'Timeout waiting for result';
                            } else {
                                console.log(chalk.yellow(`   ⚠️  ${result.finalStatus.toUpperCase()}! Could not determine result.`));
                                siteResult.status = result.finalStatus;
                                siteResult.message = `Result: ${result.finalStatus}`;
                            }
                        }
                        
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

    async processMultipleSites(sites, email = 'bill.oscar@gmail.com', firstName = 'Bill', lastName = 'Oscar') {
        console.log(chalk.blue(`🚀 Processing ${sites.length} sites...`));
        
        for (let i = 0; i < sites.length; i++) {
            const site = sites[i];
            console.log(chalk.cyan(`\n📊 Progress: ${i + 1}/${sites.length}`));
            
            const result = await this.processSite(site, email, firstName, lastName);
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
                              result.status === 'timeout' ? chalk.yellow :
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
        const timeoutCount = this.results.filter(r => r.status === 'timeout').length;
        const failedCount = this.results.filter(r => !r.success && r.status !== 'captcha_blocked' && r.status !== 'timeout').length;
        
        console.log(chalk.cyan('📈 STATISTICS:'));
        console.log(chalk.green(`   ✅ Successful: ${successCount}/${sites.length}`));
        console.log(chalk.red(`   🚫 CAPTCHA Blocked: ${captchaCount}/${sites.length}`));
        console.log(chalk.yellow(`   ⏰ Timeout: ${timeoutCount}/${sites.length}`));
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
    const firstName = 'Bill';
    const lastName = 'Oscar';
    
    const processor = new CompleteWithNames();
    
    try {
        await processor.initialize();
        await processor.processMultipleSites(sites, email, firstName, lastName);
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

module.exports = CompleteWithNames;
