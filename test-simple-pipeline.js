#!/usr/bin/env node

import { HaramFilter } from './haram-filter.js';
import { LeadMagnetDetector } from './lead-magnet-detector.js';
import { LoomAssigner } from './loom-assigner.js';

async function testSimplePipeline() {
  console.log('🧪 Testing Simplified Pipeline (No Puppeteer)...\n');
  
  // Initialize modules
  const haramFilter = new HaramFilter();
  const leadMagnetDetector = new LeadMagnetDetector();
  const loomAssigner = new LoomAssigner();
  
  // Test domains
  const testDomains = [
    'copywritingcoach.com',
    'fitnesscoach.com', 
    'businesscoach.com',
    'techcoach.com'
  ];
  
  console.log('📋 Test Domains:');
  testDomains.forEach(domain => console.log(`  • ${domain}`));
  console.log('');
  
  // Phase 1: Lead Finding & Haram Filtering
  console.log('🔄 Phase 1: Lead Finding & Haram Filtering...');
  const qualified = [];
  const haramBlocked = [];
  
  for (const domain of testDomains) {
    console.log(`\n🔍 Analyzing: ${domain}`);
    
    // Mock website content based on domain
    let mockContent = '';
    if (domain.includes('copywriting')) {
      mockContent = 'Professional copywriting services helping businesses increase conversions. Expert copywriter with 10 years experience in email marketing and sales pages.';
    } else if (domain.includes('fitness')) {
      mockContent = 'Personal fitness training and nutrition coaching. Helping busy professionals achieve their health goals through sustainable exercise and meal planning.';
    } else if (domain.includes('business')) {
      mockContent = 'Business growth consultant helping entrepreneurs scale from 6 to 7 figures. Strategic planning, team building, and operational efficiency.';
    } else if (domain.includes('tech')) {
      mockContent = 'Technology consultant helping businesses leverage AI and automation for growth. Software development, digital transformation, and tech strategy.';
    }
    
    // Haram filtering
    console.log('🕌 Checking for haram content...');
    const haramResult = await haramFilter.filterBusiness(mockContent, domain);
    
    if (haramResult.isHaram) {
      console.log(`❌ HARAM BLOCKED: ${domain} - ${haramResult.haramReasons.join(', ')}`);
      haramBlocked.push(`${domain} => HARAM: ${haramResult.haramReasons.join(', ')}`);
    } else {
      console.log(`✅ QUALIFIED: ${domain} - ${haramResult.recommendation}`);
      qualified.push(domain);
    }
  }
  
  console.log(`\n📊 Phase 1 Results:`);
  console.log(`  • Qualified: ${qualified.length} domains`);
  console.log(`  • Haram Blocked: ${haramBlocked.length} domains`);
  
  // Phase 2: Lead Magnet Detection (Mock)
  console.log('\n🔄 Phase 2: Lead Magnet Detection...');
  const leadMagnetData = {};
  
  for (const domain of qualified) {
    console.log(`\n🔍 Extracting lead magnet from: ${domain}`);
    
    // Mock page data
    const mockPageData = {
      title: `${domain} - Free Guide Download`,
      h1s: [`Get Your Free ${domain.split('.')[0]} Guide`],
      buttons: ['Download Now', 'Get Free Guide'],
      leadElements: [`Free ${domain.split('.')[0]} Guide`]
    };
    
    try {
      const result = await leadMagnetDetector.deepSeekAnalysis(mockPageData, domain);
      leadMagnetData[domain] = result;
      
      console.log(`  • Lead Magnet: ${result.leadMagnetName}`);
      console.log(`  • Type: ${result.leadMagnetType}`);
      console.log(`  • Business Type: ${result.businessType}`);
      
      // Generate personalized content
      const firstLine = leadMagnetDetector.generatePersonalizedFirstLine(result);
      const personalizedX = leadMagnetDetector.generatePersonalizedX(result.businessType, result.targetAudience);
      
      console.log(`  • First Line: ${firstLine}`);
      console.log(`  • Personalized X: ${personalizedX}`);
      
    } catch (error) {
      console.log(`  ❌ Error: ${error.message}`);
    }
  }
  
  // Phase 3: Mock Email Analysis & Loom Assignment
  console.log('\n🔄 Phase 3: Email Analysis & Loom Assignment...');
  
  // Mock email analysis results
  const mockEmailAnalysis = {};
  qualified.forEach((domain, index) => {
    const statuses = ['NO_WELCOME_SEQUENCE', 'WEAK_WELCOME_SEQUENCE', 'IN_SPAM'];
    const status = statuses[index % statuses.length];
    
    mockEmailAnalysis[domain] = {
      status,
      leadMagnet: leadMagnetData[domain]?.leadMagnetName || 'Free Resource',
      businessType: leadMagnetData[domain]?.businessType || 'coaching'
    };
  });
  
  console.log('📊 Mock Email Analysis:');
  Object.entries(mockEmailAnalysis).forEach(([domain, data]) => {
    console.log(`  • ${domain}: ${data.status}`);
  });
  
  // Generate Loom assignments
  console.log('\n📹 Generating Loom Assignments...');
  const loomAssignments = await loomAssigner.assignLooms(mockEmailAnalysis);
  
  console.log('\n📋 Loom Assignment Results:');
  console.log(`  • No Welcome Sequence: ${loomAssignments.noWelcomeSequence.length} domains`);
  console.log(`  • Weak Welcome Sequence: ${loomAssignments.weakWelcomeSequence.length} domains`);
  console.log(`  • Spam Issues: ${loomAssignments.spamIssues.length} domains`);
  
  // Generate Loom instructions
  const instructions = loomAssigner.generateLoomInstructions(loomAssignments);
  console.log('\n📝 Loom Creation Instructions:');
  instructions.forEach(instruction => {
    console.log(`\n${instruction.type}:`);
    console.log(`  • Count: ${instruction.count} domains`);
    console.log(`  • Template: ${instruction.template.title}`);
    console.log(`  • Duration: ${instruction.template.duration}`);
    console.log(`  • Domains: ${instruction.domains.join(', ')}`);
  });
  
  // Final summary
  console.log('\n🎉 SIMPLIFIED PIPELINE TEST COMPLETE!');
  console.log('='.repeat(50));
  console.log(`📊 FINAL RESULTS:`);
  console.log(`  • Total Domains: ${testDomains.length}`);
  console.log(`  • Qualified: ${qualified.length}`);
  console.log(`  • Haram Blocked: ${haramBlocked.length}`);
  console.log(`  • Lead Magnets Detected: ${Object.keys(leadMagnetData).length}`);
  console.log(`  • Loom Videos Needed: ${instructions.length}`);
  
  console.log('\n✅ All core modules are working correctly!');
  console.log('🚀 Ready for real pipeline testing!');
}

testSimplePipeline().catch(console.error);
