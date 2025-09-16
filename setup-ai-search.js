// setup-ai-search.js - Setup and test AI-powered search system
import fs from "fs";
import dotenv from "dotenv";

dotenv.config();

console.log('🔧 Setting up AI-Powered Search System');
console.log('=====================================');

// Check required environment variables
const requiredEnvVars = ['DEEPSEEK_API_KEY', 'SERPAPI_KEY'];
const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  console.log('❌ Missing required environment variables:');
  missingVars.forEach(varName => {
    console.log(`   - ${varName}`);
  });
  console.log('\nPlease add these to your .env file');
  process.exit(1);
}

console.log('✅ All required environment variables found');

// Create necessary files if they don't exist
const filesToCreate = [
  'used-queries.txt',
  'leads.txt',
  'skipped-leads.txt'
];

filesToCreate.forEach(file => {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, '');
    console.log(`📝 Created ${file}`);
  } else {
    console.log(`✅ ${file} already exists`);
  }
});

// Test AI query generation
console.log('\n🤖 Testing AI query generation...');
import('./search-ai.js').then(() => {
  console.log('✅ AI search system is ready!');
  console.log('\n📋 Usage:');
  console.log('   node search-ai.js          - Run once');
  console.log('   node run-continuous-search.js - Run continuously');
  console.log('   node phase2.cjs            - Qualify leads');
}).catch(error => {
  console.log('❌ Error testing AI search system:', error.message);
});
