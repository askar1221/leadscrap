import { LoomAssigner } from './loom-assigner.js';

async function testLoomAssigner() {
  console.log('🧪 Testing Loom Assignment System...\n');
  
  const loomAssigner = new LoomAssigner();
  
  // Mock email analysis results
  const mockEmailAnalysis = {
    'copywritingcoach.com': {
      status: 'NO_WELCOME_SEQUENCE',
      leadMagnet: 'Copywriting Guide',
      businessType: 'copywriting coaching'
    },
    'fitnesscoach.com': {
      status: 'WEAK_WELCOME_SEQUENCE',
      leadMagnet: 'Fitness Challenge',
      businessType: 'fitness coaching'
    },
    'businesscoach.com': {
      status: 'IN_SPAM',
      leadMagnet: 'Business Masterclass',
      businessType: 'business coaching'
    },
    'goodcoach.com': {
      status: 'GOOD_WELCOME_SEQUENCE',
      leadMagnet: 'Success Guide',
      businessType: 'life coaching'
    }
  };
  
  console.log('📊 Mock Email Analysis Data:');
  Object.entries(mockEmailAnalysis).forEach(([domain, data]) => {
    console.log(`  • ${domain}: ${data.status} (${data.businessType})`);
  });
  console.log('');
  
  // Test Loom assignment
  console.log('📹 Generating Loom Assignments...');
  const assignments = await loomAssigner.assignLooms(mockEmailAnalysis);
  
  console.log('\n📋 Loom Assignment Results:');
  console.log(`  • No Welcome Sequence: ${assignments.noWelcomeSequence.length} domains`);
  console.log(`  • Weak Welcome Sequence: ${assignments.weakWelcomeSequence.length} domains`);
  console.log(`  • Spam Issues: ${assignments.spamIssues.length} domains`);
  console.log(`  • No Loom Needed: ${assignments.noLoomNeeded.length} domains`);
  
  console.log('\n🎯 Detailed Assignments:');
  
  if (assignments.noWelcomeSequence.length > 0) {
    console.log('\n🚨 NO WELCOME SEQUENCE:');
    assignments.noWelcomeSequence.forEach(item => {
      console.log(`  • ${item.domain} - ${item.leadMagnet}`);
    });
  }
  
  if (assignments.weakWelcomeSequence.length > 0) {
    console.log('\n⚠️ WEAK WELCOME SEQUENCE:');
    assignments.weakWelcomeSequence.forEach(item => {
      console.log(`  • ${item.domain} - ${item.leadMagnet}`);
    });
  }
  
  if (assignments.spamIssues.length > 0) {
    console.log('\n📧 SPAM ISSUES:');
    assignments.spamIssues.forEach(item => {
      console.log(`  • ${item.domain} - ${item.leadMagnet}`);
    });
  }
  
  // Test Loom instructions
  console.log('\n📝 Loom Creation Instructions:');
  const instructions = loomAssigner.generateLoomInstructions(assignments);
  instructions.forEach(instruction => {
    console.log(`\n${instruction.type}:`);
    console.log(`  • Count: ${instruction.count} domains`);
    console.log(`  • Template: ${instruction.template.title}`);
    console.log(`  • Duration: ${instruction.template.duration}`);
    console.log(`  • Domains: ${instruction.domains.join(', ')}`);
  });
  
  console.log('\n🧪 Loom Assignment Test Complete!');
}

testLoomAssigner();
