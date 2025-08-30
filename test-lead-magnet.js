import { LeadMagnetDetector } from './lead-magnet-detector.js';

async function testLeadMagnetDetector() {
  console.log('🧪 Testing Lead Magnet Detector Module...\n');
  
  const detector = new LeadMagnetDetector();
  
  // Test cases
  const testCases = [
    {
      name: 'Yoga Masterclass',
      title: 'Free 5-Day Yoga Challenge - Transform Your Practice',
      h1s: ['Join Our 5-Day Yoga Challenge', 'Transform Your Yoga Practice'],
      buttons: ['Get Your Free Challenge', 'Start My 5-Day Journey'],
      leadElements: ['Free 5-Day Yoga Challenge', 'Transform Your Practice']
    },
    {
      name: 'Copywriting Guide',
      title: 'The Ultimate Copywriting Guide - Download Free',
      h1s: ['Write Copy That Converts', 'Download Your Free Guide'],
      buttons: ['Download Now', 'Get My Free Guide'],
      leadElements: ['Free Copywriting Guide', 'Ultimate Guide']
    },
    {
      name: 'Business Course',
      title: 'Scale Your Business - Free Masterclass',
      h1s: ['Scale Your Business to 7 Figures', 'Free Business Masterclass'],
      buttons: ['Join Masterclass', 'Reserve My Spot'],
      leadElements: ['Free Masterclass', 'Business Scaling']
    }
  ];
  
  for (const testCase of testCases) {
    console.log(`🔍 Testing: ${testCase.name}`);
    
    try {
      const pageData = {
        title: testCase.title,
        h1s: testCase.h1s,
        buttons: testCase.buttons,
        leadElements: testCase.leadElements
      };
      
      const result = await detector.deepSeekAnalysis(pageData, 'https://test.com');
      
      console.log(`Lead Magnet: ${result.leadMagnetName}`);
      console.log(`Type: ${result.leadMagnetType}`);
      console.log(`Target Audience: ${result.targetAudience}`);
      console.log(`Business Type: ${result.businessType}`);
      console.log(`Confidence: ${result.confidence}`);
      console.log('---\n');
      
    } catch (error) {
      console.log(`❌ Error: ${error.message}\n`);
    }
  }
  
  console.log('🧪 Lead Magnet Detector Test Complete!');
}

testLeadMagnetDetector();
