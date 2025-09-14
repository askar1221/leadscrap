const puppeteer = require('puppeteer');
const { Solver } = require('2captcha');
require('dotenv').config();
const chalk = require('chalk');
const ora = require('ora');

class EmailOptInTool {
    constructor() {
        this.browser = null;
        this.page = null;
        this.solver = null;
        
        // Initialize 2captcha solver if API key is provided
        if (process.env.CAPTCHA_API_KEY) {
            this.solver = new Solver(process.env.CAPTCHA_API_KEY);
        }
    }

    async initialize() {
        console.log(chalk.blue('🚀 Initializing Email Opt-In Tool...'));
        
        this.browser = await puppeteer.launch({
            headless: false, // Set to true for production
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--no-zygote',
                '--disable-gpu'
            ]
        });

        this.page = await this.browser.newPage();
        
        // Set user agent to avoid detection
        await this.page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // Set viewport
        await this.page.setViewport({ width: 1366, height: 768 });
        
        console.log(chalk.green('✅ Browser initialized successfully'));
    }

    async scanForOptInForm(url) {
        console.log(chalk.yellow(`🔍 Scanning ${url} for opt-in forms...`));
        
        try {
            await this.page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
            
            // Wait for page to load completely
            await this.page.waitForTimeout(2000);
            
            // Look for common email opt-in form patterns
            const formData = await this.page.evaluate(() => {
                const forms = [];
                
                // Find all forms on the page
                document.querySelectorAll('form').forEach((form, index) => {
                    const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"], input[placeholder*="email"]');
                    const textInputs = form.querySelectorAll('input[type="text"]');
                    const submitButtons = form.querySelectorAll('button[type="submit"], input[type="submit"], button:contains("Subscribe"), button:contains("Sign up"), button:contains("Join")');
                    
                    if (emailInputs.length > 0 || (textInputs.length > 0 && submitButtons.length > 0)) {
                        forms.push({
                            index,
                            form: form.outerHTML,
                            emailInputs: Array.from(emailInputs).map(input => ({
                                type: input.type,
                                name: input.name,
                                id: input.id,
                                placeholder: input.placeholder,
                                selector: this.generateSelector(input)
                            })),
                            textInputs: Array.from(textInputs).map(input => ({
                                type: input.type,
                                name: input.name,
                                id: input.id,
                                placeholder: input.placeholder,
                                selector: this.generateSelector(input)
                            })),
                            submitButtons: Array.from(submitButtons).map(button => ({
                                text: button.textContent?.trim(),
                                type: button.type,
                                selector: this.generateSelector(button)
                            })),
                            action: form.action,
                            method: form.method
                        });
                    }
                });
                
                // Helper function to generate unique selectors
                function generateSelector(element) {
                    if (element.id) return `#${element.id}`;
                    if (element.className) return `.${element.className.split(' ').join('.')}`;
                    return element.tagName.toLowerCase();
                }
                
                return forms;
            });
            
            if (formData.length === 0) {
                console.log(chalk.red('❌ No email opt-in forms found on the page'));
                return null;
            }
            
            console.log(chalk.green(`✅ Found ${formData.length} potential opt-in form(s)`));
            
            // Log form details for debugging
            formData.forEach((form, index) => {
                console.log(chalk.cyan(`\n📋 Form ${index + 1}:`));
                console.log(chalk.gray(`   Method: ${form.method || 'GET'}`));
                console.log(chalk.gray(`   Action: ${form.action || 'Same page'}`));
                console.log(chalk.gray(`   Email inputs: ${form.emailInputs.length}`));
                console.log(chalk.gray(`   Text inputs: ${form.textInputs.length}`));
                console.log(chalk.gray(`   Submit buttons: ${form.submitButtons.length}`));
            });
            
            return formData;
            
        } catch (error) {
            console.error(chalk.red('❌ Error scanning page:'), error.message);
            return null;
        }
    }

    async detectCaptcha() {
        console.log(chalk.yellow('🔍 Detecting CAPTCHA...'));
        
        try {
            const captchaData = await this.page.evaluate(() => {
                const captchas = [];
                
                // Look for reCAPTCHA
                const recaptchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"]');
                recaptchaElements.forEach(element => {
                    const sitekey = element.getAttribute('data-sitekey') || 
                                   element.querySelector('[data-sitekey]')?.getAttribute('data-sitekey');
                    if (sitekey) {
                        captchas.push({
                            type: 'recaptcha',
                            sitekey,
                            element: element.outerHTML
                        });
                    }
                });
                
                // Look for hCaptcha
                const hcaptchaElements = document.querySelectorAll('[data-hcaptcha-widget-id], iframe[src*="hcaptcha"]');
                hcaptchaElements.forEach(element => {
                    const sitekey = element.getAttribute('data-sitekey') || 
                                   element.querySelector('[data-sitekey]')?.getAttribute('data-sitekey');
                    if (sitekey) {
                        captchas.push({
                            type: 'hcaptcha',
                            sitekey,
                            element: element.outerHTML
                        });
                    }
                });
                
                // Look for invisible CAPTCHA indicators
                const invisibleCaptcha = document.querySelectorAll('[data-callback], [data-badge], .captcha-invisible');
                if (invisibleCaptcha.length > 0) {
                    captchas.push({
                        type: 'invisible',
                        sitekey: 'invisible',
                        element: 'Invisible CAPTCHA detected'
                    });
                }
                
                return captchas;
            });
            
            if (captchaData.length > 0) {
                console.log(chalk.yellow(`⚠️  Found ${captchaData.length} CAPTCHA(s):`));
                captchaData.forEach(captcha => {
                    console.log(chalk.gray(`   Type: ${captcha.type}, Sitekey: ${captcha.sitekey}`));
                });
                return captchaData;
            } else {
                console.log(chalk.green('✅ No CAPTCHA detected'));
                return [];
            }
            
        } catch (error) {
            console.error(chalk.red('❌ Error detecting CAPTCHA:'), error.message);
            return [];
        }
    }

    async solveCaptcha(captchaData) {
        if (!this.solver || captchaData.length === 0) {
            console.log(chalk.yellow('⚠️  No CAPTCHA solver available or no CAPTCHA detected'));
            return false;
        }
        
        console.log(chalk.blue('🧩 Solving CAPTCHA...'));
        
        try {
            for (const captcha of captchaData) {
                if (captcha.type === 'recaptcha' && captcha.sitekey !== 'invisible') {
                    console.log(chalk.blue(`   Solving reCAPTCHA with sitekey: ${captcha.sitekey}`));
                    
                    const result = await this.solver.recaptcha(
                        captcha.sitekey,
                        this.page.url()
                    );
                    
                    if (result.data) {
                        console.log(chalk.green('✅ CAPTCHA solved successfully'));
                        
                        // Inject the solved CAPTCHA token
                        await this.page.evaluate((token) => {
                            // Try to find the reCAPTCHA response input
                            const responseInput = document.querySelector('textarea[name="g-recaptcha-response"]') ||
                                               document.querySelector('input[name="g-recaptcha-response"]');
                            if (responseInput) {
                                responseInput.value = token;
                            }
                            
                            // Also try to set it in the global scope for some implementations
                            if (typeof window.grecaptcha !== 'undefined') {
                                window.grecaptcha.getResponse = () => token;
                            }
                        }, result.data);
                        
                        return true;
                    }
                }
            }
            
            console.log(chalk.yellow('⚠️  CAPTCHA solving completed'));
            return true;
            
        } catch (error) {
            console.error(chalk.red('❌ Error solving CAPTCHA:'), error.message);
            return false;
        }
    }

    async fillOptInForm(formData, email = 'test@example.com') {
        if (!formData || formData.length === 0) {
            console.log(chalk.red('❌ No form data provided'));
            return false;
        }
        
        console.log(chalk.blue('📝 Filling opt-in form...'));
        
        try {
            // Use the first form found
            const form = formData[0];
            
            // Fill email inputs
            for (const emailInput of form.emailInputs) {
                try {
                    await this.page.type(emailInput.selector, email);
                    console.log(chalk.green(`✅ Filled email input: ${emailInput.selector}`));
                } catch (error) {
                    console.log(chalk.yellow(`⚠️  Could not fill email input ${emailInput.selector}: ${error.message}`));
                }
            }
            
            // Fill text inputs that might be email fields
            for (const textInput of form.textInputs) {
                if (textInput.placeholder?.toLowerCase().includes('email') ||
                    textInput.name?.toLowerCase().includes('email') ||
                    textInput.id?.toLowerCase().includes('email')) {
                    try {
                        await this.page.type(textInput.selector, email);
                        console.log(chalk.green(`✅ Filled text input as email: ${textInput.selector}`));
                    } catch (error) {
                        console.log(chalk.yellow(`⚠️  Could not fill text input ${textInput.selector}: ${error.message}`));
                    }
                }
            }
            
            console.log(chalk.green('✅ Form filled successfully'));
            return true;
            
        } catch (error) {
            console.error(chalk.red('❌ Error filling form:'), error.message);
            return false;
        }
    }

    async submitForm(formData) {
        if (!formData || formData.length === 0) {
            console.log(chalk.red('❌ No form data provided'));
            return false;
        }
        
        console.log(chalk.blue('🚀 Submitting form...'));
        
        try {
            const form = formData[0];
            
            // Try to submit using the first submit button
            if (form.submitButtons.length > 0) {
                const submitButton = form.submitButtons[0];
                
                // Wait for any CAPTCHA to be solved
                await this.page.waitForTimeout(2000);
                
                // Click the submit button
                await this.page.click(submitButton.selector);
                console.log(chalk.green(`✅ Clicked submit button: ${submitButton.text || submitButton.selector}`));
                
                // Wait for form submission
                await this.page.waitForTimeout(3000);
                
                // Check for success indicators
                const success = await this.page.evaluate(() => {
                    const successIndicators = [
                        'Thank you',
                        'Success',
                        'Welcome',
                        'Subscribed',
                        'Confirmed',
                        'You\'re in'
                    ];
                    
                    const pageText = document.body.textContent.toLowerCase();
                    return successIndicators.some(indicator => 
                        pageText.includes(indicator.toLowerCase())
                    );
                });
                
                if (success) {
                    console.log(chalk.green('🎉 Form submitted successfully!'));
                    return true;
                } else {
                    console.log(chalk.yellow('⚠️  Form submitted, but success not confirmed'));
                    return true;
                }
            } else {
                console.log(chalk.red('❌ No submit button found'));
                return false;
            }
            
        } catch (error) {
            console.error(chalk.red('❌ Error submitting form:'), error.message);
            return false;
        }
    }

    async run(url, email = 'test@example.com') {
        try {
            await this.initialize();
            
            // Scan for opt-in forms
            const formData = await this.scanForOptInForm(url);
            if (!formData) {
                throw new Error('No opt-in forms found');
            }
            
            // Detect CAPTCHA
            const captchaData = await this.detectCaptcha();
            
            // Solve CAPTCHA if present
            if (captchaData.length > 0) {
                await this.solveCaptcha(captchaData);
            }
            
            // Fill the form
            const formFilled = await this.fillOptInForm(formData, email);
            if (!formFilled) {
                throw new Error('Failed to fill form');
            }
            
            // Submit the form
            const formSubmitted = await this.submitForm(formData);
            if (!formSubmitted) {
                throw new Error('Failed to submit form');
            }
            
            console.log(chalk.green('🎉 Email opt-in process completed successfully!'));
            
        } catch (error) {
            console.error(chalk.red('❌ Error during execution:'), error.message);
        } finally {
            if (this.browser) {
                await this.browser.close();
            }
        }
    }

    async close() {
        if (this.browser) {
            await this.browser.close();
        }
    }
}

// Main execution
async function main() {
    const url = process.argv[2];
    const email = process.argv[3] || 'test@example.com';
    
    if (!url) {
        console.log(chalk.red('❌ Please provide a URL as an argument'));
        console.log(chalk.blue('Usage: node index.js <URL> [email]'));
        console.log(chalk.blue('Example: node index.js https://example.com test@example.com'));
        process.exit(1);
    }
    
    console.log(chalk.blue(`🎯 Starting email opt-in process for: ${url}`));
    console.log(chalk.blue(`📧 Using email: ${email}`));
    
    const tool = new EmailOptInTool();
    await tool.run(url, email);
}

// Run if called directly
if (require.main === module) {
    main().catch(console.error);
}

module.exports = EmailOptInTool;
