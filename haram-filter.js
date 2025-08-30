import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

// Conservative haram filtering - only blocks obvious cases
const HARAM_KEYWORDS = {
  adult: ['onlyfans', 'porn', 'adult content', 'adult entertainment'],
  dating: ['pickup artist', 'pua', 'how to get any girl', 'seduction techniques'],
  gambling: ['casino', 'sports betting', 'lottery', 'gambling'],
  scams: ['get rich quick', 'make money fast', 'pyramid scheme', 'mlm']
};

// Legitimate business keywords (always allowed)
const LEGITIMATE_KEYWORDS = [
  'copywriting', 'business coach', 'entrepreneur', 'fitness', 'marketing',
  'technology', 'ai', 'software', 'education', 'training'
];

export class HaramFilter {
  constructor() {
    this.deepseekApiKey = process.env.DEEPSEEK_API_KEY;
  }

  async quickScan(websiteContent) {
    const content = websiteContent.toLowerCase();
    let haramScore = 0;
    let haramReasons = [];

    // Check for haram keywords
    for (const [category, keywords] of Object.entries(HARAM_KEYWORDS)) {
      for (const keyword of keywords) {
        if (content.includes(keyword)) {
          haramScore += 1;
          haramReasons.push(`${category}: "${keyword}"`);
        }
      }
    }

    // Conservative scoring - only block if very sure
    const confidence = haramScore >= 3 ? 'high' : haramScore >= 1 ? 'medium' : 'low';
    
    return {
      isHaram: haramScore >= 3,
      confidence,
      haramScore,
      haramReasons,
      recommendation: haramScore >= 3 ? 'block' : 'review'
    };
  }

  async deepSeekAnalysis(websiteContent, url) {
    if (!this.deepseekApiKey) {
      return this.quickScan(websiteContent);
    }

    try {
      const prompt = `Analyze this website for business ethics. Only block obvious haram: dating manipulation, adult content, gambling, scams. Allow legitimate coaching businesses. Format as JSON with recommendation (recommend|block|review), confidence, and reason.`;

      const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: 'Expert business analyst for ethical business practices. Be conservative - only block obvious haram.' },
          { role: 'user', content: `${prompt}\n\nWebsite: ${websiteContent.substring(0, 2000)}\nURL: ${url}` }
        ],
        max_tokens: 800,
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
      
      const aiAnalysis = JSON.parse(responseContent);
      
      return {
        isHaram: aiAnalysis.recommendation === 'block',
        confidence: aiAnalysis.confidence || 'medium',
        haramScore: aiAnalysis.redFlags?.length || 0,
        haramReasons: aiAnalysis.redFlags || [],
        recommendation: aiAnalysis.recommendation,
        reason: aiAnalysis.reason,
        businessType: aiAnalysis.businessType,
        targetAudience: aiAnalysis.targetAudience
      };

    } catch (error) {
      console.log('❌ DeepSeek analysis failed, using basic filtering:', error.message);
      return this.quickScan(websiteContent);
    }
  }

  async filterBusiness(websiteContent, url) {
    console.log('🔍 Analyzing business for haram content...');
    
    // ALWAYS use DeepSeek AI analysis for maximum reliability
    console.log('🤖 Using DeepSeek AI analysis for reliable detection...');
    const aiResult = await this.deepSeekAnalysis(websiteContent, url);
    
    // Keep quick scan for fallback only if AI fails
    if (!aiResult || aiResult.error) {
      console.log('🔄 AI analysis failed, falling back to quick scan...');
      const quickResult = await this.quickScan(websiteContent);
      return { ...quickResult, aiAnalysisFailed: true };
    }
    
    return { ...aiResult, aiAnalysisUsed: true };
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

export default HaramFilter;
