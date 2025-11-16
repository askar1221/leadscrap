/**
 * Pattern Library for Form Processing
 * 
 * Each pattern defines a specific workflow for handling different types of opt-in forms.
 * Patterns are tried in order until one succeeds.
 */

const patterns = [
    {
        id: 'two-page-popup',
        name: 'Two-Page Popup Pattern (Sean Ferres style)',
        description: 'Button on main page navigates to new page, then another button opens popup',
        
        // Detection: How to know if this pattern applies
        detection: {
            // Keywords in URL or page content that suggest this pattern
            urlPatterns: [/seanferres/, /cheat-sheet/, /download.*guide/i],
            // Indicators that suggest a multi-step process
            indicators: [
                'button leads to new page',
                'second page has popup trigger',
                'popup contains form'
            ]
        },
        
        // Execution steps
        steps: [
            {
                step: 1,
                action: 'findButton',
                description: 'Find first opt-in button on landing page',
                aiPrompt: 'Find button that leads to a lead magnet or free resource download',
                keywords: ['Download', 'Free Gift', 'Get Access', 'Sign Up'],
                expectedResult: 'button_found'
            },
            {
                step: 2,
                action: 'click',
                description: 'Click first button',
                target: 'button_from_step_1',
                expectedResult: 'navigation'
            },
            {
                step: 3,
                action: 'waitForNavigation',
                description: 'Wait for new page to load',
                timeout: 5000,
                expectedResult: 'new_url'
            },
            {
                step: 4,
                action: 'findButton',
                description: 'Find second opt-in button on new page',
                aiPrompt: 'Find popup trigger button with classes like w-popup-trigger or javascript:void(0)',
                keywords: ['Download Now', 'Get Free', 'Access Now', 'Sign Up'],
                classPatterns: ['popup-trigger', 'w-popup-trigger'],
                hrefPatterns: ['javascript:void', '#'],
                expectedResult: 'button_found'
            },
            {
                step: 5,
                action: 'click',
                description: 'Click second button to open popup',
                target: 'button_from_step_4',
                expectedResult: 'popup_appears'
            },
            {
                step: 6,
                action: 'waitForPopup',
                description: 'Wait for popup to appear',
                timeout: 3000,
                expectedResult: 'popup_visible'
            },
            {
                step: 7,
                action: 'findFormFields',
                description: 'Find form fields in popup using AI',
                useAI: true,
                requiredFields: ['email'],
                optionalFields: ['name', 'phone'],
                expectedResult: 'fields_found'
            },
            {
                step: 8,
                action: 'fillForm',
                description: 'Fill all form fields with human-like typing',
                fields: ['email', 'name', 'phone'],
                typingSpeed: 'human-like',
                expectedResult: 'form_filled'
            },
            {
                step: 9,
                action: 'submit',
                description: 'Submit the form',
                method: 'click_submit_button',
                expectedResult: 'form_submitted'
            },
            {
                step: 10,
                action: 'verifySuccess',
                description: 'Verify form submission success',
                useAI: true,
                indicators: ['form_disappeared', 'success_message', 'thank_you_page'],
                expectedResult: 'success'
            }
        ],
        
        // Success criteria
        successIndicators: [
            'Form fields disappear',
            'Success message appears',
            'Thank you message visible',
            'Redirect to confirmation page'
        ],
        
        // Known sites using this pattern
        knownSites: [
            'seanferres.com'
        ],
        
        // Statistics
        stats: {
            successRate: 100,
            totalAttempts: 1,
            successfulAttempts: 1,
            lastSuccess: '2025-11-16T12:02:54.444Z'
        }
    },
    
    {
        id: 'direct-popup',
        name: 'Direct Popup Pattern',
        description: 'Single button on page opens popup immediately',
        
        detection: {
            urlPatterns: [],
            indicators: [
                'button has popup-trigger class',
                'button href is javascript:void or #',
                'popup appears without navigation'
            ]
        },
        
        steps: [
            {
                step: 1,
                action: 'findButton',
                description: 'Find popup trigger button',
                aiPrompt: 'Find button that opens a popup modal',
                keywords: ['Subscribe', 'Sign Up', 'Get Updates', 'Join'],
                classPatterns: ['popup', 'modal', 'trigger'],
                expectedResult: 'button_found'
            },
            {
                step: 2,
                action: 'click',
                description: 'Click button to open popup',
                target: 'button_from_step_1',
                expectedResult: 'popup_appears'
            },
            {
                step: 3,
                action: 'waitForPopup',
                description: 'Wait for popup to appear',
                timeout: 3000,
                expectedResult: 'popup_visible'
            },
            {
                step: 4,
                action: 'findFormFields',
                description: 'Find form fields in popup',
                useAI: true,
                requiredFields: ['email'],
                expectedResult: 'fields_found'
            },
            {
                step: 5,
                action: 'fillForm',
                description: 'Fill form fields',
                expectedResult: 'form_filled'
            },
            {
                step: 6,
                action: 'submit',
                description: 'Submit form',
                expectedResult: 'form_submitted'
            },
            {
                step: 7,
                action: 'verifySuccess',
                description: 'Verify success',
                useAI: true,
                expectedResult: 'success'
            }
        ],
        
        knownSites: [],
        
        stats: {
            successRate: 0,
            totalAttempts: 0,
            successfulAttempts: 0
        }
    },
    
    {
        id: 'visible-form',
        name: 'Visible Form Pattern',
        description: 'Form is already visible on page, no popup needed',
        
        detection: {
            urlPatterns: [],
            indicators: [
                'email input visible on page',
                'no popup trigger needed',
                'form tag exists with email input'
            ]
        },
        
        steps: [
            {
                step: 1,
                action: 'findFormFields',
                description: 'Find visible form fields on page',
                requiredFields: ['email'],
                expectedResult: 'fields_found'
            },
            {
                step: 2,
                action: 'fillForm',
                description: 'Fill form fields',
                expectedResult: 'form_filled'
            },
            {
                step: 3,
                action: 'submit',
                description: 'Submit form',
                expectedResult: 'form_submitted'
            },
            {
                step: 4,
                action: 'verifySuccess',
                description: 'Verify success',
                useAI: true,
                expectedResult: 'success'
            }
        ],
        
        knownSites: [],
        
        stats: {
            successRate: 0,
            totalAttempts: 0,
            successfulAttempts: 0
        }
    },
    
    {
        id: 'external-link',
        name: 'External Link Pattern (Greg Faxon style)',
        description: 'Button opens external form page in new tab (e.g., Drip, ConvertKit)',
        
        detection: {
            urlPatterns: [/getdrip\.com/, /convertkit\.com/, /mailchimp\.com/],
            indicators: [
                'button links to external domain',
                'form hosted on different platform',
                'opens in new tab/window'
            ]
        },
        
        steps: [
            {
                step: 1,
                action: 'findButton',
                description: 'Find button that links to external form',
                aiPrompt: 'Find subscribe button that links to external platform',
                keywords: ['Subscribe', 'Sign Up', 'Join'],
                expectedResult: 'button_found'
            },
            {
                step: 2,
                action: 'click',
                description: 'Click button (may open new tab)',
                target: 'button_from_step_1',
                handleNewTab: true,
                expectedResult: 'navigation_or_new_tab'
            },
            {
                step: 3,
                action: 'waitForPage',
                description: 'Wait for form page to load',
                timeout: 5000,
                expectedResult: 'page_loaded'
            },
            {
                step: 4,
                action: 'findFormFields',
                description: 'Find form fields on external page',
                useAI: true,
                requiredFields: ['email'],
                expectedResult: 'fields_found'
            },
            {
                step: 5,
                action: 'fillForm',
                description: 'Fill form',
                expectedResult: 'form_filled'
            },
            {
                step: 6,
                action: 'submit',
                description: 'Submit form',
                expectedResult: 'form_submitted'
            },
            {
                step: 7,
                action: 'verifySuccess',
                description: 'Verify success',
                useAI: true,
                expectedResult: 'success'
            }
        ],
        
        knownSites: [
            'gregfaxon.com'
        ],
        
        stats: {
            successRate: 100,
            totalAttempts: 1,
            successfulAttempts: 1,
            lastSuccess: '2025-11-16T12:43:44.213Z'
        }
    }
];

/**
 * Pattern matcher: determines which pattern(s) might apply to a given site
 */
function matchPatterns(url, pageContent) {
    const matches = [];
    
    for (const pattern of patterns) {
        let score = 0;
        
        // Check if URL matches known sites
        if (pattern.knownSites.some(site => url.includes(site))) {
            score += 100; // Exact match
        }
        
        // Check URL patterns
        for (const urlPattern of pattern.detection.urlPatterns) {
            if (urlPattern.test(url)) {
                score += 50;
            }
        }
        
        // Sort by success rate and score
        const finalScore = score + (pattern.stats.successRate * 0.1);
        
        if (score > 0 || pattern.stats.successRate > 50) {
            matches.push({
                pattern,
                score: finalScore,
                reason: score >= 100 ? 'known_site' : score >= 50 ? 'url_match' : 'high_success_rate'
            });
        }
    }
    
    // Sort by score (highest first)
    matches.sort((a, b) => b.score - a.score);
    
    return matches;
}

/**
 * Get pattern by ID
 */
function getPattern(patternId) {
    return patterns.find(p => p.id === patternId);
}

/**
 * Update pattern statistics
 */
function updatePatternStats(patternId, success) {
    const pattern = getPattern(patternId);
    if (pattern) {
        pattern.stats.totalAttempts++;
        if (success) {
            pattern.stats.successfulAttempts++;
            pattern.stats.lastSuccess = new Date().toISOString();
        }
        pattern.stats.successRate = Math.round(
            (pattern.stats.successfulAttempts / pattern.stats.totalAttempts) * 100
        );
    }
}

/**
 * Add a new site to a pattern's known sites
 */
function addKnownSite(patternId, url) {
    const pattern = getPattern(patternId);
    if (pattern) {
        const domain = new URL(url).hostname.replace('www.', '');
        if (!pattern.knownSites.includes(domain)) {
            pattern.knownSites.push(domain);
        }
    }
}

module.exports = {
    patterns,
    matchPatterns,
    getPattern,
    updatePatternStats,
    addKnownSite
};

