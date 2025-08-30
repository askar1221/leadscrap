import fs from "fs/promises";

async function testRegex() {
  try {
    const content = await fs.readFile('leads-signed-up.txt', 'utf-8');
    console.log('File content:');
    console.log(content);
    
    const lines = content.split('\n').filter(line => line.trim());
    console.log('\nLines found:', lines.length);
    
    for (const line of lines) {
      console.log('\nTesting line:', line);
      const match = line.match(/=> (.+) => ✅ OPTED IN/);
      console.log('Match result:', match);
      
      if (match) {
        const url = line.split(' => ')[0];
        console.log('URL extracted:', url);
      }
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testRegex();
