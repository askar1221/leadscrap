const fs = require('fs');
const path = require('path');

// Configure the 2Captcha extension with your API key
const extensionPath = path.join(__dirname, '2captcha-solver', '2captcha-solver-chrome-3');
const configPath = path.join(extensionPath, 'common', 'config.js');

console.log('🔧 Configuring 2Captcha extension...');

// Read the current config
let configContent = fs.readFileSync(configPath, 'utf8');

// Update the API key
configContent = configContent.replace(
  /apiKey: null,/g,
  'apiKey: "2b1e99179aadb2497025a8979057d46b",'
);

// Enable auto-solving for reCAPTCHA
configContent = configContent.replace(
  /autoSolveRecaptchaV2: false,/g,
  'autoSolveRecaptchaV2: true,'
);

configContent = configContent.replace(
  /autoSolveInvisibleRecaptchaV2: false,/g,
  'autoSolveInvisibleRecaptchaV2: true,'
);

// Write the updated config
fs.writeFileSync(configPath, configContent);

console.log('✅ Extension configured successfully!');
console.log('📝 API Key: 2b1e99179aadb2497025a8979057d46b');
console.log('🚀 Auto-solve enabled for reCAPTCHA V2 and Invisible');


