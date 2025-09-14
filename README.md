# Email Opt-In Tool

An automated email list opt-in tool built with Puppeteer that can detect and fill email subscription forms while bypassing invisible CAPTCHAs.

## Features

- 🚀 **Automated Form Detection**: Intelligently scans HTML to find email opt-in forms
- 🧩 **CAPTCHA Bypass**: Integrates with 2Captcha service to solve reCAPTCHA and hCaptcha
- 📝 **Smart Form Filling**: Automatically identifies and fills email input fields
- 🔍 **Invisible CAPTCHA Detection**: Detects and handles invisible CAPTCHA implementations
- 🎯 **Success Monitoring**: Monitors form submission and confirms success
- 🛡️ **Anti-Detection**: Uses realistic user agents and browser configurations

## Prerequisites

- Node.js 16+ 
- 2Captcha API key (for CAPTCHA solving)

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the root directory:
   ```bash
   # 2Captcha API Key for solving CAPTCHAs
   # Get your API key from: https://2captcha.com/
   CAPTCHA_API_KEY=your_2captcha_api_key_here
   ```

## Usage

### Basic Usage

```bash
# Run with a URL (uses default test email)
node index.js https://example.com

# Run with custom email
node index.js https://example.com your@email.com
```

### Programmatic Usage

```javascript
const EmailOptInTool = require('./index.js');

const tool = new EmailOptInTool();

// Run the tool
await tool.run('https://example.com', 'your@email.com');

// Or use individual methods
const formData = await tool.scanForOptInForm('https://example.com');
const captchaData = await tool.detectCaptcha();
await tool.solveCaptcha(captchaData);
await tool.fillOptInForm(formData, 'your@email.com');
await tool.submitForm(formData);
```

## How It Works

1. **Form Detection**: Scans the webpage for HTML forms containing email inputs
2. **CAPTCHA Detection**: Identifies various types of CAPTCHAs (reCAPTCHA, hCaptcha, invisible)
3. **CAPTCHA Solving**: Uses 2Captcha service to solve visible CAPTCHAs
4. **Form Filling**: Automatically fills email fields with the provided email address
5. **Form Submission**: Submits the form and monitors for success indicators

## CAPTCHA Support

- ✅ **reCAPTCHA v2**: Full support with automatic solving
- ✅ **hCaptcha**: Detection and solving support
- ✅ **Invisible CAPTCHA**: Detection and handling
- 🔄 **Custom CAPTCHA**: Extensible framework for other types

## Configuration

### Browser Options

The tool launches Chrome in non-headless mode by default. To change this:

```javascript
// In index.js, modify the launch options
this.browser = await puppeteer.launch({
    headless: true, // Set to true for production
    // ... other options
});
```

### User Agent

The default user agent mimics a modern Chrome browser. You can customize this:

```javascript
await this.page.setUserAgent('Your custom user agent string');
```

## Troubleshooting

### Common Issues

1. **"No opt-in forms found"**
   - The page might be using JavaScript to render forms
   - Try increasing the wait time in `scanForOptInForm`

2. **CAPTCHA not solved**
   - Verify your 2Captcha API key is correct
   - Check if the CAPTCHA type is supported
   - Ensure you have sufficient balance in your 2Captcha account

3. **Form submission fails**
   - The form might have additional validation
   - Check browser console for JavaScript errors
   - Verify the form action URL is accessible

### Debug Mode

Set `headless: false` to see the browser in action and debug issues visually.

## API Reference

### EmailOptInTool Class

#### Methods

- `initialize()`: Sets up the browser and page
- `scanForOptInForm(url)`: Scans a URL for opt-in forms
- `detectCaptcha()`: Detects CAPTCHAs on the current page
- `solveCaptcha(captchaData)`: Solves detected CAPTCHAs
- `fillOptInForm(formData, email)`: Fills the form with email
- `submitForm(formData)`: Submits the filled form
- `run(url, email)`: Complete workflow execution
- `close()`: Closes the browser

## Contributing

Feel free to submit issues and enhancement requests!

## License

MIT License - see LICENSE file for details.

## Disclaimer

This tool is for educational and legitimate automation purposes only. Please ensure you comply with the terms of service of any websites you interact with.
