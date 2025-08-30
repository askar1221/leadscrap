// 2Captcha Background Script (Manifest V3)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'solveCaptcha') {
    // Handle CAPTCHA solving logic
    console.log('Solving CAPTCHA...');
  }
  return true; // Required for Manifest V3
});
