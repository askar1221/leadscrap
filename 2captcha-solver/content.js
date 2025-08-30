// 2Captcha Solver Content Script
console.log('2Captcha Solver loaded');

// Auto-solve reCAPTCHA when detected
function autoSolveRecaptcha() {
  const recaptcha = document.querySelector('.g-recaptcha');
  if (recaptcha && window.solverConfig && window.solverConfig.autoSolveRecaptchaV2) {
    console.log('Auto-solving reCAPTCHA...');
    // This will be handled by the background script
  }
}

// Run when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoSolveRecaptcha);
} else {
  autoSolveRecaptcha();
}


