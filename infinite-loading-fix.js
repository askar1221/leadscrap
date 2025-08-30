// Enhanced response monitoring with anti-infinite loading
async function enhancedResponseMonitoring(page, submitButton, emailInput, initialUrl) {
  let waitTime = 0;
  const maxWait = 15000; // Reduced to 15s to prevent infinite loading
  const checkInterval = 1000;
  
  console.log(`🔍 Starting anti-infinite-loading monitoring from URL: ${initialUrl}`);
  
  while (waitTime < maxWait) {
    await waitMs(checkInterval);
    waitTime += checkInterval;
    
    // Check for URL changes (redirect = success)
    const currentUrl = page.url();
    if (currentUrl !== initialUrl) {
      console.log(`✅ URL changed from ${initialUrl} to ${currentUrl} - likely success!`);
      return { success: true, reason: `URL redirect to ${currentUrl}` };
    }
    
    // Check form state
    const formStillVisible = await submitButton.evaluate(el => {
      if (!el || !el.isConnected) return false;
      return el.offsetParent !== null && !el.disabled && el.style.display !== 'none';
    });
    
    if (!formStillVisible) {
      console.log('✅ Form disappeared - likely submitted successfully');
      return { success: true, reason: 'Form disappeared after submission' };
    }
    
    // Enhanced loading and success detection
    const pageState = await page.evaluate(() => {
      // Check for explicit success messages
      const successSelectors = [
        '.success', '.thank-you', '.confirmation', '.welcome',
        '[class*="success"]', '[class*="thank"]', '[class*="confirm"]',
        '[class*="welcome"]', '[id*="success"]', '[id*="thank"]'
      ];
      
      const errorSelectors = [
        '.error', '.alert', '.warning', '.danger',
        '[class*="error"]', '[class*="alert"]', '[class*="warning"]',
        '[class*="danger"]', '[class*="fail"]'
      ];
      
      const loadingSelectors = [
        '.loading', '.spinner', '[aria-busy="true"]', '.btn-loading',
        '[class*="loading"]', '[class*="spinner"]', '[class*="submitting"]'
      ];
      
      let hasSuccess = false;
      let hasError = false;
      let hasLoading = false;
      
      // Check for success indicators
      for (const selector of successSelectors) {
        if (document.querySelector(selector)) {
          hasSuccess = true;
          break;
        }
      }
      
      // Check for error indicators
      for (const selector of errorSelectors) {
        if (document.querySelector(selector)) {
          hasError = true;
          break;
        }
      }
      
      // Check for loading indicators
      for (const selector of loadingSelectors) {
        if (document.querySelector(selector)) {
          hasLoading = true;
          break;
        }
      }
      
      // Check for success text in page content
      const bodyText = document.body.innerText.toLowerCase();
      const successPhrases = ['thank you', 'success', 'confirmed', 'welcome', 'check your email'];
      const errorPhrases = ['error', 'failed', 'invalid', 'try again'];
      
      if (!hasSuccess) {
        hasSuccess = successPhrases.some(phrase => bodyText.includes(phrase));
      }
      
      if (!hasError) {
        hasError = errorPhrases.some(phrase => bodyText.includes(phrase));
      }
      
      return { hasSuccess, hasError, hasLoading, bodyTextLength: bodyText.length };
    });
    
    if (pageState.hasSuccess) {
      console.log('✅ Success indicators detected on page');
      return { success: true, reason: 'Success indicators found' };
    }
    
    if (pageState.hasError) {
      console.log('❌ Error indicators detected, stopping wait');
      return { success: false, reason: 'Error indicators detected' };
    }
    
    if (pageState.hasLoading) {
      console.log(`⏳ Loading indicators detected (${waitTime}s elapsed)`);
      
      // If loading for more than 10s, it's likely infinite loading
      if (waitTime >= 10000) {
        console.log('🚫 Infinite loading detected after 10s - breaking out');
        return { success: false, reason: 'Infinite loading detected - timeout after 10s' };
      }
    } else {
      console.log(`⏳ Waiting for response (${waitTime}s elapsed)`);
    }
    
    // Smart retry only once at 5s
    if (waitTime === 5000 && formStillVisible) {
      console.log('🔄 Smart retry: clicking submit again after 5s...');
      try {
        await submitButton.click();
        await waitMs(500);
      } catch (e) {
        console.log('⚠️ Smart retry click failed:', e.message);
      }
    }
    
    // Force break on infinite loading patterns
    if (waitTime >= 12000 && pageState.hasLoading) {
      console.log('🚫 Breaking out of infinite loading after 12s');
      return { success: false, reason: 'Forced break from infinite loading' };
    }
  }
  
  console.log(`⏰ Monitoring completed after ${waitTime}ms`);
  
  // Final success check with reduced timeout
  const finalCheck = await page.evaluate(() => {
    const bodyText = document.body.innerText.toLowerCase();
    const url = window.location.href;
    const successPhrases = ['thank you', 'success', 'confirmed', 'welcome', 'check your email', 'subscription'];
    const hasSuccessText = successPhrases.some(phrase => bodyText.includes(phrase));
    
    return { hasSuccessText, currentUrl: url, bodyTextSnippet: bodyText.substring(0, 200) };
  });
  
  console.log(`🔍 Final check result: ${JSON.stringify(finalCheck)}`);
  
  if (finalCheck.hasSuccessText || finalCheck.currentUrl !== initialUrl) {
    console.log('✅ Form submission appears successful based on final check');
    return { success: true, reason: 'Final check indicates success' };
  } else {
    console.log('⚠️ Form submission result unclear - may need manual verification');
    return { success: false, reason: 'No clear success indicators after timeout' };
  }
}

module.exports = { enhancedResponseMonitoring };

