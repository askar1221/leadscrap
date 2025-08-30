// phase3-test.js
// Test version of Phase 3 that can run without Gmail API credentials

import fs from "fs/promises";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Test configuration
const TEST_URLS = [
  { url: 'https://mywifequitherjob.com', title: 'Financial Freedom Course' },
  { url: 'https://paveyourway.com', title: 'Business Growth Guide' },
  { url: 'https://buildonyoutube.com', title: 'YouTube Success Blueprint' },
  { url: 'https://ninetyfourmarketing.com', title: 'Marketing Strategy Guide' }
];

// Simulate email analysis results
const mockEmailAnalysis = {
  'mywifequitherjob.com': {
    status: 'weak welcome sequence',
    emailsReceived: 36,
    spamDetected: 0,
    welcomeSequence: 'Yes (Weak)',
    founder: 'Steve',
    analysis: 'Multiple emails sent but sequence lacks personalization and conversion focus'
  },
  'paveyourway.com': {
    status: 'good welcome sequence',
    emailsReceived: 15,
    spamDetected: 0,
    welcomeSequence: 'Yes (Good)',
    founder: 'Not found',
    analysis: 'Strong welcome sequence with clear value proposition and call-to-action'
  },
  'buildonyoutube.com': {
    status: 'no welcome sequence',
    emailsReceived: 3,
    spamDetected: 0,
    welcomeSequence: 'No',
    founder: 'Not found',
    analysis: 'Limited email communication, missing opportunity for engagement'
  },
  'ninetyfourmarketing.com': {
    status: 'in spam',
    emailsReceived: 8,
    spamDetected: 8,
    welcomeSequence: 'Yes (Good)',
    founder: 'Not found',
    analysis: 'Good content but deliverability issues - emails landing in spam'
  }
};

// Personalization templates
const PERSONALIZATION_TEMPLATES = {
  'in spam': {
    subject: "Quick question about your email deliverability",
    opening: "Hey {founder}, I just signed up for your {leadMagnet} and noticed something important...",
    pitch: "Your emails are landing in spam folders, which means you're losing potential customers. I can help fix this.",
    service: "Email deliverability optimization service"
  },
  'weak welcome sequence': {
    subject: "Your tribe-building sequence could be converting 3x better",
    opening: "Hey {founder}, I just went through your {leadMagnet} tribe-building sequence and had some thoughts...",
    pitch: "Your tribe-building sequence is good but could be much more effective at converting subscribers to customers.",
    service: "$497 tribe-building sequence improvement service"
  },
  'no welcome sequence': {
    subject: "Missing opportunity: You need a tribe-building sequence",
    opening: "Hey {founder}, I signed up for your {leadMagnet} and noticed you're missing a key piece...",
    pitch: "You're collecting emails but not nurturing them. A proper tribe-building sequence could double your conversions.",
    service: "Tribe-building sequence creation service"
  },
  'good welcome sequence': {
    subject: "Your welcome sequence is impressive - quick question",
    opening: "Hey {founder}, I just went through your {leadMagnet} and was blown away by your welcome sequence...",
    pitch: "Your sequence is already converting well. I'd love to learn more about your process and see if there are any optimization opportunities.",
    service: "Sequence optimization consultation"
  }
};

async function analyzeTestData() {
  console.log('🧪 Phase 3 Test Mode - Analyzing Mock Email Data\n');
  
  const results = [];
  
  for (const testUrl of TEST_URLS) {
    const domain = new URL(testUrl.url).hostname;
    const emailData = mockEmailAnalysis[domain];
    
    if (emailData) {
      console.log(`📧 Analyzing: ${domain}`);
      console.log(`   Status: ${emailData.status}`);
      console.log(`   Emails: ${emailData.emailsReceived} received, ${emailData.spamDetected} in spam`);
      console.log(`   Welcome Sequence: ${emailData.welcomeSequence}`);
      console.log(`   Founder: ${emailData.founder}`);
      console.log(`   Analysis: ${emailData.analysis}\n`);
      
      results.push({
        domain,
        url: testUrl.url,
        leadMagnet: testUrl.title,
        ...emailData
      });
    }
  }
  
  return results;
}

function generatePersonalizedOutreach(domain, status, founder, leadMagnet) {
  const template = PERSONALIZATION_TEMPLATES[status];
  if (!template) return null;
  
  const founderName = founder === 'Not found' ? 'there' : founder;
  
  return {
    subject: template.subject,
    opening: template.opening.replace('{founder}', founderName).replace('{leadMagnet}', leadMagnet),
    pitch: template.pitch,
    service: template.service
  };
}

async function generateOutreachTemplates(results) {
  console.log('📝 Generating Personalized Outreach Templates\n');
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outreachFiles = {
    spamIssues: [],
    weakSequences: [],
    noSequences: [],
    goodSequences: []
  };
  
  for (const result of results) {
    const outreach = generatePersonalizedOutreach(
      result.domain, 
      result.status, 
      result.founder, 
      result.leadMagnet
    );
    
    if (outreach) {
      const outreachEntry = {
        domain: result.domain,
        founder: result.founder,
        leadMagnet: result.leadMagnet,
        subject: outreach.subject,
        opening: outreach.opening,
        pitch: outreach.pitch,
        service: outreach.service
      };
      
      // Categorize by status
      switch (result.status) {
        case 'in spam':
          outreachFiles.spamIssues.push(outreachEntry);
          break;
        case 'weak welcome sequence':
          outreachFiles.weakSequences.push(outreachEntry);
          break;
        case 'no welcome sequence':
          outreachFiles.noSequences.push(outreachEntry);
          break;
        case 'good welcome sequence':
          outreachFiles.goodSequences.push(outreachEntry);
          break;
      }
    }
  }
  
  // Generate categorized outreach files
  for (const [category, entries] of Object.entries(outreachFiles)) {
    if (entries.length > 0) {
      const filename = `test-outreach-${category}-${timestamp}.txt`;
      let content = `# ${category.toUpperCase().replace(/([A-Z])/g, ' $1').trim()} OUTREACH TEMPLATES\n\n`;
      
      entries.forEach((entry, index) => {
        content += `## ${index + 1}. ${entry.domain} (${entry.founder})\n`;
        content += `**Lead Magnet:** ${entry.leadMagnet}\n`;
        content += `**Subject:** ${entry.subject}\n`;
        content += `**Opening:** ${entry.opening}\n`;
        content += `**Pitch:** ${entry.pitch}\n`;
        content += `**Service:** ${entry.service}\n\n`;
        content += `---\n\n`;
      });
      
      await fs.writeFile(filename, content);
      console.log(`📧 Generated: ${filename} (${entries.length} templates)`);
    }
  }
  
  // Generate master test file
  const masterContent = `# PHASE 3 TEST RESULTS - ${new Date().toLocaleDateString()}\n\n`;
  let masterText = masterContent;
  
  for (const [category, entries] of Object.entries(outreachFiles)) {
    if (entries.length > 0) {
      masterText += `## ${category.toUpperCase().replace(/([A-Z])/g, ' $1').trim()} (${entries.length})\n\n`;
      entries.forEach(entry => {
        masterText += `### ${entry.domain}\n`;
        masterText += `**Founder:** ${entry.founder}\n`;
        masterText += `**Lead Magnet:** ${entry.leadMagnet}\n`;
        masterText += `**Subject:** ${entry.subject}\n`;
        masterText += `**Opening:** ${entry.opening}\n`;
        masterText += `**Pitch:** ${entry.pitch}\n`;
        masterText += `**Service:** ${entry.service}\n\n`;
      });
    }
  }
  
  await fs.writeFile(`test-master-outreach-${timestamp}.txt`, masterText);
  console.log(`📧 Generated: test-master-outreach-${timestamp}.txt`);
  
  return outreachFiles;
}

async function runPhase3Test() {
  try {
    console.log('🚀 Starting Phase 3 Test Mode...\n');
    
    // Analyze test data
    const results = await analyzeTestData();
    
    // Generate outreach templates
    const outreachFiles = await generateOutreachTemplates(results);
    
    // Summary
    console.log('\n📊 Test Summary:');
    console.log(`   Total domains analyzed: ${results.length}`);
    console.log(`   Spam issues: ${outreachFiles.spamIssues.length}`);
    console.log(`   Weak sequences: ${outreachFiles.weakSequences.length}`);
    console.log(`   No sequences: ${outreachFiles.noSequences.length}`);
    console.log(`   Good sequences: ${outreachFiles.goodSequences.length}`);
    
    console.log('\n✅ Phase 3 test completed successfully!');
    console.log('📁 Check the generated outreach template files above.');
    
  } catch (error) {
    console.error('❌ Error running Phase 3 test:', error.message);
  }
}

// Run the test
if (import.meta.url === `file://${process.argv[1]}`) {
  runPhase3Test();
}

export { runPhase3Test, analyzeTestData, generateOutreachTemplates };

