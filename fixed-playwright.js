const { chromium } = require('playwright');
const chalk = require('chalk');

async function fixedPlaywrightSolution() {
    console.log(chalk.blue('🚀 Fixed Playwright Solution - Let\'s get this right!'));
    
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
        
        // Look for email forms with more detailed scanning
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
            console.log(chalk.yellow('   Let me check what forms are available...'));
            
            // Check for any forms at all
            const allForms = await page.evaluate(() => {
                return Array.from(document.querySelectorAll('form')).map((form, index) => ({
                    index,
                    action: form.action,
                    method: form.method,
                    text: form.textContent.substring(0, 200),
                    inputs: Array.from(form.querySelectorAll('input')).map(input => ({
                        type: input.type,
                        name: input.name,
                        id: input.id,
                        placeholder: input.placeholder,
                        value: input.value
                    }))
                }));
            });
            
            console.log(chalk.blue(`   Found ${allForms.length} total forms:`));
            allForms.forEach((form, index) => {
                console.log(chalk.gray(`   Form ${index + 1}: ${form.inputs.length} inputs`));
                form.inputs.forEach(input => {
                    console.log(chalk.gray(`     - ${input.type} input: ${input.name || input.id || 'unnamed'} (placeholder: ${input.placeholder})`));
                });
            });
            
        } else {
            console.log(chalk.green(`✅ Found ${forms.length} email form(s)!`));
            
            // Process the first form
            const form = forms[0];
            console.log(chalk.cyan(`\n📋 Processing Form:`));
            console.log(chalk.gray(`   Email inputs: ${form.emailInputs.length}`));
            console.log(chalk.gray(`   Text inputs: ${form.textInputs.length}`));
            console.log(chalk.gray(`   Submit buttons: ${form.submitButtons.length}`));
            console.log(chalk.gray(`   Subscription form: ${form.isSubscriptionForm}`));
            
            // Show form details
            if (form.emailInputs.length > 0) {
                console.log(chalk.blue('   Email inputs found:'));
                form.emailInputs.forEach((input, index) => {
                    console.log(chalk.gray(`     ${index + 1}. ${input.selector} (placeholder: ${input.placeholder})`));
                });
            }
            
            if (form.textInputs.length > 0) {
                console.log(chalk.blue('   Text inputs found:'));
                form.textInputs.forEach((input, index) => {
                    console.log(chalk.gray(`     ${index + 1}. ${input.selector} (placeholder: ${input.placeholder})`));
                });
            }
            
            // Try to fill the form
            console.log(chalk.blue('   Attempting to fill form...'));
            
            let formFilled = false;
            
            // Fill email input first
            if (form.emailInputs.length > 0) {
                const emailInput = form.emailInputs[0];
                console.log(chalk.blue(`   Filling email input: ${emailInput.selector}`));
                
                try {
                    // Clear the input first
                    await page.fill(emailInput.selector, '');
                    await page.waitForTimeout(500);
                    
                    // Type the email
                    await page.fill(emailInput.selector, 'bilalas0006@gmail.com');
                    console.log(chalk.green('✅ Email filled!'));
                    
                    // Verify it was filled
                    const filledValue = await page.inputValue(emailInput.selector);
                    console.log(chalk.blue(`   Verified: Input now contains: "${filledValue}"`));
                    
                    formFilled = true;
                } catch (error) {
                    console.log(chalk.yellow(`⚠️  Could not fill email input: ${error.message}`));
                    
                    // Try alternative method
                    try {
                        await page.click(emailInput.selector);
                        await page.waitForTimeout(500);
                        await page.keyboard.type('bilalas0006@gmail.com');
                        console.log(chalk.green('✅ Email filled with alternative method!'));
                        formFilled = true;
                    } catch (error2) {
                        console.log(chalk.yellow(`⚠️  Alternative method also failed: ${error2.message}`));
                    }
                }
            } else if (form.textInputs.length > 0) {
                // Try the first text input that might be for email
                const textInput = form.textInputs[0];
                console.log(chalk.blue(`   Filling text input: ${textInput.selector}`));
                
                try {
                    // Clear the input first
                    await page.fill(textInput.selector, '');
                    await page.waitForTimeout(500);
                    
                    // Type the email
                    await page.fill(textInput.selector, 'bilalas0006@gmail.com');
                    console.log(chalk.green('✅ Email filled in text input!'));
                    
                    // Verify it was filled
                    const filledValue = await page.inputValue(textInput.selector);
                    console.log(chalk.blue(`   Verified: Input now contains: "${filledValue}"`));
                    
                    formFilled = true;
                } catch (error) {
                    console.log(chalk.yellow(`⚠️  Could not fill text input: ${error.message}`));
                }
            }
            
            if (formFilled) {
                // Wait a bit
                await page.waitForTimeout(2000);
                
                // Try to submit
                if (form.submitButtons.length > 0) {
                    const submitButton = form.submitButtons[0];
                    console.log(chalk.blue(`   Clicking submit button: ${submitButton.text || submitButton.selector}`));
                    
                    try {
                        await page.click(submitButton.selector);
                        console.log(chalk.green('✅ Form submitted!'));
                        
                        // Wait for response
                        await page.waitForTimeout(3000);
                        
                        // Check for success indicators
                        const success = await page.evaluate(() => {
                            const successIndicators = [
                                'thank you', 'success', 'welcome', 'subscribed', 
                                'confirmed', 'you\'re in', 'subscription confirmed',
                                'email sent', 'check your email', 'verification'
                            ];
                            
                            const pageText = document.body.textContent.toLowerCase();
                            return successIndicators.some(indicator => pageText.includes(indicator));
                        });
                        
                        if (success) {
                            console.log(chalk.green('🎉 Form submitted successfully!'));
                        } else {
                            console.log(chalk.yellow('⚠️  Form submitted, but success not confirmed'));
                        }
                        
                    } catch (error) {
                        console.log(chalk.yellow(`⚠️  Could not click submit button: ${error.message}`));
                    }
                }
            }
        }
        
        // Keep browser open for a bit so you can see what happened
        console.log(chalk.blue('⏳ Keeping browser open for 15 seconds so you can see what happened...'));
        await page.waitForTimeout(15000);
        
        await browser.close();
        console.log(chalk.green('🎉 Process completed!'));
        
    } catch (error) {
        console.error(chalk.red('❌ Error:'), error.message);
        console.error(chalk.red('Full error:'), error);
    }
}

fixedPlaywrightSolution();

