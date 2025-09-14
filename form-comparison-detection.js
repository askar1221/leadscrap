const { chromium } = require('playwright');
const chalk = require('chalk');

class FormComparisonDetection {
    constructor() {
        this.browser = null;
        this.page = null;
        this.results = [];
        this.deepseekApiKey = 'sk-c0d389c094234e79abc6fd3931acb099';
    }

    async initialize() {
        console.log(chalk.blue('🚀 Initializing Form Comparison Detection...'));
        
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

    async getFormAreaHTML() {
        console.log(chalk.blue('   📋 Capturing form area HTML...'));
        
        const formAreaData = await this.page.evaluate(() => {
            // Find all forms on the page
            const forms = document.querySelectorAll('form');
            const formData = [];
            
            forms.forEach((form, index) => {
                // Get the form element and its surrounding context
                const formElement = form;
                const formParent = formElement.parentElement;
                
                // Get HTML content of the form and its immediate parent
                const formHTML = formElement.outerHTML;
                const parentHTML = formParent ? formParent.outerHTML : '';
                
                // Get text content
                const formText = formElement.textContent;
                const parentText = formParent ? formParent.textContent : '';
                
                // Look for success/error messages in the form area
                const successIndicators = [
                    'thank you', 'thanks', 'success', 'subscribed', 'welcome',
                    'confirmed', 'verification sent', 'check your email'
                ];
                
                const foundSuccess = successIndicators.filter(indicator => 
                    formText.toLowerCase().includes(indicator) || 
                    parentText.toLowerCase().includes(indicator)
                );
                
                // Look for error messages
                const errorIndicators = [
                    'error', 'failed', 'invalid', 'blocked', 'captcha'
                ];
                
                const foundErrors = errorIndicators.filter(indicator => 
                    formText.toLowerCase().includes(indicator) || 
                    parentText.toLowerCase().includes(indicator)
                );
                
                formData.push({
                    index,
                    formHTML: formHTML.substring(0, 1000), // First 1000 chars
                    parentHTML: parentHTML.substring(0, 1000), // First 1000 chars
                    formText: formText.substring(0, 500), // First 500 chars
                    parentText: parentText.substring(0, 500), // First 500 chars
                    foundSuccess,
                    foundErrors,
                    hasForm: true
                });
            });
            
            return formData;
        });
    }

    async compareFormAreas(beforeData, afterData) {
        console.log(chalk.blue('   🔍 Comparing form areas before and after...'));
        
        const changes = [];
        
        for (let i = 0; i < beforeData.length; i++) {
            const before = beforeData[i];
            const after = afterData[i];
            
            if (!before || !after) continue;
            
            // Check for new success messages
            const newSuccessMessages = after.foundSuccess.filter(msg => 
                !before.foundSuccess.includes(msg)
            );
            
            // Check for new error messages
            const newErrorMessages = after.foundErrors.filter(msg => 
                !before.foundErrors.includes(msg)
            );
            
            // Check if form text changed significantly
            const textChanged = before.formText !== after.formText;
            
            // Check if parent text changed significantly
            const parentTextChanged = before.parentText !== after.parentText;
            
            changes.push({
                formIndex: i,
                newSuccessMessages,
                newErrorMessages,
                textChanged,
                parentTextChanged,
                beforeText: before.formText,
                afterText: after.formText,
                beforeParentText: before.parentText,
                afterParentText: after.parentText
            });
        }
        
        return changes;
    }

    async analyzeWithAI(formChanges, url) {
        console.log(chalk.blue('   🤖 Analyzing form changes with AI...'));
        
        try {
            const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.deepseekApiKey}`
                },
                body: JSON.stringify({
                    model: 'deepseek-chat',
                    messages: [
                        {
                            role: 'system',
                            content: `You are an expert at analyzing form submission results by comparing HTML before and after submission.

Your task is to determine if an email subscription form submission was successful based on changes in the form area.

SUCCESS INDICATORS (any of these suggest SUCCESS):
- New success messages appeared: "thank you", "thanks", "success", "subscribed", "welcome", "confirmed"
- Form text changed to show positive feedback
- Parent area text changed to show confirmation
- Any positive indicators that weren't there before

FAILURE INDICATORS (any of these suggest FAILED):
- New error messages appeared: "error", "failed", "invalid", "blocked", "captcha"
- Form text changed to show negative feedback
- Parent area text changed to show errors

IMPORTANT:
- Focus on NEW messages that appeared after submission
- If you see "thank you" or similar positive messages that weren't there before, it's SUCCESS
- If you see error messages that weren't there before, it's FAILED
- If no significant changes, it's UNCLEAR

Respond with ONLY one of these exact responses:
- "SUCCESS" - if you see positive changes indicating success
- "FAILED" - if you see negative changes indicating failure
- "UNCLEAR" - if you cannot determine the result

Do not provide explanations, just the single word response.`
                        },
                        {
                            role: 'user',
                            content: `Analyze these form changes from ${url} after email subscription form submission:

FORM CHANGES:
${JSON.stringify(formChanges, null, 2)}

Was the email opt-in successful based on these form area changes?`
                        }
                    ],
                    temperature: 0.1,
                    max_tokens: 10
                })
            });

            if (!response.ok) {
                throw new Error(`DeepSeek API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            const aiResult = data.choices[0].message.content.trim().toUpperCase();
            
            console.log(chalk.cyan(`   🤖 AI Analysis Result: ${aiResult}`));
            
            return aiResult;
            
        } catch (error) {
            console.log(chalk.yellow(`   ⚠️  AI analysis failed: ${error.message}`));
            return 'UNCLEAR';
        }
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
            
            // Capture form area BEFORE submission
            console.log(chalk.blue('   📸 Capturing form area BEFORE submission...'));
            const beforeFormData = await this.getFormAreaHTML();
            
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
                        // Wait for response
                        await this.page.waitForTimeout(5000);
                        
                        // Capture form area AFTER submission
                        console.log(chalk.blue('   📸 Capturing form area AFTER submission...'));
                        const afterFormData = await this.getFormAreaHTML();
                        
                        // Compare form areas
                        const formChanges = await this.compareFormAreas(beforeFormData, afterFormData);
                        
                        console.log(chalk.cyan('   📊 Form Changes Detected:'));
                        formChanges.forEach((change, index) => {
                            console.log(chalk.gray(`      Form ${index + 1}:`));
                            console.log(chalk.gray(`         New success messages: ${change.newSuccessMessages.length > 0 ? change.newSuccessMessages.join(', ') : 'NONE'}`));
                            console.log(chalk.gray(`         New error messages: ${change.newErrorMessages.length > 0 ? change.newErrorMessages.join(', ') : 'NONE'}`));
                            console.log(chalk.gray(`         Text changed: ${change.textChanged ? 'YES' : 'NO'}`));
                            console.log(chalk.gray(`         Parent text changed: ${change.parentTextChanged ? 'YES' : 'NO'}`));
                        });
                        
                        // Analyze with AI
                        const aiResult = await this.analyzeWithAI(formChanges, url);
                        
                        // Analyze the result based on AI analysis
                        console.log(chalk.cyan('   🔍 FINAL RESULT ANALYSIS:'));
                        
                        if (aiResult === 'SUCCESS') {
                            console.log(chalk.green('   🎉 SUCCESS! AI detected successful opt-in based on form changes!'));
                            siteResult.status = 'success';
                            siteResult.message = 'AI detected successful opt-in based on form changes';
                            siteResult.success = true;
                        } else if (aiResult === 'FAILED') {
                            console.log(chalk.red('   ❌ FAILED! AI detected failed opt-in based on form changes!'));
                            siteResult.status = 'failed';
                            siteResult.message = 'AI detected failed opt-in based on form changes';
                        } else {
                            console.log(chalk.yellow('   ❓ UNCLEAR! AI could not determine result from form changes.'));
                            siteResult.status = 'unclear';
                            siteResult.message = 'AI could not determine result from form changes';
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
        console.log(chalk.blue(`🚀 Processing ${sites.length} sites with form comparison detection...`));
        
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
                              result.status === 'failed' ? chalk.red :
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
        const failedCount = this.results.filter(r => r.status === 'failed').length;
        const unclearCount = this.results.filter(r => r.status === 'unclear').length;
        const otherCount = this.results.filter(r => !r.success && r.status !== 'failed' && r.status !== 'unclear').length;
        
        console.log(chalk.cyan('📈 STATISTICS:'));
        console.log(chalk.green(`   ✅ Successful: ${successCount}/${sites.length}`));
        console.log(chalk.red(`   ❌ Failed: ${failedCount}/${sites.length}`));
        console.log(chalk.yellow(`   ❓ Unclear: ${unclearCount}/${sites.length}`));
        console.log(chalk.yellow(`   ⚠️  Other: ${otherCount}/${sites.length}`));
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
    
    const processor = new FormComparisonDetection();
    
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

module.exports = FormComparisonDetection;
