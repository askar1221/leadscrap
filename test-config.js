// test-config.js
// Quick configuration for test mode

export const TEST_SETTINGS = {
  // Enable/disable test mode
  enabled: true,
  
  // Speed settings
  ultraFast: true,
  
  // Logging
  showDetailedLogs: true,
  showTiming: true,
  
  // Limits
  maxSitesToTest: 3,        // Only test first 3 sites
  maxTimePerSite: 30000,    // 30 seconds max per site
  
  // Screenshots
  takeScreenshots: true,
  screenshotOnSuccess: true,
  screenshotOnFailure: true,
  
  // Captcha handling
  skipCaptchaWait: false,   // Still wait for manual captcha solving
  autoRetryCount: 2,        // Fewer retries in test mode
  
  // Browser settings
  headless: false,          // Show browser for testing
  slowMo: 50,               // Minimal delay for visibility
  defaultViewport: null     // Full browser window
};

// Quick toggle functions
export const toggleTestMode = () => {
  TEST_SETTINGS.enabled = !TEST_SETTINGS.enabled;
  console.log(`🧪 Test mode ${TEST_SETTINGS.enabled ? 'ENABLED' : 'DISABLED'}`);
};

export const setTestSites = (count) => {
  TEST_SETTINGS.maxSitesToTest = count;
  console.log(`🧪 Test mode will process ${count} sites`);
};

export const setTestSpeed = (speed) => {
  const speeds = { slow: 1000, normal: 500, fast: 200, ultra: 100 };
  if (speeds[speed]) {
    TEST_SETTINGS.ultraFast = speed === 'ultra';
    console.log(`🧪 Test speed set to: ${speed}`);
  }
};
