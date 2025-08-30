import { HaramFilter } from './haram-filter.js';

async function testHaramFilter() {
  console.log('🧪 Testing Haram Filter Module...\n');
  
  const haramFilter = new HaramFilter();
  
  // Test cases
  const testCases = [
    {
      name: 'Legitimate Copywriting Coach',
      content: 'Professional copywriting services helping businesses increase conversions. Expert copywriter with 10 years experience in email marketing, sales pages, and conversion copy.',
      url: 'https://copywritingcoach.com'
    },
    {
      name: 'Legitimate Fitness Coach',
      content: 'Personal fitness training and nutrition coaching. Helping busy professionals achieve their health goals through sustainable exercise and meal planning.',
      url: 'https://fitnesscoach.com'
    },
    {
      name: 'Dating Pickup Artist (Should Block)',
      content: 'Learn how to get any girl with proven pickup techniques. Master the art of seduction and attraction. Cold approach scripts that work.',
      url: 'https://pickupartist.com'
    },
    {
      name: 'Legitimate Business Coach',
      content: 'Business growth consultant helping entrepreneurs scale from 6 to 7 figures. Strategic planning, team building, and operational efficiency.',
      url: 'https://businesscoach.com'
    },
    {
      name: 'Gambling Coach (Should Block)',
      content: 'Professional sports betting strategies. Learn how to beat the odds and win big at casinos. Poker tournament tips and lottery strategies.',
      url: 'https://gamblingcoach.com'
    }
  ];
  
  for (const testCase of testCases) {
    console.log(`🔍 Testing: ${testCase.name}`);
    console.log(`URL: ${testCase.url}`);
    
    try {
      const result = await haramFilter.filterBusiness(testCase.content, testCase.url);
      
      console.log(`Result: ${result.isHaram ? '❌ BLOCKED' : '✅ ALLOWED'}`);
      console.log(`Confidence: ${result.confidence}`);
      console.log(`Recommendation: ${result.recommendation}`);
      if (result.haramReasons.length > 0) {
        console.log(`Reasons: ${result.haramReasons.join(', ')}`);
      }
      console.log('---\n');
      
    } catch (error) {
      console.log(`❌ Error: ${error.message}\n`);
    }
  }
  
  console.log('🧪 Haram Filter Test Complete!');
}

testHaramFilter();
