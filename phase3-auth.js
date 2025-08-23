// phase3-auth.js
// Gmail OAuth Authentication Helper for Phase 3

import fs from "fs/promises";
import dotenv from "dotenv";
import { google } from "googleapis";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Gmail API configuration
const GMAIL_CREDENTIALS = {
  client_id: process.env.GMAIL_CLIENT_ID,
  client_secret: process.env.GMAIL_CLIENT_SECRET,
  redirect_uri: process.env.GMAIL_REDIRECT_URI || "http://localhost:3000/oauth2callback"
};

async function exchangeCodeForTokens(authorizationCode) {
  if (!authorizationCode) {
    console.log('❌ Please provide the authorization code as an argument.');
    console.log('Usage: node phase3-auth.js <authorization_code>');
    return;
  }

  const oauth2Client = new google.auth.OAuth2(
    GMAIL_CREDENTIALS.client_id,
    GMAIL_CREDENTIALS.client_secret,
    GMAIL_CREDENTIALS.redirect_uri
  );

  try {
    console.log('🔄 Exchanging authorization code for tokens...');
    
    const { tokens } = await oauth2Client.getToken(authorizationCode);
    
    // Save tokens to file
    const tokensPath = path.join(__dirname, 'gmail-tokens.json');
    await fs.writeFile(tokensPath, JSON.stringify(tokens, null, 2));
    
    console.log('✅ Gmail authentication successful!');
    console.log('🔐 Tokens saved to gmail-tokens.json');
    console.log('🚀 You can now run: node phase3.js');
    
    return tokens;
  } catch (error) {
    console.error('❌ Error exchanging code for tokens:', error.message);
    if (error.response?.data) {
      console.error('Response details:', error.response.data);
    }
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const authCode = process.argv[2];
  exchangeCodeForTokens(authCode).catch(console.error);
}

export { exchangeCodeForTokens };
