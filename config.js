module.exports = {
    // Browser configuration
    browser: {
        headless: false, // Set to true for production
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu'
        ],
        viewport: {
            width: 1366,
            height: 768
        }
    },
    
    // User agent
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    
    // Timeouts (in milliseconds)
    timeouts: {
        pageLoad: 30000,
        waitAfterLoad: 2000,
        waitAfterSubmit: 3000,
        waitAfterCaptcha: 2000
    },
    
    // Form detection patterns
    formPatterns: {
        emailSelectors: [
            'input[type="email"]',
            'input[name*="email"]',
            'input[id*="email"]',
            'input[placeholder*="email"]'
        ],
        textSelectors: [
            'input[type="text"]'
        ],
        submitSelectors: [
            'button[type="submit"]',
            'input[type="submit"]',
            'button:contains("Subscribe")',
            'button:contains("Sign up")',
            'button:contains("Join")',
            'button:contains("Submit")'
        ]
    },
    
    // CAPTCHA detection patterns
    captchaPatterns: {
        recaptcha: [
            '.g-recaptcha',
            '[data-sitekey]',
            'iframe[src*="recaptcha"]'
        ],
        hcaptcha: [
            '[data-hcaptcha-widget-id]',
            'iframe[src*="hcaptcha"]'
        ],
        invisible: [
            '[data-callback]',
            '[data-badge]',
            '.captcha-invisible'
        ]
    },
    
    // Success indicators
    successIndicators: [
        'Thank you',
        'Success',
        'Welcome',
        'Subscribed',
        'Confirmed',
        'You\'re in',
        'Subscription confirmed',
        'Welcome to our list'
    ],
    
    // Default email for testing
    defaultEmail: 'test@example.com'
};
