const { chromium } = require('playwright');
const chalk = require('chalk');

async function debugAIContent() {
    console.log(chalk.blue('🚀 Debugging AI Content Analysis...'));
    
    const browser = await chromium.launch({ 
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    
    // Set realistic user agent
    await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });
    
    console.log(chalk.blue('   Testing emilygoldyoga.com...'));
    
    // Navigate to emilygoldyoga.com
    await page.goto('https://www.emilygoldyoga.com/');
    await page.waitForTimeout(3000);
    
    // Close popups
    try {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(1000);
    } catch (error) {
        console.log(chalk.yellow('   No popups to close'));
    }
    
    // Fill and submit form
    console.log(chalk.blue('   Filling and submitting form...'));
    await page.fill('#email-yui_3_17_2_1_1526472207424_18496-field', 'bill.oscar@gmail.com');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(5000);
    
    // Get the content that would be sent to AI
    const pageContent = await page.evaluate(() => {
        const mainContent = document.querySelector('main') || 
                          document.querySelector('.content') || 
                          document.querySelector('#content') || 
                          document.querySelector('.main') ||
                          document.body;
        
        return mainContent.textContent.trim();
    });
    
    console.log(chalk.cyan('\n=== CONTENT SENT TO AI ==='));
    console.log(chalk.gray(pageContent.substring(0, 2000))); // First 2000 chars
    console.log(chalk.cyan('=== END CONTENT ===\n'));
    
    // Check for "thank you" specifically
    const hasThankYou = pageContent.toLowerCase().includes('thank you');
    const hasThanks = pageContent.toLowerCase().includes('thanks');
    const hasThank = pageContent.toLowerCase().includes('thank');
    
    console.log(chalk.cyan('=== SUCCESS MESSAGE CHECK ==='));
    console.log(chalk.gray(`Contains "thank you": ${hasThankYou ? 'YES' : 'NO'}`));
    console.log(chalk.gray(`Contains "thanks": ${hasThanks ? 'YES' : 'NO'}`));
    console.log(chalk.gray(`Contains "thank": ${hasThank ? 'YES' : 'NO'}`));
    
    // Look for any success-related words
    const successWords = ['success', 'subscribed', 'welcome', 'confirmed', 'thank', 'thanks'];
    const foundSuccessWords = successWords.filter(word => 
        pageContent.toLowerCase().includes(word)
    );
    
    console.log(chalk.gray(`Found success words: ${foundSuccessWords.length > 0 ? foundSuccessWords.join(', ') : 'NONE'}`));
    console.log(chalk.cyan('=== END SUCCESS CHECK ===\n'));
    
    // Check form state
    const formState = await page.evaluate(() => {
        const emailInput = document.querySelector('input[type="email"]');
        const formStillVisible = emailInput !== null;
        const formStillFilled = emailInput?.value.length > 0;
        const hasCaptcha = document.querySelectorAll('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], .hcaptcha, [data-hcaptcha-widget-id]').length > 0;
        
        return {
            formStillVisible,
            formStillFilled,
            hasCaptcha,
            emailValue: emailInput?.value || 'no email input found'
        };
    });
    
    console.log(chalk.cyan('=== FORM STATE ==='));
    console.log(chalk.gray(`Form still visible: ${formState.formStillVisible ? 'YES' : 'NO'}`));
    console.log(chalk.gray(`Form still filled: ${formState.formStillFilled ? 'YES' : 'NO'}`));
    console.log(chalk.gray(`CAPTCHA detected: ${formState.hasCaptcha ? 'YES' : 'NO'}`));
    console.log(chalk.gray(`Email value: "${formState.emailValue}"`));
    console.log(chalk.cyan('=== END FORM STATE ===\n'));
    
    // Now test with AI
    console.log(chalk.blue('   Testing with AI...'));
    
    const deepseekApiKey = 'sk-c0d389c094234e79abc6fd3931acb099';
    
    try {
        const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${deepseekApiKey}`
            },
            body: JSON.stringify({
                model: 'deepseek-chat',
                messages: [
                    {
                        role: 'system',
                        content: `You are an expert at analyzing web pages to determine if an email subscription/opt-in form submission was successful. 

Your task is to analyze the provided page content and determine if the email opt-in was successful or failed.

CRITICAL: Look for ANY positive indicators of success, even subtle ones. Be generous in detecting success.

SUCCESS INDICATORS (any of these suggest SUCCESS - be very sensitive to these):
- "Thank you" messages (any variation: "thanks", "thank you", "thanks for subscribing")
- Confirmation messages, welcome messages
- "Successfully subscribed", "You're subscribed", "Welcome to our list"
- "Subscribed", "Subscription confirmed", "Email confirmed"
- "Check your email", "Verification sent"
- Form disappears or changes completely
- New success-related content appears
- Page redirects to thank you page
- Any positive feedback about the subscription
- Even if form is still visible, if there are success messages, it's SUCCESS

FAILURE INDICATORS (only these suggest FAILED):
- Clear error messages like "Invalid email", "Subscription failed"
- "Access denied", "Blocked", "Suspicious activity"
- "Already subscribed" (this is actually success)
- Clear validation errors

IMPORTANT NOTES:
- CAPTCHA presence does NOT mean failure - many sites show CAPTCHA even after successful submission
- Form still being visible does NOT mean failure - some sites keep the form visible after success
- If you see "thank you" or similar positive messages, it's SUCCESS regardless of other factors
- Be very generous in detecting success - err on the side of SUCCESS

Respond with ONLY one of these exact responses:
- "SUCCESS" - if you see ANY positive indicators of success
- "FAILED" - only if you see clear error messages
- "UNCLEAR" - if you cannot determine the result

Do not provide explanations, just the single word response.`
                    },
                    {
                        role: 'user',
                        content: `Analyze this page content from https://www.emilygoldyoga.com/ after an email subscription form was submitted:

PAGE CONTENT:
${pageContent}

FORM STATE CONTEXT:
- Form still visible: ${formState.formStillVisible ? 'YES' : 'NO'}
- Form still filled: ${formState.formStillFilled ? 'YES' : 'NO'}
- CAPTCHA detected: ${formState.hasCaptcha ? 'YES' : 'NO'}
- Email value: "${formState.emailValue}"

ADDITIONAL CONTEXT:
- This is the page content AFTER attempting to submit an email subscription form
- The form was filled with email: bill.oscar@gmail.com
- The form was submitted and we're now checking if it was successful

Was the email opt-in successful?`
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
        
        console.log(chalk.cyan('=== AI RESULT ==='));
        console.log(chalk.green(`AI Analysis Result: ${aiResult}`));
        console.log(chalk.cyan('=== END AI RESULT ===\n'));
        
    } catch (error) {
        console.log(chalk.red(`AI analysis failed: ${error.message}`));
    }
    
    await browser.close();
}

debugAIContent().catch(console.error);
