const EmailOptInTool = require('./index.js');

async function testTool() {
    console.log('🧪 Testing Email Opt-In Tool...\n');
    
    // Test URL - replace with actual URL you want to test
    const testUrl = 'https://example.com';
    const testEmail = 'test@example.com';
    
    try {
        const tool = new EmailOptInTool();
        
        console.log(`🎯 Testing with URL: ${testUrl}`);
        console.log(`📧 Using email: ${testEmail}\n`);
        
        // Run the complete workflow
        await tool.run(testUrl, testEmail);
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run test if called directly
if (require.main === module) {
    testTool().catch(console.error);
}

module.exports = { testTool };
