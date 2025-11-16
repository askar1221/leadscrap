const { chromium } = require('playwright');
const chalk = require('chalk');
const { matchPatterns, getPattern, updatePatternStats, addKnownSite } = require('./pattern-library');

class RobustFormProcessor {
    constructor() {
        this.browser = null;
        this.page = null;
        this.results = [];
        this.deepseekApiKey = 'sk-c0d389c094234e79abc6fd3931acb099';
    }

    // Normalize problematic selectors (e.g., IDs containing brackets or starting with numbers) to a safe CSS form
    resolveSelector(selector) {
        if (!selector || typeof selector !== 'string') return selector;
        
        // Handle cases like: input#login-customer[email]  or  #login-customer[email]  or  #1616620190198_formbutton
        // Convert to: input[id="login-customer[email]"]    or  [id="login-customer[email]"]  or  [id="1616620190198_formbutton"]
        const hashIndex = selector.indexOf('#');
        if (hashIndex !== -1) {
            // Extract tag (if any) before '#'
            const tagPart = hashIndex > 0 ? selector.slice(0, hashIndex).trim() : '';
            // Extract id after '#'
            const idPart = selector.slice(hashIndex + 1).trim();
            // If id contains problematic characters OR starts with a number, use attribute selector
            if (/[\\[\\]\\.\\:\\s]/.test(idPart) || /^[0-9]/.test(idPart)) {
                const tagPrefix = tagPart && /^[a-zA-Z]+[a-zA-Z0-9-]*$/.test(tagPart) ? `${tagPart}` : '*';
                return `${tagPrefix}[id="${idPart}"]`;
            }
        }
        return selector;
    }

    // Find nearest submit button to a given selector (email field), avoiding known non-form submits
    async findNearestSubmitForSelector(selector, frame = null) {
        const targetFrame = frame || this.page;
        try {
            const handle = await targetFrame.$(selector);
            if (!handle) return null;
            const submitInfo = await targetFrame.evaluate((el) => {
                function isVisible(e) {
                    if (!e) return false;
                    const style = window.getComputedStyle(e);
                    const rect = e.getBoundingClientRect();
                    return e.offsetParent !== null &&
                           style.visibility !== 'hidden' &&
                           style.display !== 'none' &&
                           parseFloat(style.opacity || '1') > 0 &&
                           rect.width > 0 && rect.height > 0;
                }
                function toSimpleSelector(e) {
                    if (e.id) return `#${e.id}`;
                    if (e.getAttribute('name')) return `${e.tagName.toLowerCase()}[name="${e.getAttribute('name')}"]`;
                    // Include classes for better specificity
                    const classes = e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
                    return e.tagName.toLowerCase() + classes;
                }
                function findIn(root) {
                    const cands = Array.from(root.querySelectorAll('button, input[type="submit"]'));
                    const filtered = cands.filter(btn => {
                        const txt = (btn.textContent || '').toLowerCase().trim();
                        const cls = (btn.className || '').toLowerCase();
                        const id = (btn.id || '').toLowerCase();
                        if (!isVisible(btn)) return false;
                        if (cls.includes('search-bar__submit')) return false;
                        if (cls.includes('modal__close') || txt === '×') return false;
                        if (cls.includes('footer__title')) return false;
                        if (cls.includes('cookie') || id.includes('cookie') || txt.includes('cookie')) return false;
                        if (cls.includes('consent') || id.includes('consent') || txt.includes('consent')) return false;
                        if (txt.includes('privacy')) return false;
                        return true;
                    });
                    // Prefer submit type
                    filtered.sort((a, b) => {
                        const aw = (a.type === 'submit' ? 2 : 1);
                        const bw = (b.type === 'submit' ? 2 : 1);
                        return bw - aw;
                    });
                    return filtered[0] ? { selector: toSimpleSelector(filtered[0]), text: filtered[0].textContent?.trim() || '' } : null;
                }
                // climb ancestors
                let cur = el;
                for (let i = 0; i < 6 && cur; i++) {
                    const cand = findIn(cur);
                    if (cand) return cand;
                    cur = cur.parentElement;
                }
                const form = el.closest('form');
                if (form) {
                    const cand = findIn(form);
                    if (cand) return cand;
                }
                // fallback page-level (least preferred)
                return findIn(document);
            }, handle);
            return submitInfo;
        } catch {
            return null;
        }
    }

    async initialize() {
        console.log(chalk.blue('🚀 Initializing Robust Form Processor...'));
        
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

    async humanLikeType(selector, text, frame = null) {
        const targetFrame = frame || this.page;
        const safe = this.resolveSelector(selector);
        
        try {
            // First try to make element visible and scroll into view
            await targetFrame.evaluate((sel) => {
                const el = document.querySelector(sel);
                if (el) {
                    // Force visibility
                    el.style.display = '';
                    el.style.visibility = 'visible';
                    el.style.opacity = '1';
                    // Scroll into view
                    el.scrollIntoView({ behavior: 'instant', block: 'center' });
                    // Remove disabled/readonly
                    el.removeAttribute('disabled');
                    el.removeAttribute('readonly');
                }
            }, safe).catch(() => {});
            
            await targetFrame.waitForTimeout(300);
            
            // Focus and clear
            await targetFrame.focus(safe);
            await targetFrame.fill(safe, '');
            await targetFrame.waitForTimeout(100);
            
            // Type with moderate speed to avoid captcha
            for (let i = 0; i < text.length; i++) {
                await targetFrame.keyboard.type(text[i]);
                await targetFrame.waitForTimeout(20 + Math.random() * 30); // 20-50ms per keystroke
            }
            await targetFrame.waitForTimeout(100);
            
            // Verify the text was typed correctly
            const currentValue = await targetFrame.inputValue(safe);
            if (currentValue !== text) {
                console.log(chalk.yellow(`      ⚠️  Typing verification failed. Expected: "${text}", Got: "${currentValue}"`));
                // Try JS fallback
                await targetFrame.evaluate((sel, val) => {
                    const el = document.querySelector(sel);
                    if (el) {
                        el.value = val;
                        el.dispatchEvent(new Event('input', { bubbles: true }));
                        el.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }, safe, text);
                console.log(chalk.blue(`      🔄 Retyped with JS fallback: "${text}"`));
            }
            
        } catch (error) {
            console.log(chalk.yellow(`⚠️  Could not type in ${selector}: ${error.message}`));
            // Final JS fallback
            try {
                await targetFrame.evaluate((sel, val) => {
                    const el = document.querySelector(sel);
                    if (el) {
                        el.style.display = '';
                        el.style.visibility = 'visible';
                        el.style.opacity = '1';
                        el.scrollIntoView({ behavior: 'instant', block: 'center' });
                        el.removeAttribute('disabled');
                        el.removeAttribute('readonly');
                        el.value = val;
                        el.dispatchEvent(new Event('input', { bubbles: true }));
                        el.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }, safe, text);
                console.log(chalk.green(`      ✅ Typed with JS fallback: "${text}"`));
            } catch (fallbackError) {
                console.log(chalk.red(`      ❌ All typing methods failed for ${selector}`));
                throw error;
            }
        }
    }

    async findOptInButtonWithAI() {
        console.log(chalk.blue('   🤖 Using AI to find opt-in trigger button...'));
        
        try {
            // Get all clickable elements on the page
            const pageElements = await this.page.evaluate(() => {
                const elements = [];
                
                // Get all buttons, links, and clickable elements
                const clickableSelectors = [
                    'button',
                    'a[href]',
                    'input[type="button"]',
                    'input[type="submit"]',
                    '[role="button"]',
                    '[onclick]',
                    '.btn',
                    '.button',
                    '.cta',
                    '.call-to-action'
                ];
                
                clickableSelectors.forEach(selector => {
                    document.querySelectorAll(selector).forEach((element, index) => {
                        const text = element.textContent?.trim() || '';
                        const href = element.href || '';
                        const className = element.className || '';
                        const id = element.id || '';
                        const isVisible = element.offsetParent !== null;
                        
                        if (text.length > 0 && text.length < 100 && isVisible) {
                            elements.push({
                                tag: element.tagName.toLowerCase(),
                                text: text,
                                href: href,
                                className: className,
                                id: id,
                                selector: element.id ? `#${element.id}` : 
                                        element.className ? `.${element.className.split(' ')[0]}` :
                                        `${element.tagName.toLowerCase()}:nth-of-type(${index + 1})`,
                                isVisible: isVisible
                            });
                        }
                    });
                });
                
                return elements;
            });
            
            if (pageElements.length === 0) {
                console.log(chalk.yellow('   ⚠️  No clickable elements found'));
                return null;
            }
            
            console.log(chalk.gray(`   Found ${pageElements.length} clickable elements`));
            
            // Use AI to analyze which button is most likely to trigger an opt-in form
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
                            content: `You are an expert at identifying opt-in trigger buttons on lead generation pages that will actually open popup forms.

Your task is to analyze clickable elements and identify which one is most likely to trigger a POPUP email opt-in form.

CRITICAL: Look for buttons that will OPEN a popup/modal form, not just any opt-in button.

POPUP TRIGGER INDICATORS (HIGHEST PRIORITY):
- Text containing: "Learn More", "Get Free", "Download", "Register", "Sign Up", "Get Started", "Access", "Grab", "Send Me"
- Text containing: "Free", "Guide", "Ebook", "Course", "Training", "Playbook", "Book", "Report", "Download"
- Text containing: "Yes", "Send Me", "Get It", "I Want", "Show Me", "Get Started"
- Buttons with href="#open-popup" or similar popup triggers
- Buttons that are NOT already part of a visible form
- Buttons that are standalone CTAs (Call-to-Action)

AVOID THESE (LOW PRIORITY):
- Buttons that are already part of visible forms
- Navigation buttons: "Home", "About", "Contact", "Menu", "Login"
- Social media buttons: "Facebook", "Twitter", "Instagram", "LinkedIn"
- Generic buttons: "Click Here", "Read More", "View", "See"
- Footer/header navigation elements
- Buttons that link to external pages (not popup triggers)

ANALYSIS RULES:
1. Prioritize buttons that are NOT already in visible forms
2. Look for standalone CTA buttons that would trigger popups
3. Check if button href contains popup-related fragments (#open-popup, #popup, etc.)
4. Prefer buttons with action words like "Get", "Download", "Access", "Send Me"
5. Avoid buttons that are already part of existing form elements

RESPONSE FORMAT:
Return ONLY a JSON object with the best button:
{
  "best_button": {
    "selector": "exact CSS selector",
    "text": "button text",
    "confidence": "HIGH/MEDIUM/LOW",
    "reasoning": "why this button will trigger a popup form",
    "is_popup_trigger": true/false
  }
}

If no good popup trigger button is found, return:
{
  "best_button": null,
  "reasoning": "why no suitable popup trigger button was found"
}`
                        },
                        {
                            role: 'user',
                            content: `Analyze these clickable elements from a lead generation page to find the button that will trigger a POPUP email opt-in form:

${JSON.stringify(pageElements, null, 2)}

Which button is most likely to OPEN a popup/modal email opt-in form? Look for standalone CTA buttons, not buttons that are already part of visible forms.`
                        }
                    ],
                    temperature: 0.1,
                    max_tokens: 600
                })
            });

            if (!response.ok) {
                throw new Error(`DeepSeek API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            const aiResponse = data.choices[0].message.content.trim();
            
            // Parse AI response
            let cleanResponse = aiResponse.trim();
            if (cleanResponse.startsWith('```json')) {
                cleanResponse = cleanResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '');
            } else if (cleanResponse.startsWith('```')) {
                cleanResponse = cleanResponse.replace(/^```\s*/, '').replace(/\s*```$/, '');
            }
            
            const aiData = JSON.parse(cleanResponse);
            
            if (aiData.best_button) {
                console.log(chalk.green(`   ✅ AI found opt-in button: "${aiData.best_button.text}"`));
                console.log(chalk.blue(`   🎯 Confidence: ${aiData.best_button.confidence}`));
                console.log(chalk.gray(`   💭 Reasoning: ${aiData.best_button.reasoning}`));
                return aiData.best_button;
            } else {
                console.log(chalk.yellow(`   ⚠️  AI found no suitable opt-in button`));
                console.log(chalk.gray(`   💭 Reasoning: ${aiData.reasoning}`));
                return null;
            }
            
        } catch (error) {
            console.log(chalk.yellow(`   ⚠️  AI button detection failed: ${error.message}`));
            return null;
        }
    }

    async clickOptInButton(buttonInfo) {
        console.log(chalk.blue(`   🖱️  Clicking opt-in button: "${buttonInfo.text}"`));
        
        try {
            const currentUrl = this.page.url();
            
            // Resolve selector (handle IDs starting with numbers, brackets, etc.)
            const safeSelector = this.resolveSelector(buttonInfo.selector);
            console.log(chalk.gray(`   🔧 Resolved selector: ${safeSelector}`));
            
            // Listen for new pages/tabs
            let newPage = null;
            const newPagePromise = new Promise((resolve) => {
                this.page.context().once('page', async (page) => {
                    await page.waitForLoadState('domcontentloaded').catch(() => {});
                    resolve(page);
                });
                // Timeout after 3 seconds if no new page
                setTimeout(() => resolve(null), 3000);
            });
            
            // Try multiple methods to click the button
            const methods = [
                { name: 'Direct Click', fn: () => this.page.click(safeSelector, { timeout: 5000 }) },
                { name: 'Force Click', fn: () => this.page.click(safeSelector, { force: true, timeout: 5000 }) },
                { name: 'JavaScript Click', fn: () => this.page.evaluate((selector) => {
                    const button = document.querySelector(selector);
                    if (button) button.click();
                }, safeSelector)},
                { name: 'Click with Position', fn: () => this.page.click(safeSelector, { 
                    position: { x: 10, y: 10 },
                    timeout: 5000 
                })}
            ];
            
            for (let i = 0; i < methods.length; i++) {
                const method = methods[i];
                try {
                    console.log(chalk.blue(`      Method ${i + 1}: ${method.name}...`));
                    await method.fn();
                    console.log(chalk.green(`      ✅ Button clicked with ${method.name}!`));
                    
                    // Check for new tab/window
                    newPage = await newPagePromise;
                    if (newPage) {
                        console.log(chalk.blue(`   🔄 New tab opened: ${newPage.url()}`));
                        console.log(chalk.blue(`   🔀 Switching to new tab...`));
                        this.page = newPage; // Switch to new page
                        await this.page.waitForTimeout(1000);
                        return true;
                    }
                    
                    // Check if navigation happened on same page
                    await this.page.waitForTimeout(2000);
                    const newUrl = this.page.url();
                    if (newUrl !== currentUrl) {
                        console.log(chalk.blue(`   🔄 Navigation detected: ${currentUrl} → ${newUrl}`));
                        console.log(chalk.blue(`   🔍 Looking for another opt-in button on new page...`));
                        
                        // Wait for new page to load
                        await this.page.waitForLoadState('domcontentloaded').catch(() => {});
                        await this.page.waitForTimeout(2000);
                        
                        // Look for another button on the new page
                        const secondButton = await this.findOptInButtonWithAI();
                        if (secondButton) {
                            console.log(chalk.blue(`   🎯 Found second opt-in button: "${secondButton.text}"`));
                            console.log(chalk.blue(`   🖱️  Clicking second button...`));
                            
                            // Click the second button (which should open popup) - try multiple methods
                            let secondSuccess = false;
                            try {
                                await this.page.click(secondButton.selector, { timeout: 5000 });
                                console.log(chalk.green(`   ✅ Second button clicked with Direct Click!`));
                                secondSuccess = true;
                            } catch (e1) {
                                console.log(chalk.yellow(`   ⚠️  Direct click failed: ${e1.message}`));
                                try {
                                    await this.page.click(secondButton.selector, { force: true, timeout: 5000 });
                                    console.log(chalk.green(`   ✅ Second button clicked with Force Click!`));
                                    secondSuccess = true;
                                } catch (e2) {
                                    console.log(chalk.yellow(`   ⚠️  Force click failed: ${e2.message}`));
                                    try {
                                        await this.page.evaluate((sel) => {
                                            const btn = document.querySelector(sel);
                                            if (btn) btn.click();
                                        }, secondButton.selector);
                                        console.log(chalk.green(`   ✅ Second button clicked with JS Click!`));
                                        secondSuccess = true;
                                    } catch (e3) {
                                        console.log(chalk.red(`   ❌ All click methods failed for second button`));
                                    }
                                }
                            }
                            
                            if (secondSuccess) {
                                await this.page.waitForTimeout(2000);
                            }
                        }
                    }
                    
                    return true;
                } catch (error) {
                    console.log(chalk.yellow(`      ⚠️  ${method.name} failed: ${error.message}`));
                    if (i < methods.length - 1) {
                        await this.page.waitForTimeout(1000);
                    }
                }
            }
            
            return false;
            
        } catch (error) {
            console.log(chalk.yellow(`   ⚠️  Could not click button: ${error.message}`));
            return false;
        }
    }

    async waitForPopupForm() {
        console.log(chalk.blue('   ⏳ Waiting for popup form to appear...'));
        
        try {
            // Wait longer for popup to appear (up to 10 seconds)
            const popupSelectors = [
                'form',
                '[role="dialog"]',
                '.modal',
                '.popup',
                '.overlay',
                '.form-container',
                '.opt-in-form',
                '.email-form',
                '.subscription-form',
                '.popup-form',
                '.modal-form',
                '.lead-form',
                '.signup-form',
                '.newsletter-form',
                '[class*="popup"]',
                '[class*="modal"]',
                '[class*="form"]'
            ];
            
            // Try each selector with shorter timeout
            for (const selector of popupSelectors) {
                try {
                    console.log(chalk.gray(`      Checking for: ${selector}`));
                    await this.page.waitForSelector(selector, { timeout: 1000 });
                    
                    // Verify the element is actually visible and contains form elements
                    const isVisible = await this.page.evaluate((sel) => {
                        const element = document.querySelector(sel);
                        if (!element) return false;
                        
                        // Check if it's visible
                        const style = window.getComputedStyle(element);
                        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
                            return false;
                        }
                        
                        // Check if it contains form elements
                        const hasFormElements = element.querySelector('input, form, button[type="submit"]');
                        return hasFormElements !== null;
                    }, selector);
                    
                    if (isVisible) {
                        console.log(chalk.green(`   ✅ Popup form appeared: ${selector}`));
                        return true;
                    }
                } catch (error) {
                    // Continue to next selector
                }
            }
            
            // If no popup detected, check if any new forms appeared on the page
            console.log(chalk.blue('   🔍 Checking for any new forms that appeared...'));
            const newForms = await this.page.evaluate(() => {
                const forms = document.querySelectorAll('form');
                const visibleForms = Array.from(forms).filter(form => {
                    const style = window.getComputedStyle(form);
                    return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
                });
                return visibleForms.length;
            });
            
            if (newForms > 0) {
                console.log(chalk.green(`   ✅ Found ${newForms} visible form(s) on page`));
                return true;
            }
            
            // Check for any visible input fields that appeared
            console.log(chalk.blue('   🔍 Checking for visible input fields...'));
            const visibleInputs = await this.page.evaluate(() => {
                const inputs = document.querySelectorAll('input[type="email"], input[type="text"], input[type="tel"]');
                const visibleInputs = Array.from(inputs).filter(input => {
                    const style = window.getComputedStyle(input);
                    return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && input.offsetParent !== null;
                });
                return visibleInputs.length;
            });
            
            if (visibleInputs > 0) {
                console.log(chalk.green(`   ✅ Found ${visibleInputs} visible input field(s) on page`));
                return true;
            }
            
            // Check for any elements with popup-related classes or IDs
            console.log(chalk.blue('   🔍 Checking for popup-related elements...'));
            const popupElements = await this.page.evaluate(() => {
                const elements = document.querySelectorAll('*');
                let popupCount = 0;
                elements.forEach(el => {
                    const className = el.className?.toLowerCase() || '';
                    const id = el.id?.toLowerCase() || '';
                    if (className.includes('popup') || className.includes('modal') || 
                        id.includes('popup') || id.includes('modal') ||
                        className.includes('overlay') || className.includes('dialog')) {
                        popupCount++;
                    }
                });
                return popupCount;
            });
            
            if (popupElements > 0) {
                console.log(chalk.green(`   ✅ Found ${popupElements} popup-related element(s)!`));
                return true;
            }
            
            console.log(chalk.yellow('   ⚠️  No popup form detected after clicking button'));
            return false;
            
        } catch (error) {
            console.log(chalk.yellow(`   ⚠️  Error waiting for popup: ${error.message}`));
            return false;
        }
    }

    async closePopups() {
        console.log(chalk.blue('   Closing popups...'));
        
        try {
            // Method 1: Try Escape key multiple times
            for (let i = 0; i < 3; i++) {
                await this.page.keyboard.press('Escape');
                await this.page.waitForTimeout(500);
            }
            
            // Method 2: Look for specific popup containers and close them
            const popupSelectors = [
                '.yui-popup-container-node',
                '.popup-container',
                '.modal-container',
                '.overlay',
                '.scrim',
                '[class*="popup"]',
                '[class*="modal"]'
            ];
            
            for (const selector of popupSelectors) {
                try {
                    const popup = await this.page.$(selector);
                    if (popup) {
                        const isVisible = await popup.isVisible();
                        if (isVisible) {
                            console.log(chalk.blue(`   Found popup: ${selector}`));
                            
                            // Try to find close button within this popup
                            const closeButton = await popup.$('.close, .close-button, .popup-close, .modal-close, [class*="close"], [aria-label*="close"], [aria-label*="Close"], button');
                            if (closeButton) {
                                await closeButton.click();
                                console.log(chalk.green(`   ✅ Closed popup using button in ${selector}`));
                                await this.page.waitForTimeout(1000);
                            } else {
                                // If no close button, try to hide the popup directly
                                await this.page.evaluate((sel) => {
                                    const element = document.querySelector(sel);
                                    if (element) {
                                        element.style.display = 'none';
                                        element.remove();
                                    }
                                }, selector);
                                console.log(chalk.green(`   ✅ Hidden popup: ${selector}`));
                                await this.page.waitForTimeout(1000);
                            }
                        }
                    }
                } catch (error) {
                    // Continue to next selector
                }
            }
            
            // Method 3: Click outside popup area multiple times
            for (let i = 0; i < 3; i++) {
                await this.page.click('body', { position: { x: 10, y: 10 } });
                await this.page.waitForTimeout(300);
            }
            
            // Method 4: Try to remove any remaining popup overlays
            await this.page.evaluate(() => {
                const popups = document.querySelectorAll('.yui-popup-container-node, .popup-container, .modal-container, .overlay, .scrim');
                popups.forEach(popup => {
                    if (popup.offsetParent !== null) {
                        popup.style.display = 'none';
                        popup.remove();
                    }
                });
            });
            
            await this.page.waitForTimeout(1000);
            
        } catch (error) {
            console.log(chalk.yellow(`   ⚠️  Popup closing failed: ${error.message}`));
        }
    }

    async submitFormWithFallbacks(submitButton) {
        console.log(chalk.blue(`   Submitting form: ${submitButton.text || submitButton.selector}`));
        
        const methods = [
            { name: 'Direct Click', fn: () => this.page.click(submitButton.selector, { timeout: 5000 }) },
            { name: 'Force Click', fn: () => this.page.click(submitButton.selector, { force: true, timeout: 5000 }) },
            { name: 'Enter Key', fn: async () => {
                await this.page.focus(submitButton.selector);
                await this.page.keyboard.press('Enter');
            }},
            { name: 'JavaScript Click', fn: () => this.page.evaluate((selector) => {
                const button = document.querySelector(selector);
                if (button) button.click();
            }, submitButton.selector)},
            { name: 'Click with Position', fn: () => this.page.click(submitButton.selector, { 
                position: { x: 10, y: 10 },
                timeout: 5000 
            })}
        ];
        
        for (let i = 0; i < methods.length; i++) {
            const method = methods[i];
            try {
                console.log(chalk.blue(`      Method ${i + 1}: ${method.name}...`));
                await method.fn();
                console.log(chalk.green(`      ✅ Form submitted with ${method.name}!`));
                return true;
            } catch (error) {
                console.log(chalk.yellow(`      ⚠️  ${method.name} failed: ${error.message}`));
                if (i < methods.length - 1) {
                    await this.page.waitForTimeout(1000);
                }
            }
        }
        
        return false;
    }

    async captureFormState() {
        console.log(chalk.blue('   📸 Capturing form state...'));
        
        const formState = await this.page.evaluate(() => {
            const forms = Array.from(document.querySelectorAll('form'));
            const formStates = [];
            
            // Process actual forms
            forms.forEach((form, index) => {
                const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"], input[placeholder*="email"]');
                const textInputs = form.querySelectorAll('input[type="text"]');
                const submitButtons = form.querySelectorAll('button, input[type="submit"], input[type="button"]');
                
                // Check if form is visible
                const isFormVisible = form.offsetParent !== null;
                
                // Check if inputs are visible
                const emailInputsVisible = Array.from(emailInputs).map(input => ({
                    selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                    visible: input.offsetParent !== null,
                    value: input.value,
                    placeholder: input.placeholder
                }));
                
                const textInputsVisible = Array.from(textInputs).map(input => ({
                    selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                    visible: input.offsetParent !== null,
                    value: input.value,
                    placeholder: input.placeholder
                }));
                
                const submitButtonsVisible = Array.from(submitButtons).map(button => ({
                    selector: button.id ? `#${button.id}` : button.tagName.toLowerCase(),
                    visible: button.offsetParent !== null,
                    text: button.textContent?.trim()
                }));
                
                // Get form content
                const formText = form.textContent.trim();
                const formHTML = form.outerHTML.substring(0, 2000);
                
                // Check for success indicators in form area
                const successIndicators = ['thank you', 'thanks', 'success', 'subscribed', 'welcome', 'confirmed'];
                const foundSuccess = successIndicators.filter(indicator => 
                    formText.toLowerCase().includes(indicator)
                );
                
                formStates.push({
                    index,
                    isFormVisible,
                    emailInputs: emailInputsVisible,
                    textInputs: textInputsVisible,
                    submitButtons: submitButtonsVisible,
                    formText: formText.substring(0, 500),
                    formHTML: formHTML,
                    successIndicators: foundSuccess,
                    timestamp: new Date().toISOString()
                });
            });
            
            // Also check for standalone input fields (not in forms)
            const standaloneInputs = document.querySelectorAll('input[type="email"], input[type="text"], input[type="tel"], input[name*="email"], input[placeholder*="email"]');
            const standaloneInputsArray = Array.from(standaloneInputs).filter(input => !input.closest('form'));
            
            if (standaloneInputsArray.length > 0) {
                // Create a virtual form from standalone inputs
                const emailInputs = standaloneInputsArray.filter(input => 
                    input.type === 'email' || 
                    input.name?.toLowerCase().includes('email') || 
                    input.placeholder?.toLowerCase().includes('email')
                );
                
                const textInputs = standaloneInputsArray.filter(input => 
                    input.type === 'text' && 
                    !input.name?.toLowerCase().includes('email') &&
                    !input.placeholder?.toLowerCase().includes('email')
                );
                
                const phoneInputs = standaloneInputsArray.filter(input => 
                    input.type === 'tel' || 
                    input.name?.toLowerCase().includes('phone') || 
                    input.placeholder?.toLowerCase().includes('phone')
                );
                
                // Look for submit buttons near these inputs
                const submitButtons = document.querySelectorAll('button, input[type="submit"], input[type="button"]');
                const nearbyButtons = Array.from(submitButtons).filter(button => {
                    const rect = button.getBoundingClientRect();
                    return standaloneInputsArray.some(input => {
                        const inputRect = input.getBoundingClientRect();
                        const distance = Math.sqrt(
                            Math.pow(rect.left - inputRect.left, 2) + 
                            Math.pow(rect.top - inputRect.top, 2)
                        );
                        return distance < 500; // Within 500px
                    });
                });
                
                if (emailInputs.length > 0 || textInputs.length > 0 || phoneInputs.length > 0) {
                    const emailInputsVisible = emailInputs.map(input => ({
                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                        visible: input.offsetParent !== null,
                        value: input.value,
                        placeholder: input.placeholder
                    }));
                    
                    const textInputsVisible = textInputs.map(input => ({
                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                        visible: input.offsetParent !== null,
                        value: input.value,
                        placeholder: input.placeholder
                    }));
                    
                    const phoneInputsVisible = phoneInputs.map(input => ({
                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                        visible: input.offsetParent !== null,
                        value: input.value,
                        placeholder: input.placeholder
                    }));
                    
                    const submitButtonsVisible = nearbyButtons.map(button => ({
                        selector: button.id ? `#${button.id}` : button.tagName.toLowerCase(),
                        visible: button.offsetParent !== null,
                        text: button.textContent?.trim()
                    }));
                    
                    // Get content from the area around these inputs
                    const container = standaloneInputsArray[0].closest('div, section, article, main') || document.body;
                    const formText = container.textContent.trim();
                    const formHTML = container.outerHTML.substring(0, 2000);
                    
                    // Check for success indicators
                    const successIndicators = ['thank you', 'thanks', 'success', 'subscribed', 'welcome', 'confirmed'];
                    const foundSuccess = successIndicators.filter(indicator => 
                        formText.toLowerCase().includes(indicator)
                    );
                    
                    formStates.push({
                        index: forms.length, // Continue numbering from forms
                        isFormVisible: true,
                        emailInputs: emailInputsVisible,
                        textInputs: textInputsVisible,
                        phoneInputs: phoneInputsVisible,
                        submitButtons: submitButtonsVisible,
                        formText: formText.substring(0, 500),
                        formHTML: formHTML,
                        successIndicators: foundSuccess,
                        timestamp: new Date().toISOString(),
                        isStandalone: true
                    });
                }
            }
            
            return {
                totalForms: forms.length + (standaloneInputsArray.length > 0 ? 1 : 0),
                formStates,
                timestamp: new Date().toISOString()
            };
        });
        
        console.log(chalk.gray(`      Found ${formState.totalForms} forms`));
        formState.formStates.forEach((form, index) => {
            const type = form.isStandalone ? 'standalone' : 'form';
            console.log(chalk.gray(`      ${type} ${index + 1}: ${form.isFormVisible ? 'visible' : 'hidden'}, ${form.emailInputs.length} email inputs, ${form.successIndicators.length} success indicators`));
        });
        
        return formState;
    }

    async analyzePopupWithAI(popupContent) {
        console.log(chalk.blue('   🤖 Analyzing popup content with DeepSeek AI...'));
        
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
                            content: `You are an expert at analyzing popup forms and identifying all form fields and submit buttons.

Your task is to analyze the popup content and identify:
1. Email input fields
2. Name input fields (first name, last name, full name)
3. Phone input fields
4. Submit buttons

Return ONLY a JSON object with this structure:
{
  "formFields": {
    "emailInputs": [
      {
        "selector": "exact CSS selector",
        "placeholder": "placeholder text",
        "name": "name attribute",
        "id": "id attribute",
        "type": "input type"
      }
    ],
    "textInputs": [
      {
        "selector": "exact CSS selector", 
        "placeholder": "placeholder text",
        "name": "name attribute",
        "id": "id attribute",
        "type": "input type",
        "fieldType": "first_name|last_name|full_name|other"
      }
    ],
    "phoneInputs": [
      {
        "selector": "exact CSS selector",
        "placeholder": "placeholder text", 
        "name": "name attribute",
        "id": "id attribute",
        "type": "input type"
      }
    ],
    "submitButtons": [
      {
        "selector": "exact CSS selector",
        "text": "button text",
        "type": "button type",
        "id": "id attribute"
      }
    ]
  }
}

IMPORTANT: 
- Look for ALL input fields, not just email ones
- Include name fields (first name, last name, full name)
- Include phone fields
- Include ALL submit buttons (button, input[type="submit"], etc.)
- Use exact CSS selectors that will work with Playwright
- If no fields found, return empty arrays`
                        },
                        {
                            role: 'user',
                            content: `Analyze this popup content and find all form fields and submit buttons:

${JSON.stringify(popupContent, null, 2)}

Find ALL input fields and submit buttons in this popup.`
                        }
                    ],
                    temperature: 0.1,
                    max_tokens: 1000
                })
            });

            if (!response.ok) {
                throw new Error(`DeepSeek API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            const aiResponse = data.choices[0].message.content.trim();
            
            // Parse AI response
            let cleanResponse = aiResponse.trim();
            if (cleanResponse.startsWith('```json')) {
                cleanResponse = cleanResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '');
            } else if (cleanResponse.startsWith('```')) {
                cleanResponse = cleanResponse.replace(/^```\s*/, '').replace(/\s*```$/, '');
            }
            
            const aiData = JSON.parse(cleanResponse);
            console.log(chalk.green(`   ✅ AI analysis successful!`));
            return aiData;
            
        } catch (error) {
            console.log(chalk.yellow(`   ⚠️  AI analysis failed: ${error.message}`));
            return null;
        }
    }

    async analyzeFormChangesWithAI(beforeState, afterState, url) {
        console.log(chalk.blue('   🤖 Analyzing form changes with DeepSeek AI...'));
        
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
                            content: `You are an expert at analyzing form submission success by comparing form states before and after submission.

CRITICAL SUCCESS INDICATORS:
1. **Form fields disappear** - Email inputs, text inputs, or submit buttons that were visible before are now hidden/removed
2. **Form content changes** - The form text content changes to show success messages like "thank you", "success", "subscribed", etc.
3. **Form becomes hidden** - The entire form becomes invisible after submission
4. **New success content appears** - New positive messages appear in the form area that weren't there before

FAILURE INDICATORS:
1. **Form remains unchanged** - All fields still visible and filled
2. **Error messages appear** - New error text in form area
3. **Form still functional** - Submit button still clickable and form still active

ANALYSIS RULES:
- Compare the BEFORE and AFTER form states carefully
- Focus on form field visibility changes (disappearing fields = success)
- Look for new success messages in form content
- Check if the form becomes non-functional after submission
- Be very precise about what changed vs. what stayed the same

RESPONSE FORMAT:
Respond with ONLY a valid JSON object (no markdown, no code blocks, no extra text):
{
  "result": "SUCCESS" | "FAILED" | "UNCLEAR",
  "reasoning": "Detailed explanation of what you found",
  "changes_detected": {
    "form_visibility_changed": true/false,
    "email_inputs_changed": true/false,
    "text_inputs_changed": true/false,
    "submit_buttons_changed": true/false,
    "form_text_changed": true/false,
    "success_indicators_changed": true/false
  },
  "specific_changes": "List specific changes you found",
  "before_state_summary": "Brief summary of before state",
  "after_state_summary": "Brief summary of after state"
}

IMPORTANT: Return ONLY the JSON object, no markdown formatting, no code blocks, no explanations outside the JSON.`
                        },
                        {
                            role: 'user',
                            content: `Analyze these form state changes from ${url} after email subscription form submission:

BEFORE SUBMISSION (${beforeState.timestamp}):
Total Forms: ${beforeState.totalForms}
Form States: ${JSON.stringify(beforeState.formStates, null, 2)}

AFTER SUBMISSION (${afterState.timestamp}):
Total Forms: ${afterState.totalForms}
Form States: ${JSON.stringify(afterState.formStates, null, 2)}

Was the email opt-in successful based on form field disappearance or success message appearance?`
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
            const aiResponse = data.choices[0].message.content.trim();
            
            try {
                // Clean up the response to remove markdown formatting
                let cleanResponse = aiResponse.trim();
                if (cleanResponse.startsWith('```json')) {
                    cleanResponse = cleanResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '');
                } else if (cleanResponse.startsWith('```')) {
                    cleanResponse = cleanResponse.replace(/^```\s*/, '').replace(/\s*```$/, '');
                }
                
                // Fix common JSON issues
                cleanResponse = cleanResponse
                    .replace(/"RESULT":/g, '"result":')
                    .replace(/"REASONING":/g, '"reasoning":')
                    .replace(/"CHANGES_DETECTED":/g, '"changes_detected":')
                    .replace(/"SPECIFIC_CHANGES":/g, '"specific_changes":')
                    .replace(/"BEFORE_STATE_SUMMARY":/g, '"before_state_summary":')
                    .replace(/"AFTER_STATE_SUMMARY":/g, '"after_state_summary":');
                
                // Try to parse as JSON
                const aiData = JSON.parse(cleanResponse);
                
                console.log(chalk.cyan(`   🤖 AI Analysis Result: ${aiData.result}`));
                console.log(chalk.blue(`   📝 AI Reasoning: ${aiData.reasoning}`));
                console.log(chalk.gray(`   🔍 Changes Detected:`));
                console.log(chalk.gray(`      Form visibility changed: ${aiData.changes_detected?.form_visibility_changed || 'N/A'}`));
                console.log(chalk.gray(`      Email inputs changed: ${aiData.changes_detected?.email_inputs_changed || 'N/A'}`));
                console.log(chalk.gray(`      Text inputs changed: ${aiData.changes_detected?.text_inputs_changed || 'N/A'}`));
                console.log(chalk.gray(`      Submit buttons changed: ${aiData.changes_detected?.submit_buttons_changed || 'N/A'}`));
                console.log(chalk.gray(`      Form text changed: ${aiData.changes_detected?.form_text_changed || 'N/A'}`));
                console.log(chalk.gray(`      Success indicators changed: ${aiData.changes_detected?.success_indicators_changed || 'N/A'}`));
                console.log(chalk.gray(`   📋 Specific Changes: ${aiData.specific_changes || 'N/A'}`));
                console.log(chalk.gray(`   📊 Before State: ${aiData.before_state_summary || 'N/A'}`));
                console.log(chalk.gray(`   📊 After State: ${aiData.after_state_summary || 'N/A'}`));
                
                return aiData.result;
                
            } catch (parseError) {
                // Fallback to simple text parsing if JSON parsing fails
                console.log(chalk.yellow(`   ⚠️  Could not parse detailed reasoning: ${parseError.message}`));
                console.log(chalk.gray(`   📝 Raw Response: ${aiResponse}`));
                
                // Try to extract just the result from the response
                let aiResult = 'UNCLEAR';
                if (aiResponse.includes('"result": "SUCCESS"') || aiResponse.includes('"RESULT": "SUCCESS"')) {
                    aiResult = 'SUCCESS';
                } else if (aiResponse.includes('"result": "FAILED"') || aiResponse.includes('"RESULT": "FAILED"')) {
                    aiResult = 'FAILED';
                } else if (aiResponse.includes('SUCCESS')) {
                    aiResult = 'SUCCESS';
                } else if (aiResponse.includes('FAILED')) {
                    aiResult = 'FAILED';
                }
                
                console.log(chalk.cyan(`   🤖 AI Analysis Result: ${aiResult} (extracted from response)`));
                
                return aiResult;
            }
            
        } catch (error) {
            console.log(chalk.yellow(`   ⚠️  AI analysis failed: ${error.message}`));
            return 'UNCLEAR';
        }
    }

    generateRandomPhoneNumber() {
        // Generate both US and UK phone numbers
        const usAreaCode = Math.floor(Math.random() * 900) + 100; // 100-999
        const usExchange = Math.floor(Math.random() * 900) + 100; // 100-999
        const usNumber = Math.floor(Math.random() * 9000) + 1000; // 1000-9999
        const usPhone = `${usAreaCode}-${usExchange}-${usNumber}`;
        
        // Use the specific UK phone number provided
        const ukPhone = '+447410221100';
        
        // Return both formats
        return {
            us: usPhone,
            uk: ukPhone,
            primary: usPhone // Default to US format
        };
    }

    async processSite(url, email = 'bill.oscar@gmail.com', firstName = 'Bill', lastName = 'Oscar') {
        const phoneNumber = this.generateRandomPhoneNumber();
        let currentFrame = this.page; // Track current frame context
        
        console.log(chalk.cyan(`\n🎯 Processing: ${url}`));
        console.log(chalk.blue(`📧 Using email: ${email}`));
        console.log(chalk.blue(`👤 Using name: ${firstName} ${lastName}`));
        console.log(chalk.blue(`📱 Using phone: ${phoneNumber.primary} (US) / ${phoneNumber.uk} (UK)`));
        
        // Check pattern library for known patterns
        const matchedPatterns = matchPatterns(url, '');
        if (matchedPatterns.length > 0) {
            console.log(chalk.magenta(`\n📚 Pattern Library Match Found!`));
            const topMatch = matchedPatterns[0];
            console.log(chalk.magenta(`   Pattern: ${topMatch.pattern.name}`));
            console.log(chalk.magenta(`   Reason: ${topMatch.reason}`));
            console.log(chalk.magenta(`   Success Rate: ${topMatch.pattern.stats.successRate}% (${topMatch.pattern.stats.successfulAttempts}/${topMatch.pattern.stats.totalAttempts})`));
            console.log(chalk.gray(`   Description: ${topMatch.pattern.description}`));
        }
        
        const siteResult = {
            url,
            email,
            firstName,
            lastName,
            phoneNumber,
            success: false,
            status: 'unknown',
            message: '',
            timestamp: new Date().toISOString(),
            patternUsed: matchedPatterns.length > 0 ? matchedPatterns[0].pattern.id : 'generic'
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
            
            // Close popups
            await this.closePopups();
            
            // First, check if there are any existing forms on the page
            console.log(chalk.blue('   🔍 Scanning for existing email forms...'));
            
            // Debug: Check total forms on page
            const totalForms = await this.page.evaluate(() => document.querySelectorAll('form').length);
            console.log(chalk.gray(`   📊 Total forms on page: ${totalForms}`));
            
            let forms = await this.page.evaluate(() => {
                const foundForms = [];
                
                document.querySelectorAll('form').forEach((form, index) => {
                    const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"], input[placeholder*="email"]');
                    const textInputs = form.querySelectorAll('input[type="text"]');
                    const phoneInputs = form.querySelectorAll('input[type="tel"], input[name*="phone"], input[id*="phone"], input[placeholder*="phone"]');
                    const submitButtons = form.querySelectorAll('button, input[type="submit"], input[type="button"]');
                    
                    const formText = form.textContent.toLowerCase();
                    const isSubscriptionForm = formText.includes('subscribe') || 
                                            formText.includes('sign up') || 
                                            formText.includes('join') || 
                                            formText.includes('newsletter') ||
                                            formText.includes('email list');
                    
                    // Accept any form with email inputs, or text inputs, or phone inputs, as long as it has submit buttons
                    if ((emailInputs.length > 0 || textInputs.length > 0 || phoneInputs.length > 0) && submitButtons.length > 0) {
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
                            phoneInputs: Array.from(phoneInputs).map(input => ({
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
            
            // If NO forms exist OR all forms are hidden, look for popup trigger buttons
            const hasVisibleForms = forms.some(form => 
                form.emailInputs.some(input => input.visible) || 
                form.textInputs.some(input => input.visible) ||
                form.phoneInputs.some(input => input.visible)
            );
            
            if (forms.length === 0 || !hasVisibleForms) {
                console.log(chalk.blue('   ℹ️  No visible forms found, looking for popup trigger buttons...'));
                
                const optInButton = await this.findOptInButtonWithAI();
                
                if (optInButton) {
                    console.log(chalk.blue('   🎯 Found opt-in trigger button, clicking it...'));
                    const buttonClicked = await this.clickOptInButton(optInButton);
                    
                    if (buttonClicked) {
                        await this.closeCookieBanners();
                        // Wait for popup form to appear
                        const popupAppeared = await this.waitForPopupForm();
                        if (popupAppeared) {
                            console.log(chalk.green('   ✅ Popup form appeared after clicking button!'));
                            await this.page.waitForTimeout(1000); // Reduced wait time
                            
                            // Re-scan for forms after popup appeared
                            console.log(chalk.blue('   🔍 Re-scanning for forms after popup...'));
                            
                            // Debug: Check total forms after popup
                            const totalFormsAfter = await this.page.evaluate(() => document.querySelectorAll('form').length);
                            console.log(chalk.gray(`   📊 Total forms after popup: ${totalFormsAfter}`));
                            
                            // Also check for any visible input fields
                            const visibleInputs = await this.page.evaluate(() => {
                                const inputs = document.querySelectorAll('input[type="email"], input[type="text"], input[type="tel"]');
                                return Array.from(inputs).filter(input => input.offsetParent !== null).length;
                            });
                            console.log(chalk.gray(`   📊 Visible inputs after popup: ${visibleInputs}`));
                            
                            // Check for iframes that might contain the popup
                            const iframes = await this.page.evaluate(() => {
                                const iframes = document.querySelectorAll('iframe');
                                return iframes.length;
                            });
                            console.log(chalk.gray(`   📊 Iframes found: ${iframes}`));
                            
                            // If there are iframes, try to access the popup form inside them
                            if (iframes > 0) {
                                console.log(chalk.blue('   🔍 Checking iframes for popup forms...'));
                                
                                try {
                                    // Get all iframe elements
                                    const iframeElements = await this.page.$$('iframe');
                                    
                                    for (let i = 0; i < iframeElements.length; i++) {
                                        try {
                                            console.log(chalk.gray(`      Checking iframe ${i + 1}...`));
                                            
                                            // Get the iframe's content
                                            const iframeContent = await iframeElements[i].contentFrame();
                                            
                                            if (iframeContent) {
                                                // Check for forms in the iframe
                                                const iframeForms = await iframeContent.evaluate(() => {
                                                    const forms = document.querySelectorAll('form');
                                                    const visibleForms = Array.from(forms).filter(form => {
                                                        const style = window.getComputedStyle(form);
                                                        return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
                                                    });
                                                    return visibleForms.length;
                                                });
                                                
                                                console.log(chalk.gray(`         Forms in iframe ${i + 1}: ${iframeForms}`));
                                                
                                                if (iframeForms > 0) {
                                                    console.log(chalk.green(`   ✅ Found ${iframeForms} form(s) in iframe ${i + 1}!`));
                                                    
                                                    // Switch to iframe context for form processing
                                                    const iframeFormDetails = await iframeContent.evaluate(() => {
                                                        const foundForms = [];
                                                        
                                                        document.querySelectorAll('form').forEach((form, index) => {
                                                            const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"], input[placeholder*="email"]');
                                                            const textInputs = form.querySelectorAll('input[type="text"]');
                                                            const phoneInputs = form.querySelectorAll('input[type="tel"], input[name*="phone"], input[id*="phone"], input[placeholder*="phone"]');
                                                            const submitButtons = form.querySelectorAll('button, input[type="submit"], input[type="button"]');
                                                            
                                                            if (emailInputs.length > 0 || textInputs.length > 0 || phoneInputs.length > 0) {
                                                                foundForms.push({
                                                                    index,
                                                                    emailInputs: Array.from(emailInputs).map(input => ({
                                                                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                                        placeholder: input.placeholder,
                                                                        name: input.name,
                                                                        id: input.id,
                                                                        type: input.type,
                                                                        value: input.value,
                                                                        visible: input.offsetParent !== null
                                                                    })),
                                                                    textInputs: Array.from(textInputs).map(input => ({
                                                                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                                        placeholder: input.placeholder,
                                                                        name: input.name,
                                                                        id: input.id,
                                                                        type: input.type,
                                                                        value: input.value,
                                                                        visible: input.offsetParent !== null
                                                                    })),
                                                                    phoneInputs: Array.from(phoneInputs).map(input => ({
                                                                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                                        placeholder: input.placeholder,
                                                                        name: input.name,
                                                                        id: input.id,
                                                                        type: input.type,
                                                                        value: input.value,
                                                                        visible: input.offsetParent !== null
                                                                    })),
                                                                    submitButtons: Array.from(submitButtons).map(button => ({
                                                                        selector: button.id ? `#${button.id}` : button.tagName.toLowerCase(),
                                                                        text: button.textContent?.trim(),
                                                                        type: button.type,
                                                                        value: button.value,
                                                                        className: button.className,
                                                                        visible: button.offsetParent !== null
                                                                    })),
                                                                    isSubscriptionForm: true
                                                                });
                                                            }
                                                        });
                                                        
                                                        return foundForms;
                                                    });
                                                    
                                                    if (iframeFormDetails.length > 0) {
                                                        forms = iframeFormDetails;
                                                        currentFrame = iframeContent; // Switch to iframe context
                                                        console.log(chalk.green(`   ✅ Found ${iframeFormDetails.length} form(s) in iframe!`));
                                                        break; // Found forms in this iframe, stop checking others
                                                    }
                                                }
                                            }
                                        } catch (iframeError) {
                                            console.log(chalk.yellow(`      ⚠️  Could not access iframe ${i + 1}: ${iframeError.message}`));
                                        }
                                    }
                                } catch (error) {
                                    console.log(chalk.yellow(`   ⚠️  Error checking iframes: ${error.message}`));
                                }
                            }
                            
                            const newForms = await this.page.evaluate(() => {
                                const foundForms = [];
                                
                                document.querySelectorAll('form').forEach((form, index) => {
                                    const emailInputs = form.querySelectorAll('input[type="email"], input[name*="email"], input[id*="email"], input[placeholder*="email"]');
                                    const textInputs = form.querySelectorAll('input[type="text"]');
                                    const phoneInputs = form.querySelectorAll('input[type="tel"], input[name*="phone"], input[id*="phone"], input[placeholder*="phone"]');
                                    const submitButtons = form.querySelectorAll('button, input[type="submit"], input[type="button"]');
                                    
                                    console.log('Popup Form', index, ':', {
                                        emailInputs: emailInputs.length,
                                        textInputs: textInputs.length,
                                        phoneInputs: phoneInputs.length,
                                        submitButtons: submitButtons.length,
                                        visible: form.offsetParent !== null,
                                        text: form.textContent.substring(0, 100)
                                    });
                                    
                                    const formText = form.textContent.toLowerCase();
                                    const isSubscriptionForm = formText.includes('subscribe') || 
                                                            formText.includes('sign up') || 
                                                            formText.includes('join') || 
                                                            formText.includes('newsletter') ||
                                                            formText.includes('email list');
                                    
                                    // Accept any form with email inputs, or text inputs, or phone inputs, as long as it has submit buttons
                                    if ((emailInputs.length > 0 || textInputs.length > 0 || phoneInputs.length > 0) && submitButtons.length > 0) {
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
                                            phoneInputs: Array.from(phoneInputs).map(input => ({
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
                            
                            if (newForms.length > 0) {
                                // Filter to only visible forms in the popup
                                const visibleForms = newForms.filter(form => 
                                    form.emailInputs.some(input => input.visible) || 
                                    form.textInputs.some(input => input.visible) ||
                                    form.phoneInputs.some(input => input.visible)
                                );
                                
                                if (visibleForms.length > 0) {
                                    forms = visibleForms; // Replace with only visible forms
                                    console.log(chalk.green(`   ✅ Found ${visibleForms.length} visible form(s) in popup!`));
                                } else {
                                    console.log(chalk.yellow('   ⚠️  No visible forms in popup, using AI to analyze popup content...'));
                                    
                                    // Use AI to analyze the popup content and find all form fields
                                    const popupContent = await this.page.evaluate(() => {
                                        // Get all visible elements in the popup area
                                        const allElements = document.querySelectorAll('*');
                                        const visibleElements = Array.from(allElements).filter(el => {
                                            const rect = el.getBoundingClientRect();
                                            const isVisible = el.offsetParent !== null;
                                            const isInViewport = rect.top >= 0 && rect.left >= 0 && rect.bottom <= window.innerHeight && rect.right <= window.innerWidth;
                                            return isVisible && isInViewport;
                                        });
                                        
                                        return visibleElements.map(el => ({
                                            tag: el.tagName.toLowerCase(),
                                            text: el.textContent?.trim().substring(0, 100),
                                            className: el.className,
                                            id: el.id,
                                            type: el.type,
                                            name: el.name,
                                            placeholder: el.placeholder,
                                            value: el.value,
                                            href: el.href
                                        })).filter(el => 
                                            el.tag === 'input' || 
                                            el.tag === 'button' || 
                                            el.tag === 'form' ||
                                            (el.text && el.text.length > 0 && el.text.length < 50)
                                        );
                                    });
                                    
                                    console.log(chalk.gray(`   📊 Found ${popupContent.length} elements in popup`));
                                    
                                    // Use DeepSeek to analyze the popup content
                                    const aiAnalysis = await this.analyzePopupWithAI(popupContent);
                                    
                                    if (aiAnalysis && aiAnalysis.formFields) {
                                        console.log(chalk.green(`   ✅ AI found form fields:`, JSON.stringify(aiAnalysis.formFields, null, 2)));
                                        
                                        // Create a virtual form from AI analysis
                                        const virtualForm = {
                                            index: 0,
                                            emailInputs: aiAnalysis.formFields.emailInputs || [],
                                            textInputs: aiAnalysis.formFields.textInputs || [],
                                            phoneInputs: aiAnalysis.formFields.phoneInputs || [],
                                            submitButtons: aiAnalysis.formFields.submitButtons || [],
                                            isSubscriptionForm: true
                                        };
                                        
                                        forms = [virtualForm];
                                        console.log(chalk.green(`   ✅ Created virtual form from AI analysis!`));
                                    } else {
                                        console.log(chalk.yellow('   ⚠️  AI analysis failed, falling back to standalone input detection...'));
                                        
                                        // Look for standalone input fields (not in forms)
                                        console.log(chalk.blue('   🔍 Looking for standalone input fields...'));
                                        
                                        const standaloneInputs = await this.page.evaluate(() => {
                                        const inputs = document.querySelectorAll('input[type="email"], input[type="text"], input[type="tel"], input[name*="email"], input[placeholder*="email"]');
                                        const standaloneInputs = Array.from(inputs).filter(input => !input.closest('form'));
                                        
                                        console.log('Standalone inputs found:', standaloneInputs.length);
                                        
                                        if (standaloneInputs.length > 0) {
                                            // Create a virtual form from standalone inputs
                                            const emailInputs = standaloneInputs.filter(input => 
                                                input.type === 'email' || 
                                                input.name?.toLowerCase().includes('email') || 
                                                input.placeholder?.toLowerCase().includes('email')
                                            );
                                            
                                            const textInputs = standaloneInputs.filter(input => 
                                                input.type === 'text' && 
                                                !input.name?.toLowerCase().includes('email') &&
                                                !input.placeholder?.toLowerCase().includes('email')
                                            );
                                            
                                            const phoneInputs = standaloneInputs.filter(input => 
                                                input.type === 'tel' || 
                                                input.name?.toLowerCase().includes('phone') || 
                                                input.placeholder?.toLowerCase().includes('phone')
                                            );
                                            
                                            // Look for submit buttons near these inputs
                                            const submitButtons = document.querySelectorAll('button, input[type="submit"], input[type="button"]');
                                            const nearbyButtons = Array.from(submitButtons).filter(button => {
                                                const rect = button.getBoundingClientRect();
                                                return Array.from(standaloneInputs).some(input => {
                                                    const inputRect = input.getBoundingClientRect();
                                                    const distance = Math.sqrt(
                                                        Math.pow(rect.left - inputRect.left, 2) + 
                                                        Math.pow(rect.top - inputRect.top, 2)
                                                    );
                                                    return distance < 500; // Within 500px
                                                });
                                            });
                                            
                                            if (emailInputs.length > 0 || textInputs.length > 0 || phoneInputs.length > 0) {
                                                return [{
                                                    index: 0,
                                                    emailInputs: emailInputs.map(input => ({
                                                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                        placeholder: input.placeholder,
                                                        name: input.name,
                                                        id: input.id,
                                                        type: input.type,
                                                        value: input.value
                                                    })),
                                                    textInputs: textInputs.map(input => ({
                                                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                        placeholder: input.placeholder,
                                                        name: input.name,
                                                        id: input.id,
                                                        type: input.type,
                                                        value: input.value
                                                    })),
                                                    phoneInputs: phoneInputs.map(input => ({
                                                        selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                        placeholder: input.placeholder,
                                                        name: input.name,
                                                        id: input.id,
                                                        type: input.type,
                                                        value: input.value
                                                    })),
                                                    submitButtons: nearbyButtons.map(button => ({
                                                        selector: button.id ? `#${button.id}` : button.tagName.toLowerCase(),
                                                        text: button.textContent?.trim(),
                                                        type: button.type,
                                                        value: button.value,
                                                        className: button.className
                                                    })),
                                                    isSubscriptionForm: true
                                                }];
                                            }
                                        }
                                        
                                        return [];
                                    });
                                    
                                    if (standaloneInputs.length > 0) {
                                        forms = standaloneInputs; // Replace with standalone inputs
                                        console.log(chalk.green(`   ✅ Found ${standaloneInputs.length} standalone input group(s) after popup!`));
                                    } else {
                                        console.log(chalk.red('   ❌ No forms or inputs found in popup'));
                                        return { success: false, message: 'No forms found in popup' };
                                    }
                                }
                                    }
                            } else {
                                // If no forms found, look for standalone input fields (not in forms)
                                console.log(chalk.blue('   🔍 No forms found, looking for standalone input fields...'));
                                
                            // Wait a bit more for any dynamic content to load
                            await this.page.waitForTimeout(500);
                            
                            // Debug: Check what's actually on the page
                            const pageDebug = await this.page.evaluate(() => {
                                const allInputs = document.querySelectorAll('input');
                                const visibleInputs = Array.from(allInputs).filter(input => input.offsetParent !== null);
                                const allButtons = document.querySelectorAll('button, input[type="submit"], input[type="button"]');
                                const visibleButtons = Array.from(allButtons).filter(button => button.offsetParent !== null);
                                
                                return {
                                    totalInputs: allInputs.length,
                                    visibleInputs: visibleInputs.length,
                                    totalButtons: allButtons.length,
                                    visibleButtons: visibleButtons.length,
                                    inputDetails: visibleInputs.map(input => ({
                                        type: input.type,
                                        name: input.name,
                                        placeholder: input.placeholder,
                                        id: input.id,
                                        value: input.value
                                    })),
                                    buttonDetails: visibleButtons.map(button => ({
                                        tag: button.tagName,
                                        text: button.textContent?.trim(),
                                        type: button.type,
                                        id: button.id
                                    }))
                                };
                            });
                            
                            console.log(chalk.gray(`   📊 Page debug:`, JSON.stringify(pageDebug, null, 2)));
                            
                            // Check if we found enough fields - if not, use AI analysis
                            const totalFields = forms.reduce((sum, form) => 
                                sum + form.emailInputs.length + form.textInputs.length + form.phoneInputs.length + form.submitButtons.length, 0);
                            
                            console.log(chalk.gray(`   📊 Total fields found: ${totalFields}`));
                            console.log(chalk.gray(`   📊 Forms: ${forms.length}`));
                            
                            if (totalFields < 3) { // Need at least email + name + submit button
                                console.log(chalk.blue('   🤖 Not enough fields found, using AI to analyze popup content...'));
                                
                                const popupContent = await this.page.evaluate(() => {
                                    // Get all visible elements in the popup area
                                    const allElements = document.querySelectorAll('*');
                                    const visibleElements = Array.from(allElements).filter(el => {
                                        const rect = el.getBoundingClientRect();
                                        const isVisible = el.offsetParent !== null;
                                        const isInViewport = rect.top >= 0 && rect.left >= 0 && rect.bottom <= window.innerHeight && rect.right <= window.innerWidth;
                                        return isVisible && isInViewport;
                                    });
                                    
                                    return visibleElements.map(el => ({
                                        tag: el.tagName.toLowerCase(),
                                        text: el.textContent?.trim().substring(0, 100),
                                        className: el.className,
                                        id: el.id,
                                        type: el.type,
                                        name: el.name,
                                        placeholder: el.placeholder,
                                        value: el.value,
                                        href: el.href
                                    })).filter(el => 
                                        el.tag === 'input' || 
                                        el.tag === 'button' || 
                                        el.tag === 'form' ||
                                        (el.text && el.text.length > 0 && el.text.length < 50)
                                    );
                                });
                                
                                console.log(chalk.gray(`   📊 Found ${popupContent.length} elements in popup`));
                                
                                // Use DeepSeek to analyze the popup content
                                const aiAnalysis = await this.analyzePopupWithAI(popupContent);
                                
                                if (aiAnalysis && aiAnalysis.formFields) {
                                    console.log(chalk.green(`   ✅ AI found form fields:`, JSON.stringify(aiAnalysis.formFields, null, 2)));
                                    
                                    // Create a virtual form from AI analysis
                                    const virtualForm = {
                                        index: 0,
                                        emailInputs: aiAnalysis.formFields.emailInputs || [],
                                        textInputs: aiAnalysis.formFields.textInputs || [],
                                        phoneInputs: aiAnalysis.formFields.phoneInputs || [],
                                        submitButtons: aiAnalysis.formFields.submitButtons || [],
                                        isSubscriptionForm: true
                                    };
                                    
                                    forms = [virtualForm];
                                    console.log(chalk.green(`   ✅ Created virtual form from AI analysis!`));
                                } else {
                                    console.log(chalk.yellow('   ⚠️  AI analysis failed, falling back to manual detection...'));
                                }
                            } else {
                                console.log(chalk.green(`   ✅ Found enough fields (${totalFields}), proceeding with manual detection...`));
                            }
                            
                            // If still no forms, try standalone input detection
                            if (forms.length === 0) {
                                console.log(chalk.yellow('   ⚠️  No forms found, trying standalone input detection...'));
                                
                                const standaloneInputs = await this.page.evaluate(() => {
                                    // Get ALL input fields, not just email ones
                                    const allInputs = document.querySelectorAll('input[type="email"], input[type="text"], input[type="tel"], input[type="password"], input[type="number"], input[name*="email"], input[placeholder*="email"], input[name*="name"], input[placeholder*="name"], input[name*="phone"], input[placeholder*="phone"]');
                                    const standaloneInputs = Array.from(allInputs).filter(input => !input.closest('form'));
                                    
                                    console.log('All standalone inputs found:', standaloneInputs.length);
                                    
                                    // Also check for any input fields that might be in the popup area
                                    const popupInputs = document.querySelectorAll('input');
                                    const visiblePopupInputs = Array.from(popupInputs).filter(input => {
                                        const rect = input.getBoundingClientRect();
                                        const isVisible = input.offsetParent !== null;
                                        const isInViewport = rect.top >= 0 && rect.left >= 0 && rect.bottom <= window.innerHeight && rect.right <= window.innerWidth;
                                        return isVisible && isInViewport && !input.closest('form');
                                    });
                                    
                                    console.log('Visible popup inputs found:', visiblePopupInputs.length);
                                    
                                    // Use the larger set of inputs
                                    const finalInputs = visiblePopupInputs.length > standaloneInputs.length ? visiblePopupInputs : standaloneInputs;
                                    console.log('Using input set with', finalInputs.length, 'inputs');
                                    
                                    if (finalInputs.length > 0) {
                                        // Create a virtual form from final inputs
                                        const emailInputs = finalInputs.filter(input => 
                                            input.type === 'email' || 
                                            input.name?.toLowerCase().includes('email') || 
                                            input.placeholder?.toLowerCase().includes('email')
                                        );
                                        
                                        const textInputs = finalInputs.filter(input => 
                                            (input.type === 'text' || input.type === 'password' || input.type === 'number') && 
                                            !input.name?.toLowerCase().includes('email') &&
                                            !input.placeholder?.toLowerCase().includes('email') &&
                                            !input.name?.toLowerCase().includes('phone') &&
                                            !input.placeholder?.toLowerCase().includes('phone')
                                        );
                                        
                                        const phoneInputs = finalInputs.filter(input => 
                                            input.type === 'tel' || 
                                            input.name?.toLowerCase().includes('phone') || 
                                            input.placeholder?.toLowerCase().includes('phone')
                                        );
                                        
                                        // Look for submit buttons near these inputs (within 1000px to be more inclusive)
                                        const submitButtons = document.querySelectorAll('button, input[type="submit"], input[type="button"], a[href*="submit"], a[href*="send"]');
                                        const nearbyButtons = Array.from(submitButtons).filter(button => {
                                            const rect = button.getBoundingClientRect();
                                            return Array.from(finalInputs).some(input => {
                                                const inputRect = input.getBoundingClientRect();
                                                const distance = Math.sqrt(
                                                    Math.pow(rect.left - inputRect.left, 2) + 
                                                    Math.pow(rect.top - inputRect.top, 2)
                                                );
                                                return distance < 1000; // Within 1000px
                                            });
                                        });
                                        
                                        console.log('Email inputs:', emailInputs.length);
                                        console.log('Text inputs:', textInputs.length);
                                        console.log('Phone inputs:', phoneInputs.length);
                                        console.log('Nearby buttons:', nearbyButtons.length);
                                        
                                        // Debug: Log all found inputs
                                        console.log('All found inputs:', standaloneInputs.map(input => ({
                                            type: input.type,
                                            name: input.name,
                                            placeholder: input.placeholder,
                                            id: input.id,
                                            visible: input.offsetParent !== null
                                        })));
                                        
                                        // Debug: Log all found buttons
                                        console.log('All found buttons:', Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], a')).map(button => ({
                                            tag: button.tagName,
                                            text: button.textContent?.trim(),
                                            type: button.type,
                                            href: button.href,
                                            visible: button.offsetParent !== null
                                        })));
                                        
                                        if (emailInputs.length > 0 || textInputs.length > 0 || phoneInputs.length > 0) {
                                            return [{
                                                index: 0,
                                                emailInputs: emailInputs.map(input => ({
                                                    selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                    placeholder: input.placeholder,
                                                    name: input.name,
                                                    id: input.id,
                                                    type: input.type,
                                                    value: input.value,
                                                    visible: input.offsetParent !== null
                                                })),
                                                textInputs: textInputs.map(input => ({
                                                    selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                    placeholder: input.placeholder,
                                                    name: input.name,
                                                    id: input.id,
                                                    type: input.type,
                                                    value: input.value,
                                                    visible: input.offsetParent !== null
                                                })),
                                                phoneInputs: phoneInputs.map(input => ({
                                                    selector: input.id ? `#${input.id}` : `input[name="${input.name}"]`,
                                                    placeholder: input.placeholder,
                                                    name: input.name,
                                                    id: input.id,
                                                    type: input.type,
                                                    value: input.value,
                                                    visible: input.offsetParent !== null
                                                })),
                                                submitButtons: nearbyButtons.map(button => ({
                                                    selector: button.id ? `#${button.id}` : button.tagName.toLowerCase(),
                                                    text: button.textContent?.trim(),
                                                    type: button.type,
                                                    value: button.value,
                                                    className: button.className,
                                                    visible: button.offsetParent !== null
                                                })),
                                                isSubscriptionForm: true
                                            }];
                                        }
                                    }
                                    
                                    return [];
                                });
                                
                                if (standaloneInputs.length > 0) {
                                    forms = standaloneInputs; // Replace with standalone inputs
                                    console.log(chalk.green(`   ✅ Found ${standaloneInputs.length} standalone input group(s) after popup!`));
                                }
                            }
                            }
                        } else {
                            console.log(chalk.yellow('   ⚠️  No popup form detected after clicking button'));
                        }
                    } else {
                        console.log(chalk.yellow('   ⚠️  Could not click opt-in button'));
                    }
                } else {
                    console.log(chalk.yellow('   ⚠️  No opt-in trigger button found'));
                }
            } else {
                console.log(chalk.green(`   ✅ Found ${forms.length} existing form(s) on page!`));
                
                // Debug: Show details of found forms
                forms.forEach((form, index) => {
                    console.log(chalk.gray(`   📋 Form ${index + 1}:`));
                    console.log(chalk.gray(`      Email inputs: ${form.emailInputs.length}`));
                    console.log(chalk.gray(`      Text inputs: ${form.textInputs.length}`));
                    console.log(chalk.gray(`      Phone inputs: ${form.phoneInputs.length}`));
                    console.log(chalk.gray(`      Submit buttons: ${form.submitButtons.length}`));
                });
            }
            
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
            
            // Capture form state BEFORE submission
            console.log(chalk.blue('   📸 Capturing form state BEFORE submission...'));
            const beforeState = await this.captureFormState();
            
            // Fill the form with human-like typing
            console.log(chalk.blue('   Filling form with human-like typing...'));
            
            let formFilled = false;
            
            // Fill email input with resilient strategy: try each detected email selector until one works
            if (form.emailInputs.length > 0) {
                for (const emailInput of form.emailInputs) {
                    const safeSel = this.resolveSelector(emailInput.selector);
                    console.log(chalk.blue(`      Typing email input: ${emailInput.selector}`));
                    try {
                        // Prefer locator-based visibility checks
                        const locator = (currentFrame || this.page).locator(safeSel);
                        await locator.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
                        // Try to ensure it's interactable
                        await (currentFrame || this.page).evaluate((selector) => {
                            const el = document.querySelector(selector);
                            if (el) {
                                el.style.display = 'block';
                                el.style.visibility = 'visible';
                                el.style.opacity = '1';
                                el.scrollIntoView({ behavior: 'instant', block: 'center' });
                                el.focus();
                            }
                        }, safeSel);
                        await (currentFrame || this.page).waitForTimeout(200);
                        
                        await this.humanLikeType(safeSel, email, currentFrame);
                        console.log(chalk.green('      ✅ Email typed with human-like behavior!'));
                        formFilled = true;
                        break;
                    } catch (error) {
                        console.log(chalk.yellow(`      ⚠️  Could not type email input (${emailInput.selector}): ${error.message}`));
                        // Try alternative approach - force click and fill
                        try {
                            console.log(chalk.blue('      🔄 Trying alternative approach...'));
                            await this.page.click(safeSel, { force: true, timeout: 2000 });
                            await this.page.waitForTimeout(200);
                            await this.page.fill(safeSel, email, { timeout: 2000 });
                            console.log(chalk.green('      ✅ Email filled with alternative method!'));
                            formFilled = true;
                            break;
                        } catch (altError) {
                            console.log(chalk.yellow(`      ⚠️  Alternative approach also failed: ${altError.message}`));
                        // Final fallback: set value via JS and dispatch events
                        try {
                            await (currentFrame || this.page).evaluate((selector, value) => {
                                const el = document.querySelector(selector);
                                if (el) {
                                    el.value = value;
                                    el.dispatchEvent(new Event('input', { bubbles: true }));
                                    el.dispatchEvent(new Event('change', { bubbles: true }));
                                }
                            }, safeSel, email);
                            // Verify
                            const readBack = await (currentFrame || this.page).inputValue(safeSel).catch(() => '');
                            console.log(chalk.gray(`      🔎 Readback after JS set: "${readBack}"`));
                            if (readBack === email) {
                                console.log(chalk.green('      ✅ Email set via JS fallback!'));
                                formFilled = true;
                                break;
                            }
                        } catch (jsSetErr) {
                            console.log(chalk.yellow(`      ⚠️  JS set fallback failed: ${jsSetErr.message}`));
                        }
                        }
                    }
                }
            }
            
            // Fill first name and last name inputs
            if (form.textInputs.length > 0) {
                console.log(chalk.blue('   Filling name inputs...'));
                
                for (const input of form.textInputs) {
                    const lowerName = input.name?.toLowerCase();
                    const lowerId = input.id?.toLowerCase();
                    const lowerPlaceholder = input.placeholder?.toLowerCase();
                    
                    if (firstName && (lowerName?.includes('first') || lowerId?.includes('first') || lowerPlaceholder?.includes('first') || lowerName?.includes('fname') || input.fieldType === 'first_name')) {
                        console.log(chalk.blue(`      Typing first name input: ${input.selector}`));
                        try {
                            await this.humanLikeType(input.selector, firstName, currentFrame);
                            console.log(chalk.green(`      ✅ First name typed: ${firstName}`));
                        } catch (error) {
                            console.log(chalk.yellow(`      ⚠️  Could not type first name: ${error.message}`));
                        }
                    } else if (lastName && (lowerName?.includes('last') || lowerId?.includes('last') || lowerPlaceholder?.includes('last') || lowerName?.includes('lname') || input.fieldType === 'last_name')) {
                        console.log(chalk.blue(`      Typing last name input: ${input.selector}`));
                        try {
                            await this.humanLikeType(input.selector, lastName, currentFrame);
                            console.log(chalk.green(`      ✅ Last name typed: ${lastName}`));
                        } catch (error) {
                            console.log(chalk.yellow(`      ⚠️  Could not type last name: ${error.message}`));
                        }
                    } else if (input.fieldType === 'full_name' || lowerName === 'name' || lowerPlaceholder?.includes('name')) {
                        // Handle full name fields - use first name + last name
                        console.log(chalk.blue(`      Typing full name input: ${input.selector}`));
                        
                        // Try multiple selector approaches
                        const selectors = [
                            input.selector,
                            `input[name="${input.name}"]`,
                            `input[type="text"][name="${input.name}"]`,
                            `input[placeholder*="${input.placeholder}"]`
                        ];
                        
                        let success = false;
                        for (const selector of selectors) {
                            try {
                                console.log(chalk.gray(`         Trying selector: ${selector}`));
                                const fullName = `${firstName} ${lastName}`.trim();
                                await this.humanLikeType(selector, fullName, currentFrame);
                                console.log(chalk.green(`      ✅ Full name typed: ${fullName}`));
                                success = true;
                                break;
                            } catch (error) {
                                console.log(chalk.gray(`         Failed with ${selector}: ${error.message}`));
                                continue;
                            }
                        }
                        
                        if (!success) {
                            console.log(chalk.yellow(`      ⚠️  Could not type full name with any selector`));
                        }
                    }
                }
            }
            
            // Fill phone number inputs
            if (form.phoneInputs && form.phoneInputs.length > 0) {
                console.log(chalk.blue('   Filling phone inputs...'));
                
                for (const input of form.phoneInputs) {
                    console.log(chalk.blue(`      Typing phone input: ${input.selector}`));
                    
                    // Try US format first
                    try {
                        await this.humanLikeType(input.selector, phoneNumber.us, currentFrame);
                        console.log(chalk.green(`      ✅ Phone typed (US): ${phoneNumber.us}`));
                        
                        // Check if form refreshed after US format (common with UK sites)
                        await this.page.waitForTimeout(2000);
                        const currentValue = await this.page.inputValue(input.selector).catch(() => '');
                        if (currentValue !== phoneNumber.us) {
                            console.log(chalk.yellow(`      🔄 Form refreshed after US format, trying UK format...`));
                            await this.humanLikeType(input.selector, phoneNumber.uk, currentFrame);
                            console.log(chalk.green(`      ✅ Phone typed (UK): ${phoneNumber.uk}`));
                        }
                    } catch (error) {
                        console.log(chalk.yellow(`      ⚠️  US format failed, trying UK format...`));
                        
                        // Try UK format if US fails
                        try {
                            await this.humanLikeType(input.selector, phoneNumber.uk, currentFrame);
                            console.log(chalk.green(`      ✅ Phone typed (UK): ${phoneNumber.uk}`));
                        } catch (ukError) {
                            console.log(chalk.yellow(`      ⚠️  Could not type phone: ${ukError.message}`));
                        }
                    }
                    
                    // For UK sites, also try UK format even if US worked (in case form validation expects UK format)
                    if (url.includes('.au') || url.includes('.uk') || url.includes('anthonyhammond')) {
                        console.log(chalk.blue(`      🇬🇧 UK site detected, trying UK format as primary...`));
                        try {
                            await this.humanLikeType(input.selector, phoneNumber.uk, currentFrame);
                            console.log(chalk.green(`      ✅ Phone typed (UK): ${phoneNumber.uk}`));
                        } catch (ukError) {
                            console.log(chalk.yellow(`      ⚠️  UK format also failed: ${ukError.message}`));
                        }
                    }
                }
            }
            
            if (formFilled) {
                // Wait a bit
                await this.page.waitForTimeout(2000);
                await this.closeCookieBanners();
                
                // Check for required checkboxes (GDPR, terms, consent, etc.)
                console.log(chalk.blue('   🔍 Checking for required checkboxes...'));
                try {
                    const checkboxes = await this.page.locator('input[type="checkbox"]').all();
                    for (const checkbox of checkboxes) {
                        const isVisible = await checkbox.isVisible().catch(() => false);
                        if (isVisible) {
                            const isChecked = await checkbox.isChecked().catch(() => false);
                            if (!isChecked) {
                                // Check nearby text for GDPR, consent, terms keywords
                                const parent = await checkbox.evaluateHandle(el => el.closest('label, div, span') || el.parentElement);
                                const text = await parent.evaluate(el => el.textContent?.toLowerCase() || '').catch(() => '');
                                
                                if (text.includes('gdpr') || text.includes('consent') || text.includes('agree') || 
                                    text.includes('terms') || text.includes('privacy') || text.includes('accept') ||
                                    text.includes('marketing') || text.includes('newsletter') || text.includes('email') ||
                                    text.includes('updates') || text.includes('offers') || text.includes('subscribe')) {
                                    console.log(chalk.blue(`      ✅ Clicking checkbox: "${text.substring(0, 80)}..."`));
                                    await checkbox.click({ force: true, timeout: 2000 }).catch(() => {});
                                    await this.page.waitForTimeout(300);
                                }
                            }
                        }
                    }
                } catch (checkboxError) {
                    console.log(chalk.gray(`      No required checkboxes found`));
                }
                
                // Submit the form, preferring the submit nearest to the filled email input
                let submitSuccess = false;
                if (form.emailInputs.length > 0) {
                    // Try each email input until we find one with a nearby submit button
                    for (const emailInput of form.emailInputs) {
                        const emailSel = this.resolveSelector(emailInput.selector);
                        console.log(chalk.gray(`   🔍 Looking for submit button near: ${emailSel}`));
                        const nearest = await this.findNearestSubmitForSelector(emailSel, currentFrame);
                        if (nearest?.selector) {
                            console.log(chalk.blue(`   Submitting form (nearest to email): ${nearest.text || nearest.selector}`));
                            submitSuccess = await this.submitFormWithFallbacks({ selector: nearest.selector, text: nearest.text || '' });
                            if (submitSuccess) break;
                        } else {
                            console.log(chalk.yellow(`   ⚠️  No submit button found near: ${emailSel}`));
                        }
                    }
                }
                
                // Fallback: try AI submit buttons but skip obvious non-form buttons
                if (!submitSuccess && form.submitButtons.length > 0) {
                    console.log(chalk.yellow(`   ⚠️  Using fallback submit buttons from AI...`));
                    for (const submitButton of form.submitButtons) {
                        const btnClass = submitButton.selector || '';
                        const btnText = (submitButton.text || '').toLowerCase();
                        
                        // Skip obvious non-form buttons
                        if (btnClass.includes('search-bar') || 
                            btnClass.includes('modal__close') ||
                            btnClass.includes('footer__title') ||
                            btnText.includes('help') ||
                            btnText.includes('nutrition')) {
                            console.log(chalk.gray(`      Skipping non-form button: ${submitButton.text || submitButton.selector}`));
                            continue;
                        }
                        
                        console.log(chalk.blue(`      Trying submit button: ${submitButton.text || submitButton.selector}`));
                        submitSuccess = await this.submitFormWithFallbacks(submitButton);
                        if (submitSuccess) break;
                    }
                }
                
                if (submitSuccess) {
                    // Wait for response
                    await this.page.waitForTimeout(5000);
                    
                    // Capture form state AFTER submission
                    console.log(chalk.blue('   📸 Capturing form state AFTER submission...'));
                    const afterState = await this.captureFormState();
                    
                    // Use AI to analyze the form changes
                    const aiResult = await this.analyzeFormChangesWithAI(beforeState, afterState, url);
                    
                    // Analyze the result based on AI analysis
                    console.log(chalk.cyan('   🔍 FINAL RESULT ANALYSIS:'));
                    
                    if (aiResult === 'SUCCESS') {
                        console.log(chalk.green('   🎉 SUCCESS! AI detected form field disappearance or success messages!'));
                        siteResult.status = 'success';
                        siteResult.message = 'AI detected form field disappearance or success messages';
                        siteResult.success = true;
                    } else if (aiResult === 'FAILED') {
                        console.log(chalk.red('   ❌ FAILED! AI detected no form changes or error messages!'));
                        siteResult.status = 'failed';
                        siteResult.message = 'AI detected no form changes or error messages';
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
        console.log(chalk.blue(`🚀 Processing ${sites.length} sites with robust form processing...`));
        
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

    async closeCookieBanners() {
        try {
            const selectors = [
                '[id*="cookie" i] button',
                '[class*="cookie" i] button',
                '[id*="consent" i] button',
                '[class*="consent" i] button',
                '[aria-label*="cookie" i]',
                'button[aria-label*="accept" i]',
                'button[aria-label*="agree" i]',
                'button:has-text("Accept")',
                'button:has-text("Agree")',
                'button:has-text("Allow all")',
                'button:has-text("Allow All")',
                'button:has-text("I agree")',
                'button:has-text("Got it")',
                'button:has-text("Dismiss")'
            ];
            for (const sel of selectors) {
                const els = await this.page.$$(sel).catch(() => []);
                for (const el of els) {
                    try {
                        if (await el.isVisible()) {
                            await el.click({ timeout: 500 });
                        }
                    } catch {}
                }
            }
            await this.page.evaluate(() => {
                const texts = ['accept', 'agree', 'allow', 'got it', 'dismiss'];
                const buttons = Array.from(document.querySelectorAll('button, a, [role="button"]'));
                buttons.forEach(btn => {
                    const t = (btn.textContent || '').toLowerCase();
                    const cls = (btn.className || '').toLowerCase();
                    const id = (btn.id || '').toLowerCase();
                    const inCookie = cls.includes('cookie') || id.includes('cookie') || cls.includes('consent') || id.includes('consent');
                    const match = texts.some(x => t.includes(x));
                    if (inCookie && match) {
                        try { btn.click(); } catch (e) {}
                    }
                });
            }).catch(() => {});
        } catch {}
    }
}

// Main execution
async function main() {
    const sites = [
        'http://breakthrough.mapcoachinginstitute.com/free-training'
    ];
    
    const email = 'bill.oscar@gmail.com';
    const firstName = 'Bill';
    const lastName = 'Oscar';
    
    const processor = new RobustFormProcessor();
    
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

module.exports = RobustFormProcessor;
