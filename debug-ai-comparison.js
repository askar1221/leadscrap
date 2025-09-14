const { chromium } = require('playwright');
const chalk = require('chalk');

async function debugAIComparison() {
    console.log(chalk.blue('🚀 Debugging AI Comparison...'));
    
    const browser = await chromium.launch({ 
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    
    // Set realistic user agent
    await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });
    
    const deepseekApiKey = 'sk-c0d389c094234e79abc6fd3931acb099';
    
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
    
    // Capture BEFORE content
    console.log(chalk.blue('   📸 Capturing BEFORE content...'));
    const beforeContent = await page.evaluate(() => {
        const mainContent = document.querySelector('main') || 
                          document.querySelector('.content') || 
                          document.querySelector('#content') || 
                          document.querySelector('.main') ||
                          document.body;
        
        return {
            fullText: mainContent.textContent.trim(),
            formAreas: Array.from(document.querySelectorAll('form')).map((form, index) => ({
                index,
                formText: form.textContent.trim(),
                parentText: form.parentElement ? form.parentElement.textContent.trim() : '',
                formHTML: form.outerHTML.substring(0, 1000)
            })),
            timestamp: new Date().toISOString()
        };
    });
    
    console.log(chalk.gray(`      BEFORE: ${beforeContent.fullText.length} characters`));
    console.log(chalk.gray(`      BEFORE forms: ${beforeContent.formAreas.length}`));
    
    // Fill and submit form
    console.log(chalk.blue('   Filling and submitting form...'));
    await page.fill('#email-yui_3_17_2_1_1526472207424_18496-field', 'bill.oscar@gmail.com');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(5000);
    
    // Capture AFTER content
    console.log(chalk.blue('   📸 Capturing AFTER content...'));
    const afterContent = await page.evaluate(() => {
        const mainContent = document.querySelector('main') || 
                          document.querySelector('.content') || 
                          document.querySelector('#content') || 
                          document.querySelector('.main') ||
                          document.body;
        
        return {
            fullText: mainContent.textContent.trim(),
            formAreas: Array.from(document.querySelectorAll('form')).map((form, index) => ({
                index,
                formText: form.textContent.trim(),
                parentText: form.parentElement ? form.parentElement.textContent.trim() : '',
                formHTML: form.outerHTML.substring(0, 1000)
            })),
            timestamp: new Date().toISOString()
        };
    });
    
    console.log(chalk.gray(`      AFTER: ${afterContent.fullText.length} characters`));
    console.log(chalk.gray(`      AFTER forms: ${afterContent.formAreas.length}`));
    
    // Show the differences
    console.log(chalk.cyan('\n=== CONTENT COMPARISON ==='));
    console.log(chalk.blue('BEFORE Text (first 1000 chars):'));
    console.log(chalk.gray(beforeContent.fullText.substring(0, 1000)));
    console.log(chalk.blue('\nAFTER Text (first 1000 chars):'));
    console.log(chalk.gray(afterContent.fullText.substring(0, 1000)));
    
    // Check if content is identical
    const isIdentical = beforeContent.fullText === afterContent.fullText;
    console.log(chalk.cyan(`\nContent identical: ${isIdentical ? 'YES' : 'NO'}`));
    
    if (!isIdentical) {
        console.log(chalk.blue('\nDifferences found!'));
        
        // Find specific differences
        const beforeWords = beforeContent.fullText.toLowerCase().split(/\s+/);
        const afterWords = afterContent.fullText.toLowerCase().split(/\s+/);
        
        const newWords = afterWords.filter(word => !beforeWords.includes(word));
        const removedWords = beforeWords.filter(word => !afterWords.includes(word));
        
        console.log(chalk.green(`New words in AFTER: ${newWords.slice(0, 20).join(', ')}`));
        console.log(chalk.red(`Removed words from BEFORE: ${removedWords.slice(0, 20).join(', ')}`));
    }
    
    // Test with AI
    console.log(chalk.blue('\n🤖 Testing with AI...'));
    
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
                        content: `You are an expert at analyzing web page changes to determine if an email subscription form submission was successful.

Your task is to compare the page content BEFORE and AFTER a form submission to determine if the submission was successful.

CRITICAL: Only consider NEW content that appeared AFTER the form submission. Ignore content that was already present before submission.

SUCCESS INDICATORS (NEW content that suggests SUCCESS):
- New "thank you" messages that weren't there before
- New "success" messages that weren't there before  
- New "subscribed" or "subscription confirmed" messages
- New "welcome" messages that appeared after submission
- New "check your email" or "verification sent" messages
- Form content that changed to show positive feedback
- Any new positive indicators that appeared after submission

FAILURE INDICATORS (NEW content that suggests FAILURE):
- New error messages that appeared after submission
- New "invalid email" or "subscription failed" messages
- New CAPTCHA challenges that appeared after submission
- New "access denied" or "blocked" messages

IMPORTANT ANALYSIS RULES:
- Compare the BEFORE and AFTER content carefully
- Only consider changes that happened AFTER the form submission
- If you see "thank you" in both BEFORE and AFTER, it's NOT a success indicator
- If you see NEW "thank you" messages in AFTER that weren't in BEFORE, it IS a success indicator
- Look for changes in form areas specifically
- Be very precise about what's new vs. what was already there

Respond with ONLY one of these exact responses:
- "SUCCESS" - if you find NEW positive indicators that appeared after submission
- "FAILED" - if you find NEW negative indicators that appeared after submission
- "UNCLEAR" - if you cannot determine the result or no significant changes

Do not provide explanations, just the single word response.`
                    },
                    {
                        role: 'user',
                        content: `Analyze these page content changes from https://www.emilygoldyoga.com/ after email subscription form submission:

BEFORE SUBMISSION (${beforeContent.timestamp}):
Full Text: ${beforeContent.fullText.substring(0, 2000)}
Form Areas: ${JSON.stringify(beforeContent.formAreas, null, 2)}

AFTER SUBMISSION (${afterContent.timestamp}):
Full Text: ${afterContent.fullText.substring(0, 2000)}
Form Areas: ${JSON.stringify(afterContent.formAreas, null, 2)}

Was the email opt-in successful based on NEW content that appeared after submission?`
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
        
        console.log(chalk.cyan(`\n🤖 AI Analysis Result: ${aiResult}`));
        
    } catch (error) {
        console.log(chalk.red(`AI analysis failed: ${error.message}`));
    }
    
    await browser.close();
}

debugAIComparison().catch(console.error);
