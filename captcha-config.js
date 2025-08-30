// captcha-config.js
// Configuration for different captcha handling strategies

export const CAPTCHA_STRATEGIES = {
  // Wait for manual solving (default)
  WAIT_MANUAL: "wait-manual",
  
  // Skip sites with captchas and report them
  SKIP_AND_REPORT: "skip-report",
  
  // Try to solve automatically (experimental)
  AUTO_SOLVE: "auto-solve",
  
  // Hybrid: try auto, fallback to manual
  HYBRID: "hybrid"
};

export const CAPTCHA_CONFIG = {
  strategy: CAPTCHA_STRATEGIES.WAIT_MANUAL,
  manualWaitMs: 60000, // max time to wait for manual solve
  autoRetryCount: 3,   // number of times to retry auto-solving
  screenshotOnFailure: true, // take screenshots when captcha fails
  reportDetailedIssues: true // save detailed captcha issue reports
};

// Captcha detection patterns
export const CAPTCHA_PATTERNS = {
  recaptcha: /recaptcha|g-recaptcha/i,
  hcaptcha: /hcaptcha|h-captcha/i,
  turnstile: /turnstile|cf-turnstile/i,
  cloudflare: /cloudflare|cf-wrapper|cf-challenge/i,
  generic: /captcha|robot|human verification/i
};

// Error patterns that indicate captcha failure
export const CAPTCHA_ERROR_PATTERNS = [
  /captcha.*failed/i,
  /verification.*failed/i,
  /security.*check/i,
  /bot.*detection/i,
  /access.*denied/i,
  /suspicious.*activity/i,
  /please.*complete.*captcha/i
];
