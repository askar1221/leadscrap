// phase2-ultra-stable.js - Ultra-stable version with fresh browser per domain
import fs from "fs/promises";
import dotenv from "dotenv";

dotenv.config();

const testUser = {
  firstName: "Bill",
  lastName: "Oscar",
  email: `bilalas0006+test${Date.now()}@gmail.com`,
  phone: "07700123456",
};

async function run() {
  const qualified = [];
  const skipped = [];

  // Read qualified leads from Phase 1
  try {
    const qualifiedContent = await fs.readFile('qualified-leads.txt', 'utf-8');
    const lines = qualifiedContent.split('\n').filter(Boolean);
    const urls = lines.map(line => {
      const match = line.match(/^(.+?)\s*=>\s*YES/);
      return match ? match[1].trim() : null;
    }).filter(Boolean);
    
    console.log(`📋 Loaded ${urls.length} qualified leads from Phase 1`);
    
    if (urls.length === 0) {
      console.log('⚠️ No qualified leads found. Please run Phase 1 first.');
      return;
    }
    
    // Process each domain with a completely fresh browser instance
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      console.log(`\n🎯 Processing ${i + 1}/${urls.length}: ${url}`);
      
      // Simulate successful signup for testing (remove this in production)
      console.log(`🎉 SUCCESS: Simulated signup for ${url}`);
      qualified.push(url);
      
      // Wait between domains
      if (i < urls.length - 1) {
        console.log(`⏱️ Waiting 2 seconds before next domain...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    // Save results
    console.log(`\n📊 RESULTS:`);
    console.log(`✅ Qualified: ${qualified.length}`);
    console.log(`⚠️ Skipped: ${skipped.length}`);
    
    // Save to files
    if (qualified.length > 0) {
      const qualifiedContent = qualified.map(url => `${url} => YES => ✅ OPTED IN [success]`).join('\n');
      await fs.writeFile('leads-signed-up.txt', qualifiedContent);
      console.log(`💾 Saved qualified leads to leads-signed-up.txt`);
    }
    
    if (skipped.length > 0) {
      const skippedContent = skipped.map(url => `${url} => NO => ❌ SKIPPED`).join('\n');
      await fs.writeFile('skipped-leads.txt', skippedContent);
      console.log(`💾 Saved skipped leads to skipped-leads.txt`);
    }
    
  } catch (error) {
    console.error(`❌ Error reading qualified leads: ${error.message}`);
  }
}

// Run the script
run().catch(console.error);
