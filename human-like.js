const puppeteer = require('puppeteer');
require('dotenv').config();
const chalk = require('chalk');

class HumanLikeEmailOptIn {
    constructor() {
        this.browser = null;
        this.page = null;
    }

    async initialize() {
        console.log(chalk.blue('🚀 Initializing Human-Like Email Opt-In Tool...'));
        
        try {
            // Try different Chrome executable paths
            const chromePaths = [
                '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
                '/Applications/Chromium.app/Contents/MacOS/Chromium',
                '/usr/bin/google-chrome',
                '/usr/bin/chromium-browser',
                '/usr/bin/chromium'
            ];
            
            let browser = null;
            let executablePath = null;
            
            // Try to find an available Chrome executable
            for (const path of chromePaths) {
                try {
                    const fs = require('fs');
                    if (fs.existsSync(path)) {
                        executablePath = path;
                        console.log(chalk.blue(`   Found Chrome at: ${path}`));
                        break;
                    }
                } catch (e) {
                    // Continue to next path
                }
            }
            
            if (!executablePath) {
                console.log(chalk.yellow('⚠️  Chrome not found, trying to use system default...'));
                console.log(chalk.blue('   This might take a moment as Puppeteer downloads Chrome...'));
            }
            
            this.browser = await puppeteer.launch({
                headless: false,
                executablePath: executablePath,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-blink-features=AutomationControlled',
                    '--disable-web-security',
                    '--disable-features=VizDisplayCompositor',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--disable-renderer-backgrounding',
                    '--disable-features=TranslateUI',
                    '--disable-ipc-flooding-protection'
                ]
            });

            this.page = await this.browser.newPage();
            
            // Set longer timeouts
            this.page.setDefaultTimeout(60000);
            this.page.setDefaultNavigationTimeout(60000);
            
            // Remove webdriver property
            await this.page.evaluateOnNewDocument(() => {
                delete navigator.__proto__.webdriver;
                Object.defineProperty(navigator, 'webdriver', {
                    get: () => undefined,
                });
            });

            // Set realistic user agent
            await this.page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
            
            // Set viewport
            await this.page.setViewport({ width: 1366, height: 768 });
            
            // Add random mouse movements and scrolling
            await this.page.evaluateOnNewDocument(() => {
                // Override mouse events to add randomness
                const originalMouseEvent = MouseEvent;
                window.MouseEvent = function(type, init) {
                    if (init) {
                        init.movementX = init.movementX || Math.floor(Math.random() * 10) - 5;
                        init.movementY = init.movementY || Math.floor(Math.random() * 10) - 5;
                    }
                    return new originalMouseEvent(type, init);
                };
            });
            
            console.log(chalk.green('✅ Browser initialized with human-like behavior'));
        } catch (error) {
            console.error(chalk.red('❌ Error initializing browser:'), error.message);
            
            // Provide helpful error message
            if (error.message.includes('socket hang up') || error.message.includes('ECONNRESET')) {
                console.log(chalk.yellow('\n💡 Troubleshooting tips:'));
                console.log(chalk.gray('   1. Make sure you have a stable internet connection'));
                console.log(chalk.gray('   2. Try installing Chrome: https://www.google.com/chrome/'));
                console.log(chalk.gray('   3. Or try running: npm install puppeteer --force'));
                console.log(chalk.gray('   4. Check if any antivirus/firewall is blocking the connection'));
            }
            
            throw error;
        }
    }

    async humanLikeDelay(min = 500, max = 2000) {
        const delay = Math.floor(Math.random() * (max - min + 1)) + min;
        await this.page.waitForTimeout(delay);
    }

    async humanLikeScroll() {
        // Random scrolling behavior
        const scrollAmount = Math.floor(Math.random() * 300) + 100;
        await this.page.evaluate((amount) => {
            window.scrollBy(0, amount);
        }, scrollAmount);
        await this.humanLikeDelay(300, 800);
    }

    async humanLikeMouseMovement() {
        // Random mouse movements
        const x = Math.floor(Math.random() * 800) + 100;
        const y = Math.floor(Math.random() * 600) + 100;
        await this.page.mouse.move(x, y);
        await this.humanLikeDelay(100, 300);
    }

    async scanForOptInForm(url) {
        console.log(chalk.yellow(`🔍 Scanning ${url} for opt-in forms...`));
        
        try {
            // Try to navigate to the page with retry logic
            let retryCount = 0;
            const maxRetries = 3;
            
            while (retryCount < maxRetries) {
                try {
                    console.log(chalk.blue(`   Attempt ${retryCount + 1}/${maxRetries} to load page...`));
                    
                    await this.page.goto(url, { 
                        waitUntil: 'domcontentloaded', 
                        timeout: 60000 
                    });
                    
                    // Wait for page to load completely
                    await this.page.waitForTimeout(3000);
                    
                    console.log(chalk.green('   ✅ Page loaded successfully'));
                    break;
                    
                } catch (navigationError) {
                    retryCount++;
                    console.log(chalk.yellow(`   ⚠️  Navigation attempt ${retryCount} failed: ${navigationError.message}`));
                    
                    if (retryCount >= maxRetries) {
                        throw new Error(`Failed to load page after ${maxRetries} attempts: ${navigationError.message}`);
                    }
                    
                    // Wait before retry
                    await this.page.waitForTimeout(2000);
                }
            }
            
            // Human-like behavior: scroll and move mouse
            await this.humanLikeScroll();
            await this.humanLikeMouseMovement();
            await this.humanLikeDelay(1000, 2000);
            
            // Look for email opt-in forms
            const formData = await this.page.evaluate(() => {
                const forms = [];
                
                // Find all forms on the page
                document.querySelectorAll('form').forEach((form, index) => {
                    const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"], input[placeholder*="email"]');
                    const textInputs = form.querySelectorAll('input[type="text"]');
                    const submitButtons = form.querySelectorAll('button[type="submit"], input[type="submit"], button, input[type="button"]');
                    
                    // Look for common subscription text patterns
                    const formText = form.textContent.toLowerCase();
                    const isSubscriptionForm = formText.includes('subscribe') || 
                                            formText.includes('sign up') || 
                                            formText.includes('join') || 
                                            formText.includes('newsletter') ||
                                            formText.includes('email list');
                    
                    if ((emailInputs.length > 0 || (textInputs.length > 0 && isSubscriptionForm)) && submitButtons.length > 0) {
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
                            method: form.method,
                            isSubscriptionForm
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
            
            // Log form details
            formData.forEach((form, index) => {
                console.log(chalk.cyan(`\n📋 Form ${index + 1}:`));
                console.log(chalk.gray(`   Method: ${form.method || 'GET'}`));
                console.log(chalk.gray(`   Action: ${form.action || 'Same page'}`));
                console.log(chalk.gray(`   Email inputs: ${form.emailInputs.length}`));
                console.log(chalk.gray(`   Text inputs: ${form.textInputs.length}`));
                console.log(chalk.gray(`   Submit buttons: ${form.submitButtons.length}`));
                console.log(chalk.gray(`   Subscription form: ${form.isSubscriptionForm}`));
            });
            
            return formData;
            
        } catch (error) {
            console.error(chalk.red('❌ Error scanning page:'), error.message);
            return null;
        }
    }

    async detectAndHandleCaptcha() {
        console.log(chalk.yellow('🔍 Detecting and handling CAPTCHA...'));
        
        try {
            const captchaData = await this.page.evaluate(() => {
                const captchas = [];
                
                // Look for various CAPTCHA types
                const recaptchaElements = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"]');
                const hcaptchaElements = document.querySelectorAll('[data-hcaptcha-widget-id], iframe[src*="hcaptcha"]');
                const invisibleCaptcha = document.querySelectorAll('[data-callback], [data-badge], .captcha-invisible');
                
                if (recaptchaElements.length > 0) {
                    captchas.push({ type: 'recaptcha', count: recaptchaElements.length });
                }
                if (hcaptchaElements.length > 0) {
                    captchas.push({ type: 'hcaptcha', count: hcaptchaElements.length });
                }
                if (invisibleCaptcha.length > 0) {
                    captchas.push({ type: 'invisible', count: invisibleCaptcha.length });
                }
                
                return captchas;
            });
            
            if (captchaData.length > 0) {
                console.log(chalk.yellow(`⚠️  Found ${captchaData.length} CAPTCHA type(s):`));
                captchaData.forEach(captcha => {
                    console.log(chalk.gray(`   Type: ${captcha.type}, Count: ${captcha.count}`));
                });
                
                // Human-like behavior to potentially trigger invisible CAPTCHA
                console.log(chalk.blue('🔄 Attempting human-like behavior to trigger CAPTCHA...'));
                
                // Random mouse movements
                for (let i = 0; i < 3; i++) {
                    await this.humanLikeMouseMovement();
                    await this.humanLikeDelay(500, 1000);
                }
                
                // Random scrolling
                await this.humanLikeScroll();
                await this.humanLikeDelay(1000, 2000);
                
                return true;
            } else {
                console.log(chalk.green('✅ No CAPTCHA detected'));
                return false;
            }
            
        } catch (error) {
            console.error(chalk.red('❌ Error detecting CAPTCHA:'), error.message);
            return false;
        }
    }

    async humanLikeType(selector, text) {
        try {
            // Focus on the input
            await this.page.focus(selector);
            await this.humanLikeDelay(200, 500);
            
            // Type with human-like delays
            for (let i = 0; i < text.length; i++) {
                await this.page.keyboard.type(text[i]);
                await this.humanLikeDelay(50, 150);
            }
            
            // Sometimes pause mid-typing (human behavior)
            if (Math.random() > 0.7) {
                await this.humanLikeDelay(300, 800);
            }
            
            await this.humanLikeDelay(200, 500);
            
        } catch (error) {
            console.log(chalk.yellow(`⚠️  Could not type in ${selector}: ${error.message}`));
        }
    }

    async fillOptInForm(formData, email = 'test@example.com') {
        if (!formData || formData.length === 0) {
            console.log(chalk.red('❌ No form data provided'));
            return false;
        }
        
        console.log(chalk.blue('📝 Filling opt-in form with human-like behavior...'));
        
        try {
            const form = formData[0];
            
            // Fill email inputs first
            for (const emailInput of form.emailInputs) {
                console.log(chalk.blue(`   Filling email input: ${emailInput.selector}`));
                await this.humanLikeType(emailInput.selector, email);
                await this.humanLikeDelay(500, 1000);
            }
            
            // Fill text inputs that might be email fields
            for (const textInput of form.textInputs) {
                if (textInput.placeholder?.toLowerCase().includes('email') ||
                    textInput.name?.toLowerCase().includes('email') ||
                    textInput.id?.toLowerCase().includes('email')) {
                    console.log(chalk.blue(`   Filling text input as email: ${textInput.selector}`));
                    await this.humanLikeType(textInput.selector, email);
                    await this.humanLikeDelay(500, 1000);
                }
            }
            
            // Human-like behavior: move mouse around
            await this.humanLikeMouseMovement();
            await this.humanLikeDelay(1000, 2000);
            
            console.log(chalk.green('✅ Form filled successfully'));
            return true;
            
        } catch (error) {
            console.error(chalk.red('❌ Error filling form:'), error.message);
            return false;
        }
    }

    async humanLikeSubmit(formData) {
        if (!formData || formData.length === 0) {
            console.log(chalk.red('❌ No form data provided'));
            return false;
        }
        
        console.log(chalk.blue('🚀 Submitting form with human-like behavior...'));
        
        try {
            const form = formData[0];
            
            if (form.submitButtons.length > 0) {
                const submitButton = form.submitButtons[0];
                
                // Human-like behavior before clicking
                await this.humanLikeMouseMovement();
                await this.humanLikeDelay(500, 1000);
                
                // Move mouse to button
                await this.page.hover(submitButton.selector);
                await this.humanLikeDelay(200, 500);
                
                // Click with human-like timing
                await this.page.click(submitButton.selector);
                console.log(chalk.green(`✅ Clicked submit button: ${submitButton.text || submitButton.selector}`));
                
                // Wait for form submission
                await this.humanLikeDelay(2000, 4000);
                
                // Check for success indicators
                const success = await this.page.evaluate(() => {
                    const successIndicators = [
                        'thank you', 'success', 'welcome', 'subscribed', 
                        'confirmed', 'you\'re in', 'subscription confirmed'
                    ];
                    
                    const pageText = document.body.textContent.toLowerCase();
                    return successIndicators.some(indicator => pageText.includes(indicator));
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
            
            // Detect and handle CAPTCHA
            await this.detectAndHandleCaptcha();
            
            // Fill the form
            const formFilled = await this.fillOptInForm(formData, email);
            if (!formFilled) {
                throw new Error('Failed to fill form');
            }
            
            // Submit the form
            const formSubmitted = await this.humanLikeSubmit(formData);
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
        console.log(chalk.blue('Usage: node human-like.js <URL> [email]'));
        console.log(chalk.blue('Example: node human-like.js https://example.com test@example.com'));
        process.exit(1);
    }
    
    console.log(chalk.blue(`🎯 Starting human-like email opt-in process for: ${url}`));
    console.log(chalk.blue(`📧 Using email: ${email}`));
    
    const tool = new HumanLikeEmailOptIn();
    await tool.run(url, email);
}

// Run if called directly
if (require.main === module) {
    main().catch(console.error);
}

module.exports = HumanLikeEmailOptIn;
