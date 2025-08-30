import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

export class LeadMagnetDetector {
  constructor() {
    this.deepseekApiKey = process.env.DEEPSEEK_API_KEY;
  }

  async extractLeadMagnet(page, url) {
    try {
      const pageData = await page.evaluate(() => {
        const title = document.title;
        const h1s = Array.from(document.querySelectorAll('h1')).map(h => h.textContent.trim());
        const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], .btn')).map(b => b.textContent.trim() || b.value || '');
        const leadElements = Array.from(document.querySelectorAll('[class*="lead"], [class*="magnet"], [class*="download"]')).map(el => el.textContent.trim());
        
        return { title, h1s, buttons, leadElements };
      });

      if (this.deepseekApiKey) {
        return await this.deepSeekAnalysis(pageData, url);
      } else {
        return this.basicAnalysis(pageData, url);
      }

    } catch (error) {
      console.log('❌ Lead magnet extraction failed:', error.message);
      return this.fallbackExtraction(url);
    }
  }

  async deepSeekAnalysis(pageData, url) {
    try {
      const prompt = `Extract lead magnet info from this website data for email personalization:

Title: ${pageData.title}
H1s: ${pageData.h1s.join(' | ')}
Buttons: ${pageData.buttons.join(' | ')}
Lead Elements: ${pageData.leadElements.join(' | ')}

Format as JSON:
{
  "leadMagnetName": "what they're offering",
  "leadMagnetType": "guide|ebook|course|masterclass",
  "targetAudience": "who this is for",
  "businessType": "type of coaching/business",
  "signupPageName": "page name"
}`;

      const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: 'Expert at extracting lead magnet information.' },
          { role: 'user', content: prompt }
        ],
        max_tokens: 600,
        temperature: 0.1
      }, {
        headers: {
          'Authorization': `Bearer ${this.deepseekApiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });

      let responseContent = response.data.choices[0].message.content;
      if (responseContent.includes('```json')) {
        responseContent = responseContent.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      }
      
      // Clean up any extra text before JSON
      const jsonStart = responseContent.indexOf('{');
      if (jsonStart > 0) {
        responseContent = responseContent.substring(jsonStart);
      }
      
      const analysis = JSON.parse(responseContent);
      
      return {
        leadMagnetName: analysis.leadMagnetName || 'Free Resource',
        leadMagnetType: analysis.leadMagnetType || 'guide',
        targetAudience: analysis.targetAudience || 'business owners',
        businessType: analysis.businessType || 'coaching',
        signupPageName: analysis.signupPageName || 'Signup Page',
        confidence: 'high',
        source: 'deepseek'
      };

    } catch (error) {
      console.log('❌ DeepSeek analysis failed, using basic extraction:', error.message);
      return this.basicAnalysis(pageData, url);
    }
  }

  basicAnalysis(pageData, url) {
    let leadMagnetName = 'Free Resource';
    let leadMagnetType = 'guide';
    
    if (pageData.title) {
      const titleLower = pageData.title.toLowerCase();
      if (titleLower.includes('masterclass')) {
        leadMagnetType = 'masterclass';
        leadMagnetName = pageData.title;
      } else if (titleLower.includes('guide')) {
        leadMagnetType = 'guide';
        leadMagnetName = pageData.title;
      }
    }

    if (pageData.h1s.length > 0) {
      const h1 = pageData.h1s[0];
      if (h1.includes('Masterclass') || h1.includes('Guide')) {
        leadMagnetName = h1;
      }
    }

    return {
      leadMagnetName,
      leadMagnetType,
      targetAudience: 'business owners',
      businessType: 'coaching',
      signupPageName: 'Signup Page',
      confidence: 'low',
      source: 'basic'
    };
  }

  fallbackExtraction(url) {
    const urlPath = new URL(url).pathname;
    const pathParts = urlPath.split('/').filter(Boolean);
    
    let leadMagnetName = 'Free Resource';
    let leadMagnetType = 'guide';
    
    if (pathParts.length > 0) {
      const lastPart = pathParts[pathParts.length - 1];
      if (lastPart.includes('masterclass')) {
        leadMagnetType = 'masterclass';
        leadMagnetName = lastPart.replace(/-/g, ' ').replace(/_/g, ' ');
      }
    }

    return {
      leadMagnetName,
      leadMagnetType,
      targetAudience: 'business owners',
      businessType: 'coaching',
      signupPageName: 'Signup Page',
      confidence: 'very_low',
      source: 'fallback'
    };
  }

  generatePersonalizedFirstLine(leadMagnetInfo) {
    const { leadMagnetName, targetAudience, signupPageName } = leadMagnetInfo;
    
    if (leadMagnetName && leadMagnetName !== 'Free Resource') {
      return `I came across your opt-in after downloading your ${leadMagnetName} (which was great btw, thanks!)`;
    } else if (targetAudience && targetAudience !== 'business owners') {
      return `I opted into your ${targetAudience} community`;
    } else if (signupPageName && signupPageName !== 'Signup Page') {
      return `I opted into your email list through the ${signupPageName} page`;
    } else {
      return `I opted into your email list`;
    }
  }

  generatePersonalizedX(businessType, targetAudience) {
    if (!businessType || !targetAudience) {
      return 'I know you\'re busy running your business';
    }

    const businessTypeLower = businessType.toLowerCase();
    
    if (businessTypeLower.includes('copywriting')) {
      return 'I know you\'re busy helping copywriters land high-ticket clients';
    } else if (businessTypeLower.includes('fitness') || businessTypeLower.includes('yoga')) {
      return 'I know you\'re busy teaching people to improve their health and wellness';
    } else if (businessTypeLower.includes('business') || businessTypeLower.includes('entrepreneur')) {
      return 'I know you\'re busy helping entrepreneurs scale their businesses';
    } else if (businessTypeLower.includes('marketing') || businessTypeLower.includes('sales')) {
      return 'I know you\'re busy helping businesses grow their revenue';
    }

    return `I know you're busy helping ${targetAudience} with ${businessType}`;
  }
}

export default LeadMagnetDetector;
