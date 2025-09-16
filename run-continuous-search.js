// run-continuous-search.js - Continuous AI-powered lead discovery
import { spawn } from 'child_process';
import fs from 'fs';

console.log('🔄 Starting Continuous AI-Powered Lead Discovery');
console.log('===============================================');
console.log('This will run search-ai.js every 30 minutes');
console.log('Press Ctrl+C to stop');
console.log('');

let runCount = 0;
let totalLeadsFound = 0;

function runSearch() {
  runCount++;
  console.log(`\n🚀 Run #${runCount} - ${new Date().toLocaleString()}`);
  console.log('=====================================');
  
  const searchProcess = spawn('node', ['search-ai.js'], {
    stdio: 'inherit'
  });
  
  searchProcess.on('close', (code) => {
    if (code === 0) {
      console.log(`✅ Search run #${runCount} completed successfully`);
      
      // Count new leads found
      if (fs.existsSync('leads.txt')) {
        const leads = fs.readFileSync('leads.txt', 'utf8').split('\n').filter(line => line.trim());
        const newLeads = leads.length;
        totalLeadsFound += newLeads;
        console.log(`📊 Found ${newLeads} new leads (Total: ${totalLeadsFound})`);
      }
      
      console.log(`⏰ Next run in 30 minutes...`);
    } else {
      console.log(`❌ Search run #${runCount} failed with code ${code}`);
      console.log(`⏰ Retrying in 5 minutes...`);
      setTimeout(runSearch, 5 * 60 * 1000); // Retry in 5 minutes
    }
  });
  
  searchProcess.on('error', (error) => {
    console.log(`❌ Error running search: ${error.message}`);
    console.log(`⏰ Retrying in 5 minutes...`);
    setTimeout(runSearch, 5 * 60 * 1000); // Retry in 5 minutes
  });
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n🛑 Stopping continuous search...');
  console.log(`📊 Total runs completed: ${runCount}`);
  console.log(`📊 Total leads found: ${totalLeadsFound}`);
  console.log('👋 Goodbye!');
  process.exit(0);
});

// Start the first run immediately
runSearch();

// Then run every 30 minutes
setInterval(runSearch, 30 * 60 * 1000); // 30 minutes
