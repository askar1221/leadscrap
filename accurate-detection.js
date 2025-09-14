const { chromium } = require('playwright');
const chalk = require('chalk');

async function accurateDetectionSolution() {
    console.log(chalk.blue('🚀 Accurate Detection Solution - Let\'s detect the real result!'));
    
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
                    
                    // Accurate detection of what happened
                    console.log(chalk.blue('   Analyzing response...'));
                    
                    const analysis = await page.evaluate(() => {
                        // Look for form-specific success/failure messages
                        const formElements = document.querySelectorAll('form, .form, .newsletter, .subscription, .signup');
                        const formText = Array.from(formElements).map(el => el.textContent.toLowerCase()).join(' ');
                        
                        // Look for specific success messages near forms
                        const successMessages = [
                            'subscription successful', 'successfully subscribed', 'you have been subscribed',
                            'welcome to our newsletter', 'thank you for subscribing', 'subscription confirmed',
                            'email confirmed', 'verification sent', 'check your email',
                            'you\'re now subscribed', 'subscription complete', 'welcome to the list'
                        ];
                        
                        // Look for specific failure messages near forms
                        const failureMessages = [
                            'captcha', 'verify you are human', 'robot', 'bot',
                            'security check', 'please verify', 'human verification',
                            'access denied', 'blocked', 'suspicious activity',
                            'too many requests', 'rate limit', 'try again later',
                            'invalid email', 'email already exists', 'already subscribed',
                            'subscription failed', 'error occurred', 'something went wrong',
                            'please try again', 'verification failed', 'captcha required'
                        ];
                        
                        // Check for CAPTCHA elements
                        const captchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id], .captcha, .verification');
                        const hasCaptcha = captchaElements.length > 0;
                        
                        // Check if form is still visible and filled (might indicate failure)
                        const emailInputs = document.querySelectorAll('input[type="email"], input[name*="email"]');
                        const formStillVisible = emailInputs.length > 0;
                        const formStillFilled = Array.from(emailInputs).some(input => input.value.length > 0);
                        
                        // Check for error messages
                        const errorElements = document.querySelectorAll('.error, .alert, .warning, .message, .notification');
                        const errorMessages = Array.from(errorElements).map(el => el.textContent.toLowerCase());
                        
                        // Check for success messages
                        const successElements = document.querySelectorAll('.success, .confirmation, .thank-you, .welcome');
                        const successElementMessages = Array.from(successElements).map(el => el.textContent.toLowerCase());
                        
                        // Look for specific indicators in form text
                        const formSuccessIndicators = successMessages.filter(msg => formText.includes(msg));
                        const formFailureIndicators = failureMessages.filter(msg => formText.includes(msg));
                        
                        // Check if page changed (redirect, new content, etc.)
                        const currentUrl = window.location.href;
                        const pageTitle = document.title;
                        
                        return {
                            hasCaptcha,
                            formStillVisible,
                            formStillFilled,
                            formSuccessIndicators,
                            formFailureIndicators,
                            errorMessages,
                            successElementMessages,
                            currentUrl,
                            pageTitle,
                            formText: formText.substring(0, 300), // First 300 chars of form text
                            captchaElements: Array.from(captchaElements).map(el => el.className || el.tagName)
                        };
                    });
                    
                    // Analyze the results
                    console.log(chalk.cyan('\n🔍 Accurate Analysis Results:'));
                    
                    if (analysis.hasCaptcha) {
                        console.log(chalk.red('❌ CAPTCHA DETECTED! The site is now showing a CAPTCHA.'));
                        console.log(chalk.red('   This means the site detected automated activity and blocked you.'));
                        console.log(chalk.red(`   CAPTCHA elements found: ${analysis.captchaElements.join(', ')}`));
                    } else if (analysis.formFailureIndicators.length > 0) {
                        console.log(chalk.red('❌ FAILURE! Form submission was blocked or failed!'));
                        console.log(chalk.red(`   Failure indicators found: ${analysis.formFailureIndicators.join(', ')}`));
                    } else if (analysis.formSuccessIndicators.length > 0) {
                        console.log(chalk.green('🎉 SUCCESS! Form submission was successful!'));
                        console.log(chalk.green(`   Success indicators found: ${analysis.formSuccessIndicators.join(', ')}`));
                    } else if (analysis.formStillVisible && analysis.formStillFilled) {
                        console.log(chalk.yellow('⚠️  LIKELY FAILURE! Form is still visible and filled, which suggests failure.'));
                    } else if (analysis.errorMessages.length > 0) {
                        console.log(chalk.red('❌ ERRORS DETECTED! There are error messages on the page.'));
                        console.log(chalk.red(`   Error messages: ${analysis.errorMessages.join(', ')}`));
                    } else {
                        console.log(chalk.yellow('⚠️  UNCLEAR RESULT! Could not determine if submission was successful.'));
                    }
                    
                    // Show additional info
                    console.log(chalk.blue('\n📄 Additional Info:'));
                    console.log(chalk.gray(`   Current URL: ${analysis.currentUrl}`));
                    console.log(chalk.gray(`   Page Title: ${analysis.pageTitle}`));
                    console.log(chalk.gray(`   Form still visible: ${analysis.formStillVisible}`));
                    console.log(chalk.gray(`   Form still filled: ${analysis.formStillFilled}`));
                    
                    // Show form text for debugging
                    console.log(chalk.blue('\n📄 Form text (first 300 chars):'));
                    console.log(chalk.gray(analysis.formText));
                    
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

accurateDetectionSolution();

