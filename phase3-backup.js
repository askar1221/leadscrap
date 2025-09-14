// phase3.js
// Phase 3: Gmail Integration - Check emails from signups, detect spam, analyze welcome sequences

import fs from "fs/promises";
import dotenv from "dotenv";
import { google } from "googleapis";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";
import axios from "axios";
import { HaramFilter } from "./haram-filter.js";
import { LeadMagnetDetector } from "./lead-magnet-detector.js";
import { LoomAssigner } from "./loom-assigner.js";

dotenv.config();

// Validate required environment variables
const requiredEnvVars = ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REDIRECT_URI', 'DEEPSEEK_API_KEY'];
const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  console.error('❌ Missing required environment variables:');
  missingVars.forEach(varName => console.error(`   • ${varName}`));
  console.error('\nPlease check your .env file and ensure all required variables are set.');
  process.exit(1);
}

console.log('✅ Environment variables validated successfully');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Gmail API configuration
const GMAIL_CREDENTIALS = {
  client_id: process.env.GMAIL_CLIENT_ID,
  client_secret: process.env.GMAIL_CLIENT_SECRET,
  redirect_uri: process.env.GMAIL_REDIRECT_URI || "http://localhost:3000/oauth2callback"
};

// Test email configuration
const TEST_EMAIL = "bilalas0006@gmail.com";
const EMAIL_CHECK_DELAY = 5000; // 5 seconds between checks

// Email analysis results
const emailAnalysis = {
  successful: [],      // emails received and processed
  spamDetected: [],    // emails found in spam (pitch opportunity!)
  bounced: [],         // emails that bounced
  noResponse: [],      // sites that sent no emails
  welcomeSequences: [], // actual welcome sequence content
  needsManualReview: [], // emails requiring human analysis
  smartMatches: []     // smart domain matches with evidence
};

// Founder detection results
const founderData = {
  found: [],           // successfully found founder names
  notFound: [],        // sites where no founder was found
  multiple: []         // sites with multiple potential founders
};

// Lead magnet data for Phase 3
const leadMagnetData = {
  successful: [
    { url: 'https://paveyourway.com', title: 'Business Growth Guide' },
    { url: 'https://buildonyoutube.com', title: 'YouTube Success Blueprint' },
    { url: 'https://ninetyfourmarketing.com', title: 'Marketing Strategy Guide' },
    { url: 'https://mywifequitherjob.com', title: 'Financial Freedom Course' }
  ],
  failed: []
};

// Status mapping for CSV output
const EMAIL_STATUS = {
  IN_SPAM: "in spam",
  WEAK_WELCOME: "weak welcome sequence", 
  GOOD_WELCOME: "good welcome sequence",
  NO_WELCOME: "no welcome sequence",
  NOTHING_SENT: "nothing sent",
  ERROR: "error checking"
};

// Personalization templates for outreach - PROVEN CLOSING APPROACH
const PERSONALIZATION_TEMPLATES = {
  [EMAIL_STATUS.IN_SPAM]: {
    subject: "Quick question about your email deliverability",
    opening: "Hey {founder}, I just signed up for your {leadMagnet} and noticed something important...",
    pitch: "Your emails are landing in spam folders, which means you're losing potential customers. I can help fix this.",
    service: "Email deliverability optimization service",
    // PROVEN SPAM TEMPLATES THAT CLOSE CLIENTS
    provenTemplates: [
      "Hey {founder}, Loving the no BS approach in your emails, but I noticed that around half of them have been going to S-P-A-M lately:",
      "Hey {founder}, Your emails really opened my eyes on how valuable {leadMagnet} is, but I noticed that they've been going to S-P-A-M lately:",
      "Hey {founder}, Your {leadMagnet} was very beneficial for me especially the point on {specificBenefit}, but I noticed that many of your emails have been going to S-P-A-M lately:"
    ]
  },
  [EMAIL_STATUS.WEAK_WELCOME]: {
    subject: "Your tribe-building sequence could be converting 3x better",
    opening: "Hey {founder}, I just went through your {leadMagnet} tribe-building sequence and had some thoughts...",
    pitch: "Your tribe-building sequence is good but could be much more effective at converting subscribers to customers.",
    service: "$497 tribe-building sequence improvement service",
    provenTemplates: [
      "Hey {founder}, I got your {leadMagnet}, but I realised you didn't have a tribe-building sequence in place.",
      "Hey {founder}, Your {leadMagnet} content is solid, but your follow-up emails aren't doing it justice...",
      "Hey {founder}, I signed up for your {leadMagnet} and the content is great, but the email sequence feels a bit generic..."
    ]
  },
  [EMAIL_STATUS.NO_WELCOME]: {
    subject: "Missing opportunity: You need a tribe-building sequence",
    opening: "Hey {founder}, I signed up for your {leadMagnet} and noticed you're missing a key piece...",
    pitch: "You're collecting emails but not nurturing them. A proper tribe-building sequence could double your conversions.",
    service: "Tribe-building sequence creation service",
    provenTemplates: [
      "Hey {founder}, I just grabbed your {leadMagnet} and it's really valuable, but I noticed you're not following up with subscribers...",
      "Hey {founder}, Your {leadMagnet} is great content, but you're missing a huge opportunity to nurture your email list...",
      "Hey {founder}, I signed up for your {leadMagnet} and love the content, but you're leaving money on the table by not emailing your list..."
    ]
  },
  [EMAIL_STATUS.GOOD_WELCOME]: {
    subject: "Your tribe-building sequence is impressive - quick question",
    opening: "Hey {founder}, I just experienced your {leadMagnet} tribe-building sequence and it's really well done!",
    pitch: "I'm curious about your email marketing strategy. Would love to connect and share insights.",
    service: "Future collaboration opportunity",
    provenTemplates: [
      "Hey {founder}, I just went through your {leadMagnet} sequence and it's really well crafted...",
      "Hey {founder}, Your {leadMagnet} tribe-building sequence is impressive - you clearly know what you're doing...",
      "Hey {founder}, I signed up for your {leadMagnet} and the email sequence is top-notch..."
    ]
  },
  [EMAIL_STATUS.NOTHING_SENT]: {
    subject: "Quick question about your signup process",
    opening: "Hey {founder}, I tried signing up for your {leadMagnet} but something seems off...",
    pitch: "Your signup process might not be working properly. Let me help you troubleshoot this.",
    service: "Signup process audit service",
    provenTemplates: [
      "Hey {founder}, I tried to get your {leadMagnet} but something seems broken with the signup...",
      "Hey {founder}, I wanted to check out your {leadMagnet} but the signup process isn't working...",
      "Hey {founder}, I'm interested in your {leadMagnet} but can't seem to get it delivered..."
    ]
  }
};

// gmai API setup
async function getGmailAuth() {
  const oauth2Client = new google.auth.OAuth2(
    GMAIL_CREDENTIALS.client_id,
    GMAIL_CREDENTIALS.client_secret,
    GMAIL_CREDENTIALS.redirect_uri
  );
  
  // Load tokens from file if they exist
  try {
    const tokens = JSON.parse(await fs.readFile(path.join(__dirname, 'gmail-tokens.json'), 'utf8'));
    oauth2Client.setCredentials(tokens);
    return oauth2Client;
  } catch (error) {
    console.log('❌ No Gmail tokens found. Need to authenticate first.');
    
    // Generate authorization URL
    const oauth2Client = new google.auth.OAuth2(
      GMAIL_CREDENTIALS.client_id,
      GMAIL_CREDENTIALS.client_secret,
      GMAIL_CREDENTIALS.redirect_uri
    );
    
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/gmail.readonly']
    });
    
    console.log('\n📱 Visit this URL to authorize access:');
    console.log(authUrl);
    console.log('\n📋 After authorization, copy the code and run:');
    console.log('node phase3-auth.js <authorization_code>');
    
    return null;
  }
}

// Authenticate with Gmail (first time setup)
async function authenticateGmail() {
  const oauth2Client = new google.auth.OAuth2(
    GMAIL_CREDENTIALS.client_id,
    GMAIL_CREDENTIALS.client_secret,
    GMAIL_CREDENTIALS.redirect_uri
  );

  const scopes = [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.modify'
  ];

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
  });

  console.log('🔐 Gmail Authentication Required!');
  console.log('📱 Visit this URL to authorize access:');
  console.log(authUrl);
  console.log('\n📋 After authorization, copy the code and run:');
  console.log('node phase3-auth.js <authorization_code>');
  
  return null;
}

// Check for emails from specific domains
async function checkEmailsFromDomain(domain, oauth2Client) {
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  
  try {
    // Extract base domain without TLD for broader matching
    const baseDomain = domain.replace(/\.(com|co\.uk|net|org|io|ai)$/i, '');
    console.log(`🔍 Base domain for matching: ${baseDomain}`);
    
    // Check inbox - try multiple domain variations
    const inboxQueries = [
      `from:${domain} to:${TEST_EMAIL} label:inbox`,
      `from:*${baseDomain}* to:${TEST_EMAIL} label:inbox`,
      `from:*${baseDomain}.com* to:${TEST_EMAIL} label:inbox`,
      `from:*${baseDomain}.co.uk* to:${TEST_EMAIL} label:inbox`,
      `from:*${baseDomain}.net* to:${TEST_EMAIL} label:inbox`,
      `from:*${baseDomain}.org* to:${TEST_EMAIL} label:inbox`,
      `from:*${baseDomain}.io* to:${TEST_EMAIL} label:inbox`,
      `from:*${baseDomain}.ai* to:${TEST_EMAIL} label:inbox`
    ];
    
    let inboxResponse = null;
    for (const query of inboxQueries) {
      try {
        inboxResponse = await gmail.users.messages.list({
          userId: 'me',
          q: query,
          maxResults: 100
        });
        if (inboxResponse.data.messages && inboxResponse.data.messages.length > 0) {
          console.log(`✅ Found inbox emails with query: ${query}`);
          break;
        }
      } catch (error) {
        console.log(`❌ Inbox query failed: ${query} - ${error.message}`);
      }
    }
    
    // Check spam folder - try multiple domain variations
    const spamQueries = [
      `from:${domain} to:${TEST_EMAIL} label:spam`,
      `from:*${baseDomain}* to:${TEST_EMAIL} label:spam`,
      `from:*${baseDomain}.com* to:${TEST_EMAIL} label:spam`,
      `from:*${baseDomain}.co.uk* to:${TEST_EMAIL} label:spam`,
      `from:*${baseDomain}.net* to:${TEST_EMAIL} label:spam`,
      `from:*${baseDomain}.org* to:${TEST_EMAIL} label:spam`,
      `from:*${baseDomain}.io* to:${TEST_EMAIL} label:spam`,
      `from:*${baseDomain}.ai* to:${TEST_EMAIL} label:spam`
    ];
    
    let spamResponse = null;
    for (const query of spamQueries) {
      try {
        spamResponse = await gmail.users.messages.list({
          userId: 'me',
          q: query,
          maxResults: 100
        });
        if (spamResponse.data.messages && spamResponse.data.messages.length > 0) {
          console.log(`✅ Found spam emails with query: ${query}`);
          break;
        }
      } catch (error) {
        console.log(`❌ Spam query failed: ${query} - ${error.message}`);
      }
    }

    const results = {
      domain,
      inboxEmails: inboxResponse.data.messages || [],
      spamEmails: spamResponse.data.messages || [],
      totalEmails: (inboxResponse.data.messages || []).length + (spamResponse.data.messages || []).length
    };

    console.log(`📧 ${domain}: ${results.inboxEmails.length} inbox, ${results.spamEmails.length} spam`);
    
    return results;
  } catch (error) {
    console.error(`❌ Error checking emails from ${domain}:`, error.message);
    return { domain, inboxEmails: [], spamEmails: [], totalEmails: 0, error: error.message };
  }
}

// Get email content and analyze it
async function analyzeEmailContent(messageId, oauth2Client, folder = 'inbox', useAI = false) {
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  
  try {
    const message = await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full'
    });

    const headers = message.data.payload.headers;
    const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
    const from = headers.find(h => h.name === 'From')?.value || 'Unknown Sender';
    const date = headers.find(h => h.name === 'Date')?.value || 'Unknown Date';

    // Extract email body
    let body = '';
    if (message.data.payload.body?.data) {
      body = Buffer.from(message.data.payload.body.data, 'base64').toString('utf-8');
    } else if (message.data.payload.parts) {
      // Handle multipart emails
      for (const part of message.data.payload.parts) {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          body = Buffer.from(part.body.data, 'base64').toString('utf-8');
          break;
        }
      }
    }

    const analysis = {
      messageId,
      subject,
      from,
      date,
      folder,
      body: body.substring(0, 1000), // First 1000 chars
      isWelcomeSequence: analyzeWelcomeSequence(body),
      spamScore: calculateSpamScore(headers, body),
      needsImprovement: useAI ? await assessWelcomeSequenceQuality(body) : assessWelcomeSequenceQualityLocal(body)
    };

    return analysis;
  } catch (error) {
    console.error(`❌ Error analyzing email ${messageId}:`, error.message);
    return { messageId, error: error.message };
  }
}

// Analyze if this is a welcome sequence (not just a single confirmation email)
function analyzeWelcomeSequence(body) {
  const welcomeIndicators = [
    'welcome', 'thank you for signing up', 'you\'re in', 'you\'re subscribed',
    'confirm your email', 'verify your email', 'welcome to', 'thanks for joining',
    'you\'re on the list', 'welcome aboard', 'get started'
  ];

  const bodyLower = body.toLowerCase();
  const matches = welcomeIndicators.filter(indicator => bodyLower.includes(indicator));
  
  // Check if this is just a confirmation email or actual welcome sequence
  const isConfirmationOnly = bodyLower.includes('confirm') || bodyLower.includes('verify') || 
                            bodyLower.includes('click to confirm') || bodyLower.includes('activate');
  
  // Check for sequence indicators (multiple emails, next steps, etc.)
  const hasSequenceIndicators = bodyLower.includes('next email') || bodyLower.includes('coming up') ||
                                bodyLower.includes('stay tuned') || bodyLower.includes('more to come') ||
                                bodyLower.includes('series') || bodyLower.includes('sequence');
  
  // Check if this is a proper double opt-in (confirmation + promise of more emails)
  const isDoubleOptIn = (isConfirmationOnly && (
    bodyLower.includes('receive') || bodyLower.includes('get') || bodyLower.includes('start receiving') ||
    bodyLower.includes('welcome series') || bodyLower.includes('welcome sequence') ||
    bodyLower.includes('first email') || bodyLower.includes('next emails') ||
    bodyLower.includes('more emails') || bodyLower.includes('newsletter')
  ));
  
  return {
    isWelcome: matches.length > 0 && (!isConfirmationOnly || isDoubleOptIn),
    isConfirmationOnly: isConfirmationOnly && !isDoubleOptIn,
    isDoubleOptIn: isDoubleOptIn,
    hasSequenceIndicators: hasSequenceIndicators,
    indicators: matches,
    confidence: matches.length / welcomeIndicators.length
  };
}

// Calculate spam score based on headers and content
function calculateSpamScore(headers, body) {
  let score = 0;
  
  // Check for common spam indicators
  const spamHeaders = [
    'X-Spam-Flag', 'X-Spam-Score', 'X-Spam-Status',
    'X-Mailer', 'X-Priority', 'X-MSMail-Priority'
  ];
  
  for (const header of spamHeaders) {
    if (headers.find(h => h.name === header)) {
      score += 10;
    }
  }

  // Check body content for spam indicators
  const bodyLower = body.toLowerCase();
  const spamWords = ['viagra', 'casino', 'lottery', 'winner', 'urgent', 'limited time'];
  const spamWordCount = spamWords.filter(word => bodyLower.includes(word)).length;
  score += spamWordCount * 5;

  return Math.min(score, 100); // Cap at 100
}

// Smart domain matching - find emails from different sending domains
async function findEmailsFromDifferentDomains(signupDomains, oauth2Client) {
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  console.log('🔍 Smart domain matching: Looking for emails from different sending domains...');
  
  try {
    // Get all recent emails to analyze sender patterns
    const allEmailsQuery = `to:${TEST_EMAIL} newer_than:30d`;
    const allEmailsResponse = await gmail.users.messages.list({
      userId: 'me',
      q: allEmailsQuery,
      maxResults: 100
    });
    
    if (!allEmailsResponse.data.messages) {
      console.log('❌ No recent emails found for analysis');
      return {};
    }
    
    // Extract sender domains from all emails
    const senderDomains = new Map(); // domain -> email count
    const domainEmails = new Map(); // domain -> email IDs
    
    for (const message of allEmailsResponse.data.messages) {
      try {
        const emailData = await gmail.users.messages.get({
          userId: 'me',
          id: message.id,
          format: 'metadata',
          metadataHeaders: ['From']
        });
        
        const fromHeader = emailData.data.payload.headers.find(h => h.name === 'From');
        if (fromHeader) {
          const fromEmail = fromHeader.value;
          const senderDomain = extractDomainFromEmail(fromEmail);
          
          if (senderDomain) {
            // Count emails from this domain
            senderDomains.set(senderDomain, (senderDomains.get(senderDomain) || 0) + 1);
            
            // Store email IDs for this domain
            if (!domainEmails.has(senderDomain)) {
              domainEmails.set(senderDomain, []);
            }
            domainEmails.get(senderDomain).push(message.id);
          }
        }
      } catch (error) {
        console.log(`❌ Error processing email ${message.id}: ${error.message}`);
      }
    }
    
    console.log('📊 Found sender domains:', Array.from(senderDomains.entries()));
    
    // Find domains that might be sending emails for signup domains
    const potentialMatches = new Map();
    
    for (const [signupDomain, signupData] of signupDomains) {
      const baseSignupDomain = signupDomain.replace(/\.(com|co\.uk|net|org|io|ai)$/i, '');
      const leadMagnetName = signupData.leadMagnetName || '';
      
      // Look for sender domains that might be related
      for (const [senderDomain, emailCount] of senderDomains) {
        const baseSenderDomain = senderDomain.replace(/\.(com|co\.uk|net|org|io|ai)$/i, '');
        
        let confidence = 'low';
        let matchReason = '';
        
        // Method 1: Domain name similarity
        if (baseSignupDomain === baseSenderDomain || 
            senderDomain.includes(baseSignupDomain) || 
            baseSignupDomain.includes(baseSenderDomain)) {
          confidence = 'high';
          matchReason = `Domain similarity: "${baseSignupDomain}" vs "${baseSenderDomain}"`;
        }
        
        // Method 2: Enhanced content and sender matching (NEW!)
        if (leadMagnetName && emailCount > 0) {
          // Get a sample email from this sender domain to check content
          const sampleEmailId = domainEmails.get(senderDomain)[0];
          try {
            const sampleEmail = await gmail.users.messages.get({
              userId: 'me',
              id: sampleEmailId,
              format: 'full'
            });
            
            const emailBody = extractEmailBody(sampleEmail.data.payload);
            const emailSubject = sampleEmail.data.payload.headers.find(h => h.name === 'Subject')?.value || '';
            const fromHeader = sampleEmail.data.payload.headers.find(h => h.name === 'From')?.value || '';
            
            // Extract sender name from "Name <email@domain.com>" format
            const senderName = extractSenderName(fromHeader);
            
            // Method 2a: Lead magnet content matching
            if (emailBody.toLowerCase().includes(leadMagnetName.toLowerCase()) ||
                emailSubject.toLowerCase().includes(leadMagnetName.toLowerCase())) {
              confidence = 'very_high';
              matchReason = `Lead magnet content match: "${leadMagnetName}"`;
              const evidence = `Email subject: "${emailSubject}" | Content snippet: "${emailBody.substring(0, 100)}..."`;
              console.log(`🎯 CONTENT MATCH: ${senderDomain} mentions "${leadMagnetName}" from ${signupDomain}`);
              console.log(`📧 Evidence: ${evidence}`);
            }
            
                    // Method 2b: Topic/Industry matching (NEW!)
        const topicMatch = analyzeTopicMatch(leadMagnetName, emailBody, emailSubject);
        if (topicMatch.confidence > confidence) {
          confidence = topicMatch.confidence;
          matchReason = `Topic match: ${topicMatch.reason}`;
          const evidence = `Email subject: "${emailSubject}" | Content snippet: "${emailBody.substring(0, 100)}..."`;
          console.log(`🎯 TOPIC MATCH: ${senderDomain} - ${topicMatch.reason} for ${signupDomain}`);
          console.log(`📧 Evidence: ${evidence}`);
        }
        
        // Method 2c: Sender name matching (NEW!)
        if (senderName) {
          const nameMatch = analyzeSenderNameMatch(signupDomain, senderName);
          if (nameMatch.confidence > confidence) {
            confidence = nameMatch.confidence;
            matchReason = `Sender name match: "${senderName}" - ${nameMatch.reason}`;
            const evidence = `Sender: "${senderName}" | Domain: "${signupDomain}"`;
            console.log(`🎯 NAME MATCH: ${senderDomain} sender "${senderName}" matches ${signupDomain}`);
            console.log(`📧 Evidence: ${evidence}`);
          }
        }
        
        // Method 2d: AI-Powered Smart Matching (NEW!)
        if (process.env.DEEPSEEK_API_KEY && emailBody.length > 100) {
          try {
            const aiMatch = await analyzeAIDomainMatch(signupDomain, senderDomain, leadMagnetName, emailBody, emailSubject, senderName);
            if (aiMatch.confidence > confidence) {
              confidence = aiMatch.confidence;
              matchReason = `AI analysis: ${aiMatch.reason}`;
              const evidence = `AI confidence: ${aiMatch.confidence} | Reasoning: ${aiMatch.reasoning}`;
              console.log(`🤖 AI MATCH: ${senderDomain} - ${aiMatch.reason} for ${signupDomain}`);
              console.log(`📧 AI Evidence: ${evidence}`);
            }
          } catch (error) {
            console.log(`⚠️ AI matching failed: ${error.message}`);
          }
        }
            
          } catch (error) {
            console.log(`❌ Error analyzing sample email for content matching: ${error.message}`);
          }
        }
        
        if (confidence !== 'low') {
          if (!potentialMatches.has(signupDomain)) {
            potentialMatches.set(signupDomain, []);
          }
          
          // Enhanced evidence collection with AI insights
          const evidence = {
            senderDomain,
            emailCount,
            confidence,
            matchReason,
            evidence: {
              signupDomain,
              leadMagnetName,
              sampleEmailContent: emailCount > 0 ? 'Available for analysis' : 'No emails to analyze',
              needsVerification: confidence === 'very_high' ? 'LIKELY MATCH - Verify manually' : 'VERIFY - Check evidence below',
              matchQuality: confidence === 'very_high' ? 'Excellent' : confidence === 'high' ? 'Good' : 'Fair',
              recommendation: confidence === 'very_high' ? 'Strong match - likely same business' : 
                             confidence === 'high' ? 'Good match - probably related' : 
                             'Moderate match - verify manually'
            }
          };
          
          potentialMatches.get(signupDomain).push(evidence);
        }
      }
    }
    
    return potentialMatches;
    
  } catch (error) {
    console.error('❌ Error in smart domain matching:', error.message);
    return {};
  }
}

// Extract email body from Gmail message payload
function extractEmailBody(payload) {
  let body = '';
  
  if (payload.body?.data) {
    body = Buffer.from(payload.body.data, 'base64').toString('utf-8');
  } else if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        body = Buffer.from(part.body.data, 'base64').toString('utf-8');
        break;
      }
    }
  }
  
  return body;
}

// Extract sender name from "Name <email@domain.com>" format
function extractSenderName(fromHeader) {
  const match = fromHeader.match(/^"?([^"<]+)"?\s*</);
  return match ? match[1].trim() : null;
}

// Analyze topic/industry matching between lead magnet and email content
function analyzeTopicMatch(leadMagnetName, emailBody, emailSubject) {
  const content = (emailBody + ' ' + emailSubject).toLowerCase();
  const leadMagnet = leadMagnetName.toLowerCase();
  
  // Define topic categories and keywords
  const topics = {
    youtube: {
      keywords: ['youtube', 'yt', 'video', 'channel', 'creator', 'content', 'viral', 'subscribers', 'views'],
      confidence: 'high'
    },
    fitness: {
      keywords: ['fitness', 'workout', 'exercise', 'gym', 'health', 'nutrition', 'diet', 'weight loss', 'muscle'],
      confidence: 'high'
    },
    business: {
      keywords: ['business', 'entrepreneur', 'startup', 'marketing', 'sales', 'strategy', 'growth', 'revenue', 'profit'],
      confidence: 'high'
    },
    copywriting: {
      keywords: ['copywriting', 'copy', 'copywriter', 'sales letter', 'email', 'conversion', 'persuasion', 'headlines'],
      confidence: 'high'
    },
    ai: {
      keywords: ['ai', 'artificial intelligence', 'machine learning', 'chatgpt', 'automation', 'technology', 'digital'],
      confidence: 'high'
    }
  };
  
  // Check which topic the lead magnet belongs to
  let leadMagnetTopic = null;
  for (const [topic, data] of Object.entries(topics)) {
    if (data.keywords.some(keyword => leadMagnet.includes(keyword))) {
      leadMagnetTopic = topic;
      break;
    }
  }
  
  // Check if email content matches the same topic
  if (leadMagnetTopic && topics[leadMagnetTopic]) {
    const topicKeywords = topics[leadMagnetTopic].keywords;
    const keywordMatches = topicKeywords.filter(keyword => content.includes(keyword)).length;
    
    if (keywordMatches >= 2) {
      return {
        confidence: topics[leadMagnetTopic].confidence,
        reason: `${leadMagnetTopic} topic match (${keywordMatches} keywords)`
      };
    }
  }
  
  return { confidence: 'low', reason: 'No topic match' };
}

// AI-Powered Smart Domain Matching
async function analyzeAIDomainMatch(signupDomain, senderDomain, leadMagnetName, emailBody, emailSubject, senderName) {
  try {
    const prompt = `Analyze if these two domains are related businesses:

SIGNUP DOMAIN: ${signupDomain}
SENDER DOMAIN: ${senderDomain}
LEAD MAGNET: ${leadMagnetName}
EMAIL SUBJECT: ${emailSubject}
SENDER NAME: ${senderName}
EMAIL CONTENT: ${emailBody.substring(0, 500)}

Are these the same business using different domains? Consider:
1. Business name similarity
2. Industry/topic alignment
3. Lead magnet relevance
4. Sender name connection

Reply with JSON:
{
  "confidence": "low|medium|high|very_high",
  "reason": "brief explanation",
  "reasoning": "detailed analysis",
  "businessRelationship": "same_company|partner|affiliate|unrelated"
}`;

    const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: 'Expert business analyst specializing in domain relationships and business identification.' },
        { role: 'user', content: prompt }
      ],
      max_tokens: 400,
      temperature: 0.1
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    let responseContent = response.data.choices[0].message.content;
    if (responseContent.includes('```json')) {
      responseContent = responseContent.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    }
    
    const aiAnalysis = JSON.parse(responseContent);
    
    // Convert confidence to numeric for comparison
    const confidenceMap = { 'low': 1, 'medium': 2, 'high': 3, 'very_high': 4 };
    const numericConfidence = confidenceMap[aiAnalysis.confidence] || 1;
    
    return {
      confidence: aiAnalysis.confidence,
      reason: aiAnalysis.reason,
      reasoning: aiAnalysis.reasoning,
      businessRelationship: aiAnalysis.businessRelationship,
      numericConfidence
    };

  } catch (error) {
    console.log(`❌ AI domain matching failed: ${error.message}`);
    return { confidence: 'low', reason: 'AI analysis failed', reasoning: 'Error in AI processing' };
  }
}

// Analyze sender name matching with domain
function analyzeSenderNameMatch(domain, senderName) {
  if (!senderName || !domain) return { confidence: 'low', reason: 'Missing data' };
  
  // Extract potential names from domain
  const domainParts = domain.replace(/\.(com|co\.uk|net|org|io|ai)$/i, '').split(/[-_]/);
  
  // Check if sender name contains domain parts or vice versa
  for (const part of domainParts) {
    if (part.length > 2 && senderName.toLowerCase().includes(part.toLowerCase())) {
      return { confidence: 'very_high', reason: `Sender name "${senderName}" contains domain part "${part}"` };
    }
  }
  
  // Check if domain contains sender name parts
  const nameParts = senderName.toLowerCase().split(/\s+/);
  for (const namePart of nameParts) {
    if (namePart.length > 2 && domain.toLowerCase().includes(namePart)) {
      return { confidence: 'very_high', reason: `Domain contains sender name part "${namePart}"` };
    }
  }
  
  return { confidence: 'low', reason: 'No name-domain match' };
}

// Extract domain from email address
function extractDomainFromEmail(email) {
  const match = email.match(/@([^>]+)/);
  return match ? match[1].toLowerCase() : null;
}

// Extract lead magnet name from URL or signup data
function extractLeadMagnetFromUrl(url) {
  try {
    // Try to extract from URL path
    const urlObj = new URL(url);
    const path = urlObj.pathname.toLowerCase();
    
    // Common lead magnet patterns
    if (path.includes('guide')) return 'Guide';
    if (path.includes('course')) return 'Course';
    if (path.includes('ebook')) return 'Ebook';
    if (path.includes('checklist')) return 'Checklist';
    if (path.includes('template')) return 'Template';
    if (path.includes('blueprint')) return 'Blueprint';
    if (path.includes('strategy')) return 'Strategy';
    if (path.includes('workbook')) return 'Workbook';
    
    // Extract from domain name
    const domain = urlObj.hostname.replace('www.', '');
    if (domain.includes('youtube')) return 'YouTube Course';
    if (domain.includes('fitness')) return 'Fitness Guide';
    if (domain.includes('business')) return 'Business Guide';
    if (domain.includes('copywriting')) return 'Copywriting Course';
    if (domain.includes('ai')) return 'AI Strategy';
    
    return 'Lead Magnet';
  } catch (error) {
    return 'Lead Magnet';
  }
}

// Assess welcome sequence quality using DeepSeek AI for superior analysis
async function assessWelcomeSequenceQuality(body) {
  // Skip very short emails to avoid API waste
  if (body.length < 50) {
    console.log('📧 Skipping short email for AI analysis, using local fallback');
    return assessWelcomeSequenceQualityLocal(body);
  }

  // Retry logic for DeepSeek API
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      console.log(`🔄 DeepSeek API attempt ${attempt}/3...`);
      
      const prompt = `Analyze this email content for business intelligence. Focus on:

1. PERSONAL VOICE: Does it sound like a real person writing to another person?
2. GENUINE VALUE: Does it provide actual useful information or just fluff?
3. RELATIONSHIP BUILDING: Does it create connection and trust?
4. STRATEGIC INTENT: Is this part of a well-thought-out sequence?
5. CONVERSION POTENTIAL: How likely would someone be to engage/buy?

IMPORTANT: Distinguish between:
- Single confirmation emails (just "click to confirm" with no promise of more emails)
- Proper double opt-ins (confirmation + promise of welcome series/sequence)
- Actual welcome sequences (multiple nurturing emails)

Email content:
${body.substring(0, 1500)}

Rate each aspect 1-10 and provide:
- Overall quality score (1-10)
- Conversion chance (low/medium/high)
- Specific reasons for your assessment
- Business opportunity level (collaboration/improvement/high conversion)
- What makes this email good or bad
- Is this a confirmation, double opt-in, or welcome sequence?

Format as JSON:
{
  "qualityScore": number,
  "conversionChance": "low|medium/high",
  "reasons": ["reason1", "reason2"],
  "businessOpportunity": "collaboration|improvement|high conversion",
  "analysis": "detailed explanation",
  "emailType": "confirmation|double_opt_in|welcome_sequence|newsletter"
}`;

      const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: 'You are an expert copywriter and email strategist. Analyze emails for business intelligence, not just surface-level indicators. Focus on psychological elements, strategic intent, and conversion potential.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 800,
        temperature: 0.1
      }, {
        headers: {
          'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000, // 30 second timeout
        maxRedirects: 5,
        validateStatus: function (status) {
          return status >= 200 && status < 300; // Accept all 2xx status codes
        }
      });

      let responseContent = response.data.choices[0].message.content;
      
      // Clean up markdown formatting if present
      if (responseContent.includes('```json')) {
        responseContent = responseContent.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      }
      
      const aiAnalysis = JSON.parse(responseContent);
      
      console.log('✅ DeepSeek AI analysis successful');
      console.log('🤖 AI Analysis:', JSON.stringify(aiAnalysis, null, 2));
      
      // Smart business logic: Only outreach if they need help
      let needsOutreach = false;
      let outreachReason = '';
      
      if (aiAnalysis.qualityScore < 7) {
        needsOutreach = true;
        outreachReason = 'Weak welcome sequence - needs improvement';
      } else if (aiAnalysis.qualityScore >= 7) {
        needsOutreach = false;
        outreachReason = 'Good welcome sequence - no outreach needed';
      }
      
      return {
        needsImprovement: aiAnalysis.qualityScore < 7,
        conversionChance: needsOutreach ? 'high' : 'low',
        reasons: aiAnalysis.reasons,
        strategy: needsOutreach ? 'High conversion pitch' : 'No outreach needed',
        quality: `AI Score: ${aiAnalysis.qualityScore}/10 - ${aiAnalysis.analysis}`,
        needsOutreach: needsOutreach,
        outreachReason: outreachReason,
        aiAnalysis: aiAnalysis
      };

    } catch (error) {
      console.log(`❌ DeepSeek API attempt ${attempt}/3 failed:`, error.message);
      
      if (attempt === 3) {
        console.log('❌ All DeepSeek API attempts failed, using local analysis');
        return assessWelcomeSequenceQualityLocal(body);
      }
      
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
    }
  }
}

// Local fallback analysis (improved business intelligence)
function assessWelcomeSequenceQualityLocal(body) {
  const content = body.toLowerCase(); 
  
  // PERSONAL VOICE INDICATORS (Good - Low Conversion Chance)
  const personalVoiceIndicators = [
    'i know', 'i started', 'i discovered', 'i learned', 'i worked with',
    'my job', 'my journey', 'my story', 'my experience', 'my client',
    'you know', 'you probably', 'you\'ve probably', 'you might',
    'bro', 'dude', 'legend', 'padwan', 'mummy told me'
  ];
  
  // GENUINE VALUE INDICATORS (Good - Low Conversion Chance)
  const genuineValueIndicators = [
    'specific date', 'specific time', 'specific number', 'specific result',
    'case study', 'success story', 'transformation', 'before and after',
    'step by step', 'framework', 'strategy', 'system', 'process',
    'free bonus', 'free gift', 'free class', 'free training'
  ];
  
  // BORING & BLASTED OUT INDICATORS (Bad - High Conversion Chance)
  const boringIndicators = [
    'dear valued customer', 'dear subscriber', 'dear friend',
    'thank you for signing up', 'welcome to our newsletter',
    'we hope you enjoy', 'we\'re excited to have you',
    'stay tuned for more', 'keep an eye out for',
    'we\'ll be in touch', 'we look forward to'
  ];
  
  let personalVoiceCount = 0;
  let genuineValueCount = 0;
  let boringCount = 0;
  
  personalVoiceIndicators.forEach(indicator => {
    if (content.includes(indicator)) personalVoiceCount += 1;
  });
  
  genuineValueIndicators.forEach(indicator => {
    if (content.includes(indicator)) genuineValueCount += 1;
  });
  
  boringIndicators.forEach(indicator => {
    if (content.includes(indicator)) boringCount += 1;
  });
  
  let conversionChance = 'medium';
  let reasons = [];
  
  // BUSINESS INTELLIGENCE ANALYSIS
  if (personalVoiceCount >= 3 && genuineValueCount >= 2) {
    conversionChance = 'low';
    reasons.push('Personal voice + genuine value = they\'re already doing well');
    reasons.push('Focus on collaboration opportunities instead');
  } else if (boringCount >= 2) {
    conversionChance = 'high';
    reasons.push('Boring/corporate language = they clearly need help');
    reasons.push('High conversion probability');
  } else if (personalVoiceCount >= 1 && genuineValueCount >= 1) {
    conversionChance = 'medium';
    reasons.push('Some personal elements but could be improved');
    reasons.push('Moderate conversion probability');
  } else {
    conversionChance = 'high';
    reasons.push('Generic/boring content = high conversion opportunity');
    reasons.push('They need help with email quality');
  }
  
  return {
    needsImprovement: conversionChance === 'high',
    conversionChance,
    reasons,
    strategy: conversionChance === 'low' ? 'Collaboration opportunity' : 'High conversion pitch',
    quality: 'Local analysis (DeepSeek unavailable) - Business Intelligence Score'
  };
}

// NEW: Batch analyze multiple emails together for efficiency
async function batchAnalyzeWelcomeSequences(emails, oauth2Client) {
  if (emails.length === 0) return [];
  
  console.log(`🚀 Batch analyzing ${emails.length} emails together for efficiency...`);
  
  try {
    // Get full email content for all emails in batch
    const emailContents = [];
    for (const email of emails) {
      try {
        const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
        const emailData = await gmail.users.messages.get({
          userId: 'me',
          id: email.id,
          format: 'full'
        });
        
        const body = extractEmailBody(emailData.data.payload);
        const subject = emailData.data.payload.headers.find(h => h.name === 'Subject')?.value || '';
        const from = emailData.data.payload.headers.find(h => h.name === 'From')?.value || '';
        
        emailContents.push({
          id: email.id,
          subject,
          from,
          body,
          originalEmail: email
        });
      } catch (error) {
        console.log(`⚠️ Error getting email ${email.id}: ${error.message}`);
      }
    }
    
    if (emailContents.length === 0) {
      console.log('❌ No email content retrieved for batch analysis');
      return [];
    }
    
    // Create batch prompt for DeepSeek
    const batchPrompt = `Analyze these ${emailContents.length} emails from the same domain for welcome sequence quality and business intelligence.

IMPORTANT: A "welcome sequence email" is ONLY an email that is part of a nurturing series for NEW subscribers. It should:
- Be sent automatically after signup
- Be part of a planned sequence (not just good ongoing content)
- Focus on onboarding and building initial relationship
- NOT be a regular newsletter, content update, or promotional email

For each email, provide:
1. Quality score (1-10)
2. Is it a welcome sequence email? (yes/no) - ONLY if it's clearly part of a new subscriber nurturing sequence
3. Email type (confirmation/double_opt_in/welcome_sequence/newsletter/ongoing_content/promotional)
4. Brief reason for score
5. Business opportunity (collaboration/improvement/high_conversion/none)

Focus on:
- Personal voice and genuine value
- Relationship building and strategic intent
- Conversion potential and sequence flow
- Whether this is ACTUALLY part of a nurturing email series for new subscribers

Email 1:
Subject: ${emailContents[0].subject}
From: ${emailContents[0].from}
Content: ${emailContents[0].body.substring(0, 800)}...

${emailContents.length > 1 ? `Email 2:
Subject: ${emailContents[1].subject}
From: ${emailContents[1].from}
Content: ${emailContents[1].body.substring(0, 800)}...` : ''}

${emailContents.length > 2 ? `Email 3:
Subject: ${emailContents[2].subject}
From: ${emailContents[2].from}
Content: ${emailContents[2].body.substring(0, 800)}...` : ''}

${emailContents.length > 3 ? `Email 4:
Subject: ${emailContents[3].subject}
From: ${emailContents[3].from}
Content: ${emailContents[3].body.substring(0, 800)}...` : ''}

${emailContents.length > 4 ? `Email 5:
Subject: ${emailContents[4].subject}
From: ${emailContents[4].from}
Content: ${emailContents[4].body.substring(0, 800)}...` : ''}

Format as JSON array:
[
  {
    "emailIndex": 1,
    "qualityScore": 8,
    "isWelcomeSequence": true,
    "emailType": "welcome_sequence",
    "reason": "Personal tone, valuable content, clear next steps",
    "businessOpportunity": "improvement"
  }
]`;

    const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
      model: 'deepseek-chat',
      messages: [
        {
          role: 'system',
          content: 'You are an expert email strategist. Analyze multiple emails for welcome sequence quality and business intelligence. Focus on sequence flow and conversion potential.'
        },
        {
          role: 'user',
          content: batchPrompt
        }
      ],
      max_tokens: 1200,
      temperature: 0.1
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 45000, // 45 second timeout for batch
      maxRedirects: 5
    });

    let responseContent = response.data.choices[0].message.content;
    
    // Clean up markdown formatting if present
    if (responseContent.includes('```json')) {
      responseContent = responseContent.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    }
    
    // Validate response content
    if (!responseContent || responseContent.trim().length === 0) {
      throw new Error('Empty response from DeepSeek API');
    }
    
    let batchResults;
    try {
      batchResults = JSON.parse(responseContent);
    } catch (parseError) {
      throw new Error(`Failed to parse DeepSeek response: ${parseError.message}`);
    }
    
    // Validate batch results structure
    if (!Array.isArray(batchResults)) {
      throw new Error('DeepSeek response is not an array');
    }
    
    console.log(`✅ Batch analysis successful for ${emails.length} emails`);
    
    // Convert batch results back to individual email analyses
    const analyses = [];
    for (let i = 0; i < emailContents.length; i++) {
      const emailContent = emailContents[i];
      const batchResult = batchResults[i] || batchResults.find(r => r.emailIndex === i + 1);
      
      if (batchResult && batchResult.qualityScore !== undefined) {
        const analysis = {
          id: emailContent.id,
          subject: emailContent.subject,
          from: emailContent.from,
          body: emailContent.body,
          needsImprovement: {
            needsImprovement: batchResult.qualityScore < 7,
            aiAnalysis: {
              qualityScore: batchResult.qualityScore || 0,
              emailType: batchResult.emailType || 'unknown',
              isWelcomeSequence: batchResult.isWelcomeSequence || false,
              businessOpportunity: batchResult.businessOpportunity || 'none',
              reason: batchResult.reason || 'No reason provided'
            }
          },
          isWelcomeSequence: {
            isWelcome: batchResult.isWelcomeSequence || false,
            confidence: (batchResult.qualityScore || 0) >= 7 ? 'high' : 'medium'
          }
        };
        
        analyses.push(analysis);
        
        // Log results
        if (batchResult.isWelcomeSequence) {
          console.log(`✅ Welcome sequence email: ${emailContent.subject} (Score: ${batchResult.qualityScore}/10)`);
        }
      } else {
        console.log(`⚠️ Skipping invalid batch result for email ${i + 1}`);
      }
    }
    
    return analyses;
    
  } catch (error) {
    console.log(`❌ Batch analysis failed: ${error.message}`);
    console.log('🔄 Falling back to individual analysis...');
    
    // Fallback to individual analysis if batch fails
    const fallbackAnalyses = [];
    for (const email of emails) {
      try {
        const analysis = await analyzeEmailContent(email.id, oauth2Client, 'inbox', true);
        fallbackAnalyses.push(analysis);
      } catch (error) {
        console.log(`⚠️ Fallback analysis failed for email ${email.id}: ${error.message}`);
      }
    }
    
    return fallbackAnalyses;
  }
}

// NEW: Quick local scan to identify potential welcome sequence emails
async function quickLocalScan(emails, oauth2Client) {
  console.log(`🔍 Quick local scan of ${emails.length} emails for welcome sequence indicators...`);
  
  const potentialWelcomeEmails = [];
  const regularEmails = [];
  
  for (const email of emails) {
    try {
      // Get email metadata for quick scan using Gmail API
      const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
      const emailData = await gmail.users.messages.get({
        userId: 'me',
        id: email.id,
        format: 'metadata',
        metadataHeaders: ['Subject']
      });
      
      const subject = emailData.data.payload.headers.find(h => h.name === 'Subject')?.value || '';
      const subjectLower = subject.toLowerCase();
      
      // Quick keyword-based detection using subject only (faster)
      const welcomeKeywords = [
        'welcome', 'welcome to', 'welcome aboard', 'welcome to the family',
        'get started', 'getting started', 'first step', 'first lesson',
        'here\'s what\'s next', 'what to expect', 'your journey begins',
        'thank you for joining', 'glad you\'re here', 'excited to have you',
        'let\'s begin', 'ready to start', 'your first', 'introduction'
      ];
      
      const confirmationKeywords = [
        'confirm', 'confirmation', 'verify', 'verification', 'activate',
        'click to confirm', 'please confirm', 'confirm your email'
      ];
      
      const hasWelcomeKeywords = welcomeKeywords.some(keyword => 
        subjectLower.includes(keyword)
      );
      
      const hasConfirmationKeywords = confirmationKeywords.some(keyword => 
        subjectLower.includes(keyword)
      );
      
      // More conservative scoring system - only flag emails that are CLEARLY welcome sequences
      let score = 0;
      if (hasWelcomeKeywords) score += 2; // Reduced from 3 to 2
      if (hasConfirmationKeywords) score += 0; // Don't count confirmations as welcome sequences
      if (subject.length > 20) score += 0; // Don't count long subjects as welcome indicators
      if (subject.length > 40) score += 0; // Don't count very long subjects as welcome indicators
      
      // Only flag emails that are VERY likely to be welcome sequences
      if (score >= 2 && hasWelcomeKeywords) {
        potentialWelcomeEmails.push({ ...email, localScore: score, subject });
      } else {
        regularEmails.push({ ...email, localScore: score, subject });
      }
      
    } catch (error) {
      console.log(`⚠️ Error in quick scan for email ${email.id}: ${error.message}`);
      // If we can't scan it, treat as regular email
      regularEmails.push({ ...email, localScore: 0, subject: 'Unknown' });
    }
  }
  
  console.log(`🎯 Quick scan results: ${potentialWelcomeEmails.length} potential welcome emails, ${regularEmails.length} regular emails`);
  
  return {
    potentialWelcomeEmails: potentialWelcomeEmails.sort((a, b) => b.localScore - a.localScore),
    regularEmails
  };
}

// Main function to check all signup emails
async function checkSignupEmails() {
  console.log('🚀 Phase 3: Checking Gmail for signup emails...\n');
  
  // Initialize new modules
  const haramFilter = new HaramFilter();
  const leadMagnetDetector = new LeadMagnetDetector();
  const loomAssigner = new LoomAssigner();
  
  // Get domains from our signup results
  const signupResults = await loadSignupResults();
  if (!signupResults || signupResults.length === 0) {
    console.log('❌ No signup results found. Run phase2.js first to collect signups.');
    return;
  }

  console.log(`📋 Found ${signupResults.length} signup results to check\n`);

  // Authenticate with Gmail
  const oauth2Client = await getGmailAuth();
  if (!oauth2Client) {
    await authenticateGmail();
    return;
  }

  // Check emails from each domain
  for (const result of signupResults) {
    const domain = extractDomain(result.url);
    if (!domain) continue;

    try {
      console.log(`\n🔍 Checking emails from: ${domain}`);
      
      // Intelligent rate limiting: longer delays for domains with many emails
      const rateLimitDelay = Math.min(1000 + (signupResults.indexOf(result) * 200), 3000); // Max 3 seconds
      await new Promise(resolve => setTimeout(resolve, rateLimitDelay));
      
      const emailResults = await checkEmailsFromDomain(domain, oauth2Client);
      
      if (emailResults.totalEmails > 0) {
        console.log(`📧 ${domain}: ${emailResults.inboxEmails.length} inbox, ${emailResults.spamEmails.length} spam`);
        
        // HYBRID APPROACH: Quick local scan + Batch AI analysis for efficiency
        const emailsToAnalyze = emailResults.inboxEmails.slice(0, 15);
        const laterEmails = emailResults.inboxEmails.slice(15);
        
        console.log(`🔍 Step 1: Quick local scan of first ${emailsToAnalyze.length} emails...`);
        
        // Step 1: Quick local scan to identify promising emails
        const scanResults = await quickLocalScan(emailsToAnalyze, oauth2Client);
        const potentialWelcomeEmails = scanResults.potentialWelcomeEmails;
        const regularEmails = scanResults.regularEmails;
        
        console.log(`🎯 Quick scan identified ${potentialWelcomeEmails.length} potential welcome emails`);
        
        const welcomeSequenceEmails = [];
        const allEmailAnalyses = [];
        
        // Step 2: Batch AI analysis on promising emails (max 5 at once for efficiency)
        if (potentialWelcomeEmails.length > 0) {
          const batchSize = 5; // Process 5 emails at once
          for (let i = 0; i < potentialWelcomeEmails.length; i += batchSize) {
            const batch = potentialWelcomeEmails.slice(i, i + batchSize);
            console.log(`🚀 Batch AI analysis ${Math.floor(i/batchSize) + 1}: analyzing ${batch.length} promising emails...`);
            
            try {
              const batchAnalyses = await batchAnalyzeWelcomeSequences(batch, oauth2Client);
              if (batchAnalyses && batchAnalyses.length > 0) {
                allEmailAnalyses.push(...batchAnalyses);
                emailAnalysis.successful.push(...batchAnalyses);
                
                // Identify welcome sequence emails from batch results
                for (const analysis of batchAnalyses) {
                  if (analysis.needsImprovement?.aiAnalysis?.emailType === 'welcome_sequence' || 
                      analysis.needsImprovement?.aiAnalysis?.emailType === 'double_opt_in') {
                    welcomeSequenceEmails.push(analysis);
                    emailAnalysis.welcomeSequences.push(analysis);
                    
                    // Log whether it's good or needs improvement
                    const qualityScore = analysis.needsImprovement?.aiAnalysis?.qualityScore || 0;
                    const isGood = qualityScore >= 7;
                    const status = isGood ? '✅ GOOD' : '⚠️ NEEDS IMPROVEMENT';
                    console.log(`${status} Welcome sequence email: ${analysis.subject} (Score: ${qualityScore}/10)`);
                  }
                }
              }
              
              // Rate limiting between batches to avoid API quotas
              if (i + batchSize < potentialWelcomeEmails.length) {
                await new Promise(resolve => setTimeout(resolve, 500));
              }
            } catch (batchError) {
              console.log(`⚠️ Batch analysis failed for ${domain}: ${batchError.message}`);
              // Continue with other batches
            }
          }
        }
        
        // Step 3: Fast local analysis for remaining emails (regular + later emails)
        const remainingEmails = [...regularEmails, ...laterEmails];
        if (remainingEmails.length > 0) {
          console.log(`⚡ Fast local analysis of ${remainingEmails.length} remaining emails...`);
          for (const email of remainingEmails) {
            try {
              const analysis = await analyzeEmailContent(email.id, oauth2Client, 'inbox', false);
              allEmailAnalyses.push(analysis);
              emailAnalysis.successful.push(analysis);
            } catch (emailError) {
              console.log(`⚠️ Email analysis failed for ${email.id}: ${emailError.message}`);
            }
          }
        }
        
        console.log(`🎯 Found ${welcomeSequenceEmails.length} welcome sequence emails through hybrid analysis`);
        console.log(`📊 Total emails analyzed: ${allEmailAnalyses.length} (${potentialWelcomeEmails.length} with AI batch, ${remainingEmails.length} local only)`);
        console.log(`⚡ Speed improvement: ~${Math.ceil(potentialWelcomeEmails.length / 5)}x faster than individual AI calls`);

        // Analyze spam emails (pitch opportunity!)
        for (const email of emailResults.spamEmails) {
          try {
            const analysis = await analyzeEmailContent(email.id, oauth2Client, 'spam', false);
            emailAnalysis.spamDetected.push(analysis);
            
            console.log(`🚨 SPAM DETECTED from ${domain}! Pitch your "get out of spam" service!`);
          } catch (spamError) {
            console.log(`⚠️ Spam email analysis failed for ${email.id}: ${spamError.message}`);
          }
        }
      } else {
        emailAnalysis.noResponse.push({
          domain,
          url: result.url,
          reason: 'No emails received after signup'
        });
      }
    } catch (domainError) {
      console.log(`❌ Error processing domain ${domain}: ${domainError.message}`);
      emailAnalysis.noResponse.push({
        domain,
        url: result.url,
        reason: `Error: ${domainError.message}`
      });
      
      // Exponential backoff for failed domains
      const backoffDelay = Math.min(2000 * Math.pow(2, Math.min(signupResults.indexOf(result) || 0, 3)), 10000);
      await new Promise(resolve => setTimeout(resolve, backoffDelay));
    }
  }

  // Progress summary after main email processing
  console.log('\n🎯 MAIN EMAIL PROCESSING COMPLETE!');
  console.log('=====================================');
  console.log(`📧 Domains processed: ${signupResults.length}`);
  console.log(`✅ Successful deliveries: ${emailAnalysis.successful.length}`);
  console.log(`🚨 Spam detected: ${emailAnalysis.spamDetected.length}`);
  console.log(`📨 Welcome sequences found: ${emailAnalysis.welcomeSequences.length}`);
  console.log(`❌ No response: ${emailAnalysis.noResponse.length}`);
  console.log(`🔍 Smart matches: ${emailAnalysis.smartMatches.length}`);
  
  // Show what domains have what status
  if (emailAnalysis.successful.length > 0) {
    console.log('\n📊 DOMAIN STATUS BREAKDOWN:');
    const domainStatuses = new Map();
    
    for (const email of emailAnalysis.successful) {
      const domain = extractDomain(email.from);
      if (domain) {
        if (!domainStatuses.has(domain)) {
          domainStatuses.set(domain, {
            emails: [],
            welcomeSequences: [],
            spam: []
          });
        }
        
        const status = domainStatuses.get(domain);
        status.emails.push(email);
        
        if (email.isWelcomeSequence?.isWelcome) {
          status.welcomeSequences.push(email);
        }
      }
    }
    
    for (const [domain, status] of domainStatuses) {
      const welcomeCount = status.welcomeSequences.length;
      const totalEmails = status.emails.length;
      
      if (welcomeCount === 0) {
        console.log(`   • ${domain}: NO WELCOME SEQUENCE (${totalEmails} emails)`);
      } else if (welcomeCount === 1) {
        console.log(`   • ${domain}: NO WELCOME SEQUENCE (${welcomeCount} single email, not a sequence)`);
      } else {
        const hasWeak = status.welcomeSequences.some(e => e.needsImprovement?.needsImprovement);
        const statusText = hasWeak ? 'WEAK WELCOME SEQUENCE' : 'GOOD WELCOME SEQUENCE';
        console.log(`   • ${domain}: ${statusText} (${welcomeCount} emails)`);
      }
    }
  }

  // Smart domain matching ONLY for domains with no emails found (different sending domains)
  const domainsWithNoEmails = signupResults
    .map(result => extractDomain(result.url))
    .filter(domain => domain && emailAnalysis.noResponse.some(nr => nr.domain === domain));
  
  if (domainsWithNoEmails.length > 0) {
    console.log(`\n🔍 Smart domain matching: Checking ${domainsWithNoEmails.length} domains with no emails...`);
    
    const signupDomainsMap = new Map();
    domainsWithNoEmails.forEach(domain => {
      const signupData = signupResults.find(result => extractDomain(result.url) === domain);
      // Extract lead magnet name from the signup result
      const leadMagnetName = signupData?.leadMagnetName || 
                             (signupData?.url ? extractLeadMagnetFromUrl(signupData.url) : '');
      signupDomainsMap.set(domain, {
        leadMagnetName: leadMagnetName
      });
    });
    
    const potentialMatches = await findEmailsFromDifferentDomains(signupDomainsMap, oauth2Client);
    
    // Process any matches found
    for (const [signupDomain, matches] of potentialMatches) {
      if (matches.length > 0) {
        console.log(`✅ Found potential sending domain for ${signupDomain}:`, matches);
        
        // Get emails from the sending domain
        for (const match of matches) {
          const sendingDomain = match.senderDomain;
          console.log(`🔍 Checking emails from sending domain: ${sendingDomain}`);
          
          const sendingEmailResults = await checkEmailsFromDomain(sendingDomain, oauth2Client);
          
          if (sendingEmailResults.totalEmails > 0) {
            // Analyze these emails as if they came from the signup domain
            for (const email of sendingEmailResults.inboxEmails) {
              const analysis = await analyzeEmailContent(email.id, oauth2Client, 'inbox');
              analysis.originalSignupDomain = signupDomain; // Track the relationship
              emailAnalysis.successful.push(analysis);
              
              if (analysis.isWelcomeSequence.isWelcome) {
                emailAnalysis.welcomeSequences.push(analysis);
              }
            }
            
            for (const email of sendingEmailResults.spamEmails) {
              const analysis = await analyzeEmailContent(email.id, oauth2Client, 'spam');
              analysis.originalSignupDomain = signupDomain; // Track the relationship
              emailAnalysis.spamDetected.push(analysis);
              
              console.log(`🚨 SPAM DETECTED from ${sendingDomain} (sending for ${signupDomain})! Pitch your "get out of spam" service!`);
            }
            
            // Remove from noResponse since we found emails
            emailAnalysis.noResponse = emailAnalysis.noResponse.filter(nr => nr.domain !== signupDomain);
            
            // Store the smart match with evidence
            emailAnalysis.smartMatches.push({
              originalSignupDomain: signupDomain,
              sendingDomain: sendingDomain,
              confidence: match.confidence,
              matchReason: match.matchReason,
              evidence: match.evidence
            });
            
            console.log(`✅ Successfully matched ${signupDomain} to sending domain ${sendingDomain}`);
          }
        }
      }
    }
  }

  // Now detect founder names for all sites
  console.log('\n🔍 Starting founder name detection...');
  
  // Automatic founder extraction will happen at the end via email analysis
  console.log('📧 Founder names will be automatically extracted from email data...');
  
  // Process the emails we found
  console.log('\n📊 Processing found emails...');
  
  // Generate comprehensive report
  await generateEmailReport();
  
  // Final summary and next steps
  await generateFinalSummary();
  
  // 📸 CAPTURE GMAIL SCREENSHOTS FOR OUTREACH
  console.log('\n📸 Starting Gmail screenshot capture for outreach...');
  await captureGmailEmailScreenshots();
  
  console.log('\n✅ Phase 3 Complete! Email analysis + screenshots generated.');
}

// Generate final summary with actionable insights
async function generateFinalSummary() {
  console.log('\n🎯 FINAL ANALYSIS SUMMARY');
  console.log('==========================');
  
  // Count domains by status
  const domainStatuses = new Map();
  const processedDomains = new Set();
  
  // Count from successful emails
  for (const email of emailAnalysis.successful) {
    const domain = extractDomain(email.from);
    if (domain && !processedDomains.has(domain)) {
      processedDomains.add(domain);
      
      if (email.isWelcomeSequence?.isWelcome) {
        const welcomeCount = emailAnalysis.welcomeSequences.filter(e => 
          extractDomain(e.from) === domain
        ).length;
        
        if (welcomeCount === 1) {
          domainStatuses.set(domain, 'NO_WELCOME_SEQUENCE');
        } else if (welcomeCount >= 2) {
          const hasWeak = emailAnalysis.welcomeSequences.filter(e => 
            extractDomain(e.from) === domain
          ).some(e => e.needsImprovement?.needsImprovement);
          domainStatuses.set(domain, hasWeak ? 'WEAK_WELCOME_SEQUENCE' : 'GOOD_WELCOME_SEQUENCE');
        }
      } else {
        domainStatuses.set(domain, 'NO_WELCOME_SEQUENCE');
      }
    }
  }
  
  // Count from spam
  for (const email of emailAnalysis.spamDetected) {
    const domain = extractDomain(email.from);
    if (domain && !processedDomains.has(domain)) {
      processedDomains.add(domain);
      domainStatuses.set(domain, 'IN_SPAM');
    }
  }
  
  // Count from no response
  for (const noResponse of emailAnalysis.noResponse) {
    if (!processedDomains.has(noResponse.domain)) {
      processedDomains.add(noResponse.domain);
      domainStatuses.set(noResponse.domain, 'NO_RESPONSE');
    }
  }
  
  // Generate summary
  const summary = {
    total: domainStatuses.size,
    inSpam: Array.from(domainStatuses.values()).filter(s => s === 'IN_SPAM').length,
    weakWelcome: Array.from(domainStatuses.values()).filter(s => s === 'WEAK_WELCOME_SEQUENCE').length,
    goodWelcome: Array.from(domainStatuses.values()).filter(s => s === 'GOOD_WELCOME_SEQUENCE').length,
    noWelcome: Array.from(domainStatuses.values()).filter(s => s === 'NO_WELCOME_SEQUENCE').length,
    noResponse: Array.from(domainStatuses.values()).filter(s => s === 'NO_RESPONSE').length
  };
  
  console.log(`📊 TOTAL DOMAINS ANALYZED: ${summary.total}`);
  console.log(`🚨 IN SPAM (Pitch deliverability service): ${summary.inSpam}`);
  console.log(`⚠️ WEAK WELCOME SEQUENCE (Pitch improvement service): ${summary.weakWelcome}`);
  console.log(`✅ GOOD WELCOME SEQUENCE (No action needed): ${summary.goodWelcome}`);
  console.log(`❌ NO WELCOME SEQUENCE (Pitch creation service): ${summary.noWelcome}`);
  console.log(`📭 NO RESPONSE (Check manually): ${summary.noResponse}`);
  
  // Show specific domains for each category
  console.log('\n🎯 ACTIONABLE OPPORTUNITIES:');
  
  if (summary.inSpam > 0) {
    console.log('\n🚨 SPAM OPPORTUNITIES (High conversion potential!):');
    for (const [domain, status] of domainStatuses) {
      if (status === 'IN_SPAM') {
        console.log(`   • ${domain} - Pitch your "get out of spam" service`);
      }
    }
  }
  
  if (summary.weakWelcome > 0) {
    console.log('\n⚠️ WEAK WELCOME SEQUENCES (Improvement opportunities):');
    for (const [domain, status] of domainStatuses) {
      if (status === 'WEAK_WELCOME_SEQUENCE') {
        console.log(`   • ${domain} - Pitch your sequence improvement service`);
      }
    }
  }
  
  if (summary.noWelcome > 0) {
    console.log('\n❌ NO WELCOME SEQUENCES (Creation opportunities):');
    for (const [domain, status] of domainStatuses) {
      if (status === 'NO_WELCOME_SEQUENCE') {
        console.log(`   • ${domain} - Pitch your sequence creation service`);
      }
    }
  }
  
  console.log('\n💡 NEXT STEPS:');
  console.log('   1. Check the generated CSV files for detailed data');
  console.log('   2. Focus on SPAM opportunities first (highest conversion)');
  console.log('   3. Then target WEAK sequences (improvement service)');
  console.log('   4. Finally, NO WELCOME sequences (creation service)');
  console.log('   5. Use the personalized outreach templates in the CSV files');
  
  // Save final summary
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const finalSummary = {
    timestamp: new Date().toISOString(),
    summary,
    domainStatuses: Object.fromEntries(domainStatuses),
    recommendations: {
      highPriority: summary.inSpam > 0 ? 'SPAM opportunities' : 'WEAK sequences',
      mediumPriority: summary.weakWelcome > 0 ? 'WEAK sequences' : 'NO sequences',
      lowPriority: summary.noWelcome > 0 ? 'NO sequences' : 'None'
    }
  };
  
  await fs.writeFile(`final-summary-${timestamp}.json`, JSON.stringify(finalSummary, null, 2));
  console.log(`\n📁 Final summary saved to: final-summary-${timestamp}.json`);
  
  // 🎯 AUTOMATIC FOUNDER EXTRACTION & SPREADSHEET GENERATION
  await generateFounderSpreadsheet(timestamp);
}

// Automatic founder extraction from email data and spreadsheet generation
async function generateFounderSpreadsheet(timestamp) {
  console.log('\n📊 GENERATING FOUNDER NAMES SPREADSHEET...');
  console.log('===========================================');
  console.log('💡 Note: Email bodies are truncated in current data, so sign-off detection is limited.');
  console.log('   Founder names are extracted from "from" fields and email headers.');
  
  const founderSpreadsheetData = [];
  const processedDomains = new Set();
  
  // Extract founder names from email analysis data
  try {
    // Check if we have email analysis files
    const files = await fs.readdir('.');
    const emailAnalysisFiles = files.filter(f => f.startsWith('email-analysis-') && f.endsWith('.json'));
    
    if (emailAnalysisFiles.length === 0) {
      console.log('❌ No email analysis files found. Cannot extract founder names.');
      return;
    }
    
    // Process the most recent email analysis file
    const latestFile = emailAnalysisFiles.sort().pop();
    console.log(`📖 Reading email data from: ${latestFile}`);
    
    const emailData = JSON.parse(await fs.readFile(latestFile, 'utf8'));
    
    // Extract unique founder names from email "from" fields
    for (const email of emailData) {
      if (!email.from) continue;
      
      const domain = extractEmailDomain(email.from);
      if (!domain || processedDomains.has(domain)) continue;
      
      processedDomains.add(domain);
      
      // Extract founder name using enhanced method (from field + sign-offs)
      const founderInfo = await extractFounderWithSignOffs(domain, emailData);
      
      if (founderInfo) {
        // Get lead magnet info
        const leadMagnet = getLeadMagnetForDomain(domain);
        
        founderSpreadsheetData.push({
          domain,
          fullName: founderInfo.fullName,
          firstName: founderInfo.firstName,
          lastName: founderInfo.lastName,
          email: founderInfo.email,
          leadMagnet: leadMagnet || 'Unknown Lead Magnet'
        });
        
        console.log(`✅ Extracted: ${founderInfo.fullName} from ${domain}`);
      } else {
        // Check if this is a generic business name
        const fromField = email.from;
        if (fromField.includes('Pave Your Way') || fromField.includes('hello@')) {
          console.log(`ℹ️  Generic business name for: ${domain} (no individual founder)`);
        } else {
          console.log(`❌ No founder name found for: ${domain}`);
        }
      }
    }
    
    // Generate CSV spreadsheet
    if (founderSpreadsheetData.length > 0) {
      const csvHeader = 'Domain,Full Name,First Name,Last Name,Email,Lead Magnet\n';
      const csvRows = founderSpreadsheetData.map(founder => 
        `${founder.domain},"${founder.fullName}","${founder.firstName}","${founder.lastName}",${founder.email},"${founder.leadMagnet}"`
      ).join('\n');
      
      const csvContent = csvHeader + csvRows;
      const filename = `founder-names-spreadsheet-${timestamp}.csv`;
      
      await fs.writeFile(filename, csvContent);
      
      console.log(`\n🎯 FOUNDER NAMES EXTRACTED SUCCESSFULLY!`);
      console.log('=========================================');
      
      founderSpreadsheetData.forEach((founder, index) => {
        console.log(`${index + 1}. ${founder.domain}`);
        console.log(`   Full Name: ${founder.fullName}`);
        console.log(`   First Name: ${founder.firstName}`);
        console.log(`   Last Name: ${founder.lastName}`);
        console.log(`   Email: ${founder.email}`);
        console.log(`   Lead Magnet: ${founder.leadMagnet}`);
        console.log('   ---');
      });
      
      console.log(`\n📊 Total founders extracted: ${founderSpreadsheetData.length}`);
      console.log(`💾 Spreadsheet saved to: ${filename}`);
      console.log(`📈 Ready to import into Excel/Google Sheets!`);
      
    } else {
      console.log('❌ No founder names could be extracted from email data.');
    }
    
  } catch (error) {
    console.error('❌ Error generating founder spreadsheet:', error.message);
  }
}

// Extract domain from email address
function extractEmailDomain(emailString) {
  try {
    const match = emailString.match(/@([^>]+)/);
    return match ? match[1].trim() : null;
  } catch (error) {
    return null;
  }
}

// Extract founder info from email "from" field
function extractFounderFromEmail(fromField) {
  try {
    let founderName = '';
    let email = '';
    
    // Extract email address
    const emailMatch = fromField.match(/<([^>]+)>/);
    email = emailMatch ? emailMatch[1] : '';
    
    // Extract name from different formats
    if (fromField.includes('"') && fromField.includes('<')) {
      // Format: "Name | Business" <email@domain.com>
      const nameMatch = fromField.match(/"([^"|]+)/);
      if (nameMatch) {
        founderName = nameMatch[1].split('|')[0].trim(); // Remove business name after |
      }
    } else if (fromField.includes('<')) {
      // Format: Name <email@domain.com>
      const nameMatch = fromField.match(/^([^<]+)/);
      if (nameMatch) {
        founderName = nameMatch[1].trim();
      }
    } else {
      // Format: email@domain.com
      return null;
    }
    
    if (!founderName || founderName.toLowerCase().includes('pave your way')) {
      // Skip generic business names
      return null;
    }
    
    // Split into first and last name
    const nameParts = founderName.split(' ').filter(part => part.length > 0);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    
    return {
      fullName: founderName,
      firstName,
      lastName,
      email
    };
    
  } catch (error) {
    return null;
  }
}

// Enhanced founder extraction that looks for sign-offs in email bodies
async function extractFounderWithSignOffs(domain, emailData) {
  try {
    // First try to get founder from "from" field
    const domainEmails = emailData.filter(email => {
      if (!email.from) return false;
      const emailDomain = extractEmailDomain(email.from);
      return emailDomain === domain;
    });
    
    if (domainEmails.length === 0) {
      return null;
    }
    
    // Try to extract from "from" field first
    const founderFromField = extractFounderFromEmail(domainEmails[0].from);
    if (founderFromField && founderFromField.firstName) {
      return founderFromField;
    }
    
    // If no name found in "from" field, search for sign-offs in email bodies
    console.log(`🔍 No founder name in "from" field for ${domain}, searching for sign-offs...`);
    
    const signOffPatterns = [
      /best\s+regards,?\s+([a-z]+(?:\s+[a-z]+)?)/i,
      /cheers,?\s+([a-z]+(?:\s+[a-z]+)?)/i,
      /sincerely,?\s+([a-z]+(?:\s+[a-z]+)?)/i,
      /thanks,?\s+([a-z]+(?:\s+[a-z]+)?)/i,
      /regards,?\s+([a-z]+(?:\s+[a-z]+)?)/i,
      /yours,?\s+([a-z]+(?:\s+[a-z]+)?)/i,
      /warmly,?\s+([a-z]+(?:\s+[a-z]+)?)/i,
      /kindly,?\s+([a-z]+(?:\s+[a-z]+)?)/i,
      /-?\s*([a-z]+(?:\s+[a-z]+)?)\s*$/im,  // Name at end of email
      /^([a-z]+(?:\s+[a-z]+)?)\s*$/im        // Name on its own line
    ];
    
    // Search through multiple emails for sign-offs
    for (const email of domainEmails.slice(0, 10)) { // Check first 10 emails
      if (!email.body) continue;
      
      const bodyText = email.body.toLowerCase();
      
      for (const pattern of signOffPatterns) {
        const match = bodyText.match(pattern);
        if (match && match[1]) {
          const potentialName = match[1].trim();
          
          // Validate the name (should be 2-4 words, not too long)
          if (potentialName.length >= 2 && potentialName.length <= 30 && 
              !potentialName.includes('http') && !potentialName.includes('www') &&
              !potentialName.includes('@') && !potentialName.includes('.com')) {
            
            console.log(`✅ Found founder name in sign-off: "${potentialName}" from ${domain}`);
            
            // Split into first and last name
            const nameParts = potentialName.split(' ').filter(part => part.length > 0);
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || '';
            
            return {
              fullName: potentialName,
              firstName,
              lastName,
              email: domainEmails[0].from.match(/<([^>]+)>/)?.[1] || '',
              source: 'Email sign-off detection'
            };
          }
        }
      }
    }
    
    console.log(`❌ No founder name found in sign-offs for ${domain}`);
    return null;
    
  } catch (error) {
    console.error(`Error extracting founder with sign-offs for ${domain}:`, error.message);
    return null;
  }
}

// Get lead magnet for domain (enhanced mapping)
function getLeadMagnetForDomain(domain) {
  const leadMagnets = {
    'ninetyfourmarketing.com': 'Marketing Strategy Guide',
    'buildonyoutube.com': 'YouTube Success Blueprint', 
    'mywifequitherjob.com': 'Financial Freedom Course',
    'paveyourway.com': 'Business Growth Guide',
    'wthncoaching.com': 'Coaching Program'
  };
  
  return leadMagnets[domain] || `Lead Magnet from ${domain}`;
}

// Get founder name from email data for outreach generation
async function getFounderNameFromEmailData(domain) {
  try {
    // Check if we have email analysis files
    const files = await fs.readdir('.');
    const emailAnalysisFiles = files.filter(f => f.startsWith('email-analysis-') && f.endsWith('.json'));
    
    if (emailAnalysisFiles.length === 0) {
      return 'there'; // Fallback if no email data
    }
    
    // Process the most recent email analysis file
    const latestFile = emailAnalysisFiles.sort().pop();
    const emailData = JSON.parse(await fs.readFile(latestFile, 'utf8'));
    
    // Find emails from this domain
    const domainEmails = emailData.filter(email => {
      if (!email.from) return false;
      const emailDomain = extractEmailDomain(email.from);
      return emailDomain === domain;
    });
    
    if (domainEmails.length === 0) {
      return 'there'; // No emails from this domain
    }
    
    // Extract founder name using enhanced method (from field + sign-offs)
    const founderInfo = await extractFounderWithSignOffs(domain, emailData);
    
    if (founderInfo && founderInfo.firstName) {
      return founderInfo.firstName; // Use first name for personalization
    } else if (founderInfo && founderInfo.fullName) {
      return founderInfo.fullName; // Use full name if no first name
    } else {
      return 'there'; // Fallback
    }
    
  } catch (error) {
    console.error(`Error getting founder name for ${domain}:`, error.message);
    return 'there'; // Fallback
  }
}

// Extract domain from URL
function extractDomain(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace('www.', '');
  } catch (error) {
    return null;
  }
}

// Detect founder names from website content
async function detectFounderNames(page, domain, url) {
  console.log(`🔍 Detecting founder names for: ${domain}`);
  
  try {
    // Strategy 1: Check current page for obvious founder mentions
    let founderInfo = await checkCurrentPageForFounders(page);
    
    // Strategy 2: If no founder found, try about/team pages
    if (!founderInfo.found) {
      founderInfo = await checkAboutPagesForFounders(page, domain);
    }
    
    // Strategy 3: Check contact pages and social links
    if (!founderInfo.found) {
      founderInfo = await checkContactAndSocialForFounders(page, domain);
    }
    
    // Strategy 4: Use AI to analyze page content for founder mentions
    if (!founderInfo.found) {
      founderInfo = await useAIForFounderDetection(page, domain);
    }
    
    // Store results
    if (founderInfo.found) {
      founderData.found.push({
        domain,
        url,
        founder: founderInfo.founder,
        confidence: founderInfo.confidence,
        source: founderInfo.source,
        method: founderInfo.method
      });
      console.log(`✅ Founder found: ${founderInfo.founder} (${founderInfo.confidence}% confidence)`);
    } else {
      founderData.notFound.push({
        domain,
        url,
        reason: 'No founder information detected'
      });
      console.log(`❌ No founder found for: ${domain}`);
    }
    
    return founderInfo;
  } catch (error) {
    console.error(`❌ Error detecting founder for ${domain}:`, error.message);
    return { found: false, error: error.message };
  }
}

// Check current page for founder mentions
async function checkCurrentPageForFounders(page) {
  try {
    // Look for obvious founder mentions in text
    const founderText = await page.evaluate(() => {
      const bodyText = document.body.innerText.toLowerCase();
      const founderPatterns = [
        /founded by\s+([a-z]+ [a-z]+)/i,
        /created by\s+([a-z]+ [a-z]+)/i,
        /ceo\s+([a-z]+ [a-z]+)/i,
        /founder\s+([a-z]+ [a-z]+)/i,
        /([a-z]+ [a-z]+)\s+is the founder/i,
        /([a-z]+ [a-z]+)\s+founded/i,
        /meet\s+([a-z]+ [a-z]+)/i,
        /introducing\s+([a-z]+ [a-z]+)/i
      ];
      
      for (const pattern of founderPatterns) {
        const match = bodyText.match(pattern);
        if (match && match[1]) {
          return match[1];
        }
      }
      
      return null;
    });
    
    if (founderText) {
      return {
        found: true,
        founder: founderText,
        confidence: 90,
        source: 'Page text pattern',
        method: 'Pattern matching'
      };
    }
    
    // Check for founder-related HTML elements
    const founderElements = await page.evaluate(() => {
      const selectors = [
        '[class*="founder"]',
        '[class*="team"]',
        '[class*="about"]',
        '[id*="founder"]',
        '[id*="team"]',
        '[id*="about"]',
        'h1, h2, h3'
      ];
      
      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        for (const element of elements) {
          const text = element.textContent.trim();
          if (text && text.length < 100 && /[A-Z][a-z]+ [A-Z][a-z]+/.test(text)) {
            return text;
          }
        }
      }
      
      return null;
    });
    
    if (founderElements) {
      return {
        found: true,
        founder: founderElements,
        confidence: 75,
        source: 'HTML elements',
        method: 'Element selection'
      };
    }
    
    return { found: false };
  } catch (error) {
    return { found: false, error: error.message };
  }
}

// Check about/team pages for founder information
async function checkAboutPagesForFounders(page, domain) {
  const aboutPages = [
    '/about', '/about-us', '/team', '/our-team', 
    '/founder', '/founders', '/leadership', '/meet-the-team'
  ];
  
  for (const aboutPage of aboutPages) {
    try {
      const aboutUrl = `https://${domain}${aboutPage}`;
      console.log(`  🔍 Checking: ${aboutUrl}`);
      
      await page.goto(aboutUrl, { waitUntil: 'networkidle2', timeout: 10000 });
      await page.waitForTimeout(2000);
      
      const founderInfo = await checkCurrentPageForFounders(page);
      if (founderInfo.found) {
        founderInfo.source = `About page: ${aboutPage}`;
        founderInfo.confidence += 10; // Higher confidence from dedicated page
        return founderInfo;
      }
    } catch (error) {
      // Continue to next page if this one fails
      continue;
    }
  }
  
  return { found: false };
}

// Check contact pages and social links for founder info
async function checkContactAndSocialForFounders(page, domain) {
  try {
    // Try contact page
    const contactUrl = `https://${domain}/contact`;
    await page.goto(contactUrl, { waitUntil: 'networkidle2', timeout: 10000 });
    await page.waitForTimeout(2000);
    
    const founderInfo = await checkCurrentPageForFounders(page);
    if (founderInfo.found) {
      founderInfo.source = 'Contact page';
      return founderInfo;
    }
    
    // Check social media links for founder names
    const socialInfo = await page.evaluate(() => {
      const socialLinks = document.querySelectorAll('a[href*="linkedin.com"], a[href*="twitter.com"]');
      for (const link of socialLinks) {
        const href = link.href;
        if (href.includes('linkedin.com/in/')) {
          const match = href.match(/\/in\/([^\/]+)/);
          if (match && match[1]) {
            // Convert linkedin slug to readable name
            const name = match[1].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            return name;
          }
        }
      }
      return null;
    });
    
    if (socialInfo) {
      return {
        found: true,
        founder: socialInfo,
        confidence: 70,
        source: 'Social media links',
        method: 'Social profile extraction'
      };
    }
    
    return { found: false };
  } catch (error) {
    return { found: false, error: error.message };
  }
}

// Use AI to analyze page content for founder mentions
async function useAIForFounderDetection(page, domain) {
  try {
    const pageContent = await page.evaluate(() => document.body.innerText);
    const trimmedContent = pageContent.substring(0, 3000); // First 3000 chars
    
    const prompt = `
You are analyzing a website to find the founder's name. Here's the page content:

"${trimmedContent}"

Based on this content, who is the founder or CEO of this business? 
If you can't find a clear founder, respond with "NO_FOUNDER_FOUND".

Format your response as: "FOUNDER: [Full Name]" or "NO_FOUNDER_FOUND"
`;

    const response = await axios.post(DEEPSEEK_API_URL, {
      model: "deepseek-chat",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 100,
      temperature: 0.1
    }, {
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    const aiResponse = response.data.choices[0].message.content;
    
    if (aiResponse.includes('FOUNDER:')) {
      const founderName = aiResponse.split('FOUNDER:')[1].trim();
      return {
        found: true,
        founder: founderName,
        confidence: 85,
        source: 'AI analysis',
        method: 'DeepSeek AI'
      };
    }
    
    return { found: false };
  } catch (error) {
    console.error('❌ AI founder detection failed:', error.message);
    return { found: false, error: error.message };
  }
}

// Load signup results from phase2.js output
async function loadSignupResults() {
  console.log('🔍 Loading signup results...');
  
  // Skip CSV and go straight to text file for testing
  console.log('📁 Loading from text file directly...');
  try {
    const textPath = path.join(__dirname, 'leads-signed-up.txt');
    console.log('📁 Looking for text file:', textPath);
    const content = await fs.readFile(textPath, 'utf-8');
    
    console.log('📄 File content loaded, processing lines...');
    const lines = content.split('\n').filter(line => line.trim());
    console.log('📊 Found', lines.length, 'lines');
    
    const results = lines.map(line => {
      console.log('🔍 Processing line:', line);
      const match = line.match(/=> (.+) => ✅ OPTED IN/);
      console.log('🎯 Match result:', match);
      return match ? { url: line.split(' => ')[0], result: '✅ OPTED IN' } : null;
    }).filter(Boolean);
    
    console.log('✅ Processed results:', results.length);
    return results;
     } catch (fallbackError) {
     console.log('❌ Text file error:', fallbackError.message);
     console.log('❌ No signup results found. Run phase2.js first.');
     return [];
   }
}

// Determine status for each domain
function determineDomainStatus(domain) {
  const domainSpam = emailAnalysis.spamDetected.filter(email => 
    email.from && email.from.toLowerCase().includes(domain.toLowerCase())
  );
  
  const domainInbox = emailAnalysis.successful.filter(email => 
    email.from && email.from.toLowerCase().includes(domain.toLowerCase())
  );
  
  const domainNoResponse = emailAnalysis.noResponse.find(site => 
    site.domain === domain
  );

  // Debug logging
  console.log(`🔍 Debug: ${domain} - Inbox emails: ${domainInbox.length}, Spam: ${domainSpam.length}, NoResponse: ${domainNoResponse ? 'Yes' : 'No'}`);
  
  if (domainInbox.length > 0) {
    const welcomeEmails = domainInbox.filter(email => email.isWelcomeSequence?.isWelcome);
    console.log(`🔍 Debug: ${domain} - Welcome emails found: ${welcomeEmails.length}`);
    
    if (welcomeEmails.length > 0) {
      // ONLY count emails that were analyzed by AI as welcome sequences
      const aiAnalyzedWelcomeEmails = welcomeEmails.filter(email => 
        email.needsImprovement?.aiAnalysis?.qualityScore // Has AI score
      );
      
      console.log(`🔍 Debug: ${domain} - AI-analyzed welcome emails: ${aiAnalyzedWelcomeEmails.length}`);
      
      if (aiAnalyzedWelcomeEmails.length > 0) {
        // Only consider AI-analyzed emails for quality assessment
        aiAnalyzedWelcomeEmails.forEach((email, i) => {
          const score = email.needsImprovement?.aiAnalysis?.qualityScore || 'N/A';
          const needsImprovement = email.needsImprovement?.needsImprovement || false;
          console.log(`🔍 Debug: ${domain} - AI Welcome email ${i+1}: Score ${score}/10, Needs improvement: ${needsImprovement}`);
        });
        
        const hasWeakWelcome = aiAnalyzedWelcomeEmails.some(email => email.needsImprovement?.needsImprovement);
        
        // BUSINESS LOGIC: Proper sequence detection
        if (aiAnalyzedWelcomeEmails.length === 1) {
          // Single email = no sequence, even if good quality
          const status = EMAIL_STATUS.NO_WELCOME;
          console.log(`🔍 Debug: ${domain} - Single email found, not a sequence. Status: ${status}`);
          return status;
        } else if (aiAnalyzedWelcomeEmails.length >= 2) {
          // Multiple emails = actual sequence
          const status = hasWeakWelcome ? EMAIL_STATUS.WEAK_WELCOME : EMAIL_STATUS.GOOD_WELCOME;
          console.log(`🔍 Debug: ${domain} - ${aiAnalyzedWelcomeEmails.length} emails form sequence. Status: ${status}`);
          return status;
        } else {
          // Fallback (shouldn't happen but safety)
          const status = EMAIL_STATUS.NO_WELCOME;
          console.log(`🔍 Debug: ${domain} - Fallback case. Status: ${status}`);
          return status;
        }
      } else {
        // No AI-analyzed welcome emails, treat as no welcome sequence
        console.log(`🔍 Debug: ${domain} - No AI-analyzed welcome emails, status: ${EMAIL_STATUS.NO_WELCOME}`);
        return EMAIL_STATUS.NO_WELCOME;
      }
    } else {
      console.log(`🔍 Debug: ${domain} - No welcome emails, status: ${EMAIL_STATUS.NO_WELCOME}`);
      return EMAIL_STATUS.NO_WELCOME;
    }
  } else if (domainSpam.length > 0) {
    return EMAIL_STATUS.IN_SPAM;
  } else if (domainNoResponse) {
    return EMAIL_STATUS.NOTHING_SENT;
  } else {
    return EMAIL_STATUS.ERROR;
  }
}

// Generate comprehensive email analysis report
async function generateEmailReport() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
  // Create detailed CSV with status column
  const csvData = await createDetailedCSV();
  
  // Summary report
  const summary = `
📊 EMAIL ANALYSIS REPORT - ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
================================================================

📧 TOTAL EMAILS ANALYZED: ${emailAnalysis.successful.length + emailAnalysis.spamDetected.length}
✅ SUCCESSFUL DELIVERIES: ${emailAnalysis.successful.length}
🚨 SPAM DETECTED: ${emailAnalysis.spamDetected.length}
📨 WELCOME SEQUENCES: ${emailAnalysis.welcomeSequences.length}
❌ NO RESPONSE: ${emailAnalysis.noResponse.length}

📊 STATUS BREAKDOWN:
${getStatusBreakdown()}

👤 FOUNDER DETECTION RESULTS:
  • Founders identified: ${founderData.found.length}
  • Not found: ${founderData.notFound.length}
  • Multiple candidates: ${founderData.multiple.length}

🚨 SPAM OPPORTUNITIES (Pitch your "get out of spam" service!):
${emailAnalysis.spamDetected.map(email => `  • ${email.from} - ${email.subject}`).join('\n')}

📈 WELCOME SEQUENCE QUALITY:
${emailAnalysis.welcomeSequences.map(seq => `  • ${seq.from}: ${seq.needsImprovement ? 'NEEDS IMPROVEMENT' : 'GOOD QUALITY'}`).join('\n')}

❌ SITES WITH NO EMAIL RESPONSE:
${emailAnalysis.noResponse.map(site => `  • ${site.domain}: ${site.reason}`).join('\n')}
`;

  // Save detailed reports
  await fs.writeFile(`email-analysis-${timestamp}.txt`, summary);
  await fs.writeFile(`email-analysis-${timestamp}.json`, JSON.stringify(emailAnalysis, null, 2));
  await fs.writeFile(`email-analysis-${timestamp}.csv`, csvData);
  
  // Generate outreach-ready files
  await generateOutreachFiles(timestamp);
  
  // Generate Loom assignments
  console.log('\n📹 Generating Loom assignments...');
  try {
    const loomAssigner = new LoomAssigner();
    const loomAssignments = await loomAssigner.assignLooms(emailAnalysis);
    await loomAssigner.saveLoomAssignments(loomAssignments, timestamp);
    console.log('📹 Loom assignments generated and saved');
  } catch (error) {
    console.log('⚠️ Loom assignment generation failed:', error.message);
  }
  
  console.log('\n📊 EMAIL ANALYSIS COMPLETE:');
  console.log(`   • Successful deliveries: ${emailAnalysis.successful.length}`);
  console.log(`   • Spam detected: ${emailAnalysis.spamDetected.length} (pitch opportunity!)`);
  console.log(`   • Welcome sequences: ${emailAnalysis.welcomeSequences.length}`);
  console.log(`   • No response: ${emailAnalysis.noResponse.length}`);
  
  console.log('\n👤 FOUNDER DETECTION COMPLETE:');
  console.log(`   • Founders identified: ${founderData.found.length}`);
  console.log(`   • Not found: ${founderData.notFound.length}`);
  
  if (founderData.found.length > 0) {
    console.log('\n🎯 FOUNDER OPPORTUNITIES:');
    founderData.found.forEach(founder => {
      console.log(`   • ${founder.domain}: ${founder.founder} (${founder.confidence}% confidence)`);
    });
  }
  
  if (emailAnalysis.spamDetected.length > 0) {
    console.log('\n🎯 BUSINESS OPPORTUNITY:');
    console.log('   • Pitch your "get out of spam" service to these sites!');
    console.log('   • They clearly have deliverability issues');
  }
}

// Get status breakdown for summary
function getStatusBreakdown() {
  // Get all signup domains and their actual statuses
  const signupResults = []; // This will be populated when the function is called
  try {
    // We need to get the actual domain statuses, but this function is called before we have them
    // For now, return a simplified breakdown based on what we can determine
    const breakdown = {
      [EMAIL_STATUS.IN_SPAM]: emailAnalysis.spamDetected.length,
      [EMAIL_STATUS.WEAK_WELCOME]: 0, // Will be calculated properly in main flow
      [EMAIL_STATUS.GOOD_WELCOME]: 0, // Will be calculated properly in main flow
      [EMAIL_STATUS.NO_WELCOME]: 0,   // Will be calculated properly in main flow
      [EMAIL_STATUS.NOTHING_SENT]: emailAnalysis.noResponse.length,
      [EMAIL_STATUS.ERROR]: 0
    };
    
    return Object.entries(breakdown)
      .map(([status, count]) => `  • ${status}: ${count}`)
      .join('\n');
  } catch (error) {
    return '  • Status breakdown: Error calculating';
  }
}

// Generate personalized outreach content
function generatePersonalizedOutreach(domain, status, founderName, leadMagnetName) {
  const template = PERSONALIZATION_TEMPLATES[status];
  if (!template) return null;
  
  // Get lead magnet name from our data
  const leadMagnet = leadMagnetName || 'lead magnet';
  
  // Choose a random proven template for variety
  const provenTemplate = template.provenTemplates ? 
    template.provenTemplates[Math.floor(Math.random() * template.provenTemplates.length)] : 
    template.opening;
  
  // Personalize the content
  const personalizedContent = {
    subject: template.subject,
    opening: provenTemplate
      .replace('{founder}', founderName !== 'Not found' ? founderName : 'there')
      .replace('{leadMagnet}', leadMagnet)
      .replace('{specificBenefit}', getRandomBenefit(leadMagnet)),
    pitch: template.pitch,
    service: template.service,
    fullEmail: generateFullEmail(template, founderName, leadMagnet, provenTemplate),
    screenshotNote: status === EMAIL_STATUS.IN_SPAM ? 
      "📸 NOTE: Send screenshot of their email in spam after this opening to increase response rates!" : ""
  };
  
  return personalizedContent;
}

// Get random benefit based on lead magnet type
function getRandomBenefit(leadMagnet) {
  const benefits = {
    'masterclass': 'the practical strategies you shared',
    'ebook': 'the actionable insights you provided',
    'guide': 'the step-by-step approach you outlined',
    'newsletter': 'the valuable content you deliver',
    'course': 'the comprehensive knowledge you offer',
    'default': 'the valuable insights you shared'
  };
  
  for (const [type, benefit] of Object.entries(benefits)) {
    if (leadMagnet.toLowerCase().includes(type)) {
      return benefit;
    }
  }
  
  return benefits.default;
}

// Generate complete email template
function generateFullEmail(template, founderName, leadMagnet, provenTemplate) {
  const founder = founderName !== 'Not found' ? founderName : 'there';
  const leadMagnetText = leadMagnet || 'lead magnet';
  
  // Use the proven template opening
  const opening = provenTemplate
    .replace('{founder}', founder)
    .replace('{leadMagnet}', leadMagnetText)
    .replace('{specificBenefit}', getRandomBenefit(leadMagnet));
  
  let emailBody = `Hey ${founder},

${opening}`;

  // Add screenshot note for spam emails
  if (template.service.includes('deliverability') || template.service.includes('spam')) {
    emailBody += `

[SCREENSHOT OF THEIR EMAIL IN SPAM GOES HERE]`;
  }

  emailBody += `

${template.pitch}

I'd love to help you fix this. Would you be interested in a quick 15-minute call to discuss how we could improve your email deliverability?

Best regards,
[Your Name]

P.S. I'm not trying to sell you anything on this call - just want to understand your current setup and see if there's a fit for working together.`;

  return emailBody;
}

// Create detailed CSV with status column
async function createDetailedCSV() {
  const signupResults = await loadSignupResults();
  const csvRows = [];
  
  // CSV Header - only show smart matching columns when relevant
  const hasSmartMatches = emailAnalysis.smartMatches.length > 0;
  const csvHeader = [
    'URL', 'Domain', 'Status', 'Email Count', 'Welcome Sequence', 'Quality Score', 
    'Founder Name', 'Founder Confidence', 'Founder Source', 'Business Opportunity', 
    'Personalized Subject', 'Personalized Opening', 'Full Email Template', 'Screenshot Note'
  ];
  
  if (hasSmartMatches) {
    csvHeader.push('Sending Domain', 'Match Confidence', 'Match Reasoning', 'Evidence', 'Manual Verification Needed');
  }
  
  csvHeader.push('Notes');
  csvRows.push(csvHeader.join(','));
  
  for (const result of signupResults) {
    const domain = extractDomain(result.url);
    if (!domain) continue;
    
    const status = determineDomainStatus(domain);
    const domainSpam = emailAnalysis.spamDetected.filter(email => 
      email.from && email.from.toLowerCase().includes(domain.toLowerCase())
    );
    const domainInbox = emailAnalysis.successful.filter(email => 
      email.from && email.from.toLowerCase().includes(domain.toLowerCase())
    );
    
    let emailCount = domainSpam.length + domainInbox.length;
    let welcomeSequence = 'No';
    let qualityScore = 'N/A';
    let businessOpportunity = '';
    let notes = '';
    
    if (status === EMAIL_STATUS.IN_SPAM) {
      const spamRate = domainSpam.length / (domainSpam.length + domainInbox.length);
      
      if (spamRate >= 0.5) { // 50%+ emails in spam
        businessOpportunity = 'HIGH PRIORITY: Critical email deliverability service';
        notes = `${domainSpam.length}/${domainSpam.length + domainInbox.length} emails in spam (${(spamRate * 100).toFixed(0)}%) - SEVERE deliverability issues`;
      } else if (spamRate >= 0.2) { // 20-49% emails in spam
        businessOpportunity = 'MEDIUM PRIORITY: Email deliverability optimization';
        notes = `${domainSpam.length}/${domainSpam.length + domainInbox.length} emails in spam (${(spamRate * 100).toFixed(0)}%) - moderate deliverability issues`;
      } else { // <20% emails in spam
        businessOpportunity = 'LOW PRIORITY: Monitor deliverability';
        notes = `${domainSpam.length}/${domainSpam.length + domainInbox.length} emails in spam (${(spamRate * 100).toFixed(0)}%) - normal deliverability rate`;
      }
    } else if (status === EMAIL_STATUS.WEAK_WELCOME) {
      welcomeSequence = 'Yes (Weak)';
      const weakEmail = domainInbox.find(email => email.needsImprovement?.needsImprovement);
      qualityScore = weakEmail?.needsImprovement?.score?.toFixed(2) || 'N/A';
      businessOpportunity = 'MEDIUM PRIORITY: Welcome sequence improvement ($497)';
      notes = 'Welcome sequence detected but quality needs improvement - conversion opportunity';
    } else if (status === EMAIL_STATUS.GOOD_WELCOME) {
      welcomeSequence = 'Yes (Good)';
      const goodEmail = domainInbox.find(email => email.needsImprovement && !email.needsImprovement.needsImprovement);
      qualityScore = goodEmail?.needsImprovement?.score?.toFixed(2) || 'N/A';
      businessOpportunity = 'LOW PRIORITY: Future collaboration opportunity';
      notes = 'Good quality welcome sequence detected - no immediate need';
    } else if (status === EMAIL_STATUS.NO_WELCOME) {
      welcomeSequence = 'No';
      businessOpportunity = 'HIGH PRIORITY: Welcome sequence creation service';
      notes = 'Emails received but no welcome sequence detected - major conversion opportunity';
    } else if (status === EMAIL_STATUS.NOTHING_SENT) {
      businessOpportunity = 'MEDIUM PRIORITY: Signup process audit';
      notes = 'No emails received after signup - check if signup actually worked';
    }
    
    // Get founder information for this domain from email data
    const founderName = await getFounderNameFromEmailData(domain);
    const founderConfidence = 'N/A';
    const founderSource = 'N/A';
    
    // Get lead magnet name from our data
    const leadMagnetInfo = leadMagnetData.successful.find(l => l.url === result.url) || 
                           leadMagnetData.failed.find(l => l.url === result.url);
    const leadMagnetName = leadMagnetInfo?.title || 'lead magnet';
    
    // Check if this domain was matched via smart domain matching
    let smartMatchData = '';
    const smartMatch = emailAnalysis.smartMatches?.find(match => match.originalSignupDomain === domain);
    
    if (smartMatch && hasSmartMatches) {
      const matchConfidence = smartMatch.confidence || 'N/A';
      const matchReasoning = smartMatch.matchReason || 'N/A';
      const evidence = smartMatch.evidence || 'N/A';
      const manualVerificationNeeded = matchConfidence === 'very_high' ? 'Recommended' : 'Required';
      
      smartMatchData = `,"${smartMatch.sendingDomain}","${matchConfidence}","${matchReasoning}","${evidence}","${manualVerificationNeeded}"`;
    }
    
    // Generate personalized outreach content
    const outreach = generatePersonalizedOutreach(domain, status, founderName, leadMagnetName);
    
    // Build CSV row with conditional smart matching columns
    const csvRow = [
      `"${result.url}"`, `"${domain}"`, `"${status}"`, `"${emailCount}"`, `"${welcomeSequence}"`, `"${qualityScore}"`,
      `"${founderName}"`, `"${founderConfidence}"`, `"${founderSource}"`, `"${businessOpportunity}"`,
      `"${outreach?.subject || 'N/A'}"`, `"${outreach?.opening || 'N/A'}"`, `"${outreach?.fullEmail || 'N/A'}"`,
      `"${outreach?.screenshotNote || 'N/A'}"`
    ];
    
    if (hasSmartMatches) {
      csvRow.push(smartMatchData);
    }
    
    csvRow.push(`"${notes}"`);
    csvRows.push(csvRow.join(','));
  }
  
  return csvRows.join('\n');
}

// Generate outreach-ready files for easy copy-paste
async function generateOutreachFiles(timestamp) {
  const signupResults = await loadSignupResults();
  
  // Generate different outreach files
  const outreachFiles = {
    spamIssues: [],
    weakSequences: [],
    noSequences: [],
    goodSequences: [],
    signupIssues: []
  };
  
  // Update category names for better readability
  const categoryNames = {
    spamIssues: 'Spam Issues',
    weakSequences: 'Weak Tribe-Building Sequences', 
    noSequences: 'Missing Tribe-Building Sequences',
    goodSequences: 'Good Tribe-Building Sequences',
    signupIssues: 'Signup Process Issues'
  };
  
  for (const result of signupResults) {
    const domain = extractDomain(result.url);
    if (!domain) continue;
    
    const status = determineDomainStatus(domain);
    const founderName = await getFounderNameFromEmailData(domain);
    
    const leadMagnetInfo = leadMagnetData.successful.find(l => l.url === result.url) || 
                           leadMagnetData.failed.find(l => l.url === result.url);
    const leadMagnetName = leadMagnetInfo?.title || 'lead magnet';
    
    const outreach = generatePersonalizedOutreach(domain, status, founderName, leadMagnetName);
    if (!outreach) continue;
    
    const outreachEntry = {
      domain,
      founder: founderName,
      leadMagnet: leadMagnetName,
      subject: outreach.subject,
      opening: outreach.opening,
      fullEmail: outreach.fullEmail,
      url: result.url
    };
    
    // Categorize by status
    switch (status) {
      case EMAIL_STATUS.IN_SPAM:
        outreachFiles.spamIssues.push(outreachEntry);
        break;
      case EMAIL_STATUS.WEAK_WELCOME:
        outreachFiles.weakSequences.push(outreachEntry);
        break;
      case EMAIL_STATUS.NO_WELCOME:
        outreachFiles.noSequences.push(outreachEntry);
        break;
      case EMAIL_STATUS.GOOD_WELCOME:
        outreachFiles.goodSequences.push(outreachEntry);
        break;
      case EMAIL_STATUS.NOTHING_SENT:
        outreachFiles.signupIssues.push(outreachEntry);
        break;
    }
  }
  
  // Generate categorized outreach files
  for (const [category, entries] of Object.entries(outreachFiles)) {
    if (entries.length > 0) {
      const filename = `outreach-${category}-${timestamp}.txt`;
      let content = `# ${categoryNames[category]} OUTREACH TEMPLATES\n\n`;
      
      entries.forEach((entry, index) => {
        content += `## ${index + 1}. ${entry.domain} (${entry.founder})\n`;
        content += `**Lead Magnet:** ${entry.leadMagnet}\n`;
        content += `**Subject:** ${entry.subject}\n`;
        content += `**Opening:** ${entry.opening}\n\n`;
        content += `**Full Email:**\n${entry.fullEmail}\n\n`;
        content += `---\n\n`;
      });
      
      await fs.writeFile(filename, content);
      console.log(`📧 Generated: ${filename} (${entries.length} templates)`);
    }
  }
  
  // Generate master outreach file
  const masterOutreach = `# MASTER OUTREACH TEMPLATES - ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}\n\n`;
  let masterContent = masterOutreach;
  
  for (const [category, entries] of Object.entries(outreachFiles)) {
    if (entries.length > 0) {
      masterContent += `## ${category.toUpperCase().replace(/([A-Z])/g, ' $1').trim()} (${entries.length})\n\n`;
      entries.forEach(entry => {
        masterContent += `### ${entry.domain}\n`;
        masterContent += `**Founder:** ${entry.founder}\n`;
        masterContent += `**Subject:** ${entry.subject}\n`;
        masterContent += `**Email:** ${entry.fullEmail}\n\n`;
      });
    }
  }
  
  await fs.writeFile(`master-outreach-${timestamp}.txt`, masterContent);
  console.log(`📧 Generated: master-outreach-${timestamp}.txt`);
}

// =============================================================================
// 📸 GMAIL SCREENSHOT SYSTEM - AUTOMATED EMAIL CAPTURE FOR OUTREACH
// =============================================================================

// Gmail Screenshot Storage
const screenshotData = {
  successful: [],    // Screenshots captured successfully
  failed: [],        // Screenshots that failed to capture
  csv: []           // CSV data for Instantly integration
};

// 🎯 Main Gmail Screenshot Function
async function captureGmailEmailScreenshots() {
  console.log('\n📸 STARTING GMAIL SCREENSHOT CAPTURE...');
  console.log('==========================================');
  
  try {
    // Create screenshots directory
    await fs.mkdir('./screenshots', { recursive: true });
    console.log('📁 Screenshots directory created');
    
    // Get OAuth2 client
    const oauth2Client = await getGmailAuthForScreenshots();
    console.log('✅ Gmail authentication successful');
    
    // Get domains to screenshot
    const domainsToScreenshot = await getDomainsForScreenshots();
    console.log(`🎯 Found ${domainsToScreenshot.length} domains to screenshot`);
    
    // Capture screenshots for each domain
    for (const domainData of domainsToScreenshot) {
      console.log(`\n📸 Processing ${domainData.domain}...`);
      
      try {
        const screenshotResult = await captureEmailScreenshot(domainData, oauth2Client);
        
        if (screenshotResult.success) {
          screenshotData.successful.push(screenshotResult);
          console.log(`✅ Screenshot captured: ${screenshotResult.filename}`);
        } else {
          screenshotData.failed.push(screenshotResult);
          console.log(`❌ Screenshot failed: ${screenshotResult.error}`);
        }
        
        // Rate limiting - wait between screenshots
        await new Promise(resolve => setTimeout(resolve, 3000));
        
      } catch (error) {
        console.error(`❌ Error processing ${domainData.domain}:`, error.message);
        screenshotData.failed.push({
          domain: domainData.domain,
          error: error.message,
          success: false
        });
      }
    }
    
    // Generate CSV for Instantly integration
    await generateScreenshotCSV();
    
    // Generate summary
    console.log('\n🎯 SCREENSHOT CAPTURE COMPLETE!');
    console.log('================================');
    console.log(`✅ Successful: ${screenshotData.successful.length}`);
    console.log(`❌ Failed: ${screenshotData.failed.length}`);
    console.log(`📊 CSV generated for Instantly integration`);
    
  } catch (error) {
    console.error('❌ Gmail screenshot system error:', error.message);
  }
}

// 🔐 Gmail Authentication using existing tokens
async function getGmailAuthForScreenshots() {
  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GMAIL_CLIENT_ID,
      process.env.GMAIL_CLIENT_SECRET,
      process.env.GMAIL_REDIRECT_URI
    );
    
    // Load existing tokens
    const tokens = JSON.parse(await fs.readFile('gmail-tokens.json', 'utf8'));
    oauth2Client.setCredentials(tokens);
    
    return oauth2Client;
  } catch (error) {
    throw new Error(`Gmail authentication failed: ${error.message}`);
  }
}

// 📧 Get domains that need screenshots
async function getDomainsForScreenshots() {
  try {
    const files = await fs.readdir('.');
    const emailAnalysisFiles = files.filter(f => f.startsWith('email-analysis-') && f.endsWith('.json'));
    
    if (emailAnalysisFiles.length === 0) {
      console.log('❌ No email analysis files found');
      return [];
    }
    
    const latestFile = emailAnalysisFiles.sort().pop();
    const emailData = JSON.parse(await fs.readFile(latestFile, 'utf8'));
    const emails = emailData.successful || [];
    
    // Group emails by domain
    const domainMap = new Map();
    
    emails.forEach(email => {
      if (!email.from) return;
      
      const domain = extractEmailDomain(email.from);
      if (!domain) return;
      
      if (!domainMap.has(domain)) {
        domainMap.set(domain, {
          domain,
          emails: [],
          founder: extractFounderFromEmail(email.from)?.firstName || 'there',
          firstEmail: email
        });
      }
      
      domainMap.get(domain).emails.push(email);
    });
    
    return Array.from(domainMap.values());
    
  } catch (error) {
    console.error('Error getting domains for screenshots:', error.message);
    return [];
  }
}

// 📸 Generate pixel-perfect Gmail email row screenshot for a specific domain
async function captureEmailScreenshot(domainData, oauth2Client) {
  const { domain, firstEmail, founder } = domainData;
  
  try {
    console.log(`📧 Generating expanded Gmail email screenshot for ${domain}...`);
    
    // Launch Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage'
      ]
    });
    
    try {
      const page = await browser.newPage();
      
      // Set viewport for subject line area only
      await page.setViewport({ width: 600, height: 200 });
      
      // Get real email data from the API
      const emailSubject = firstEmail?.subject || 'Welcome Email';
      const emailDate = firstEmail?.date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const senderName = founder || 'Unknown Sender';
      
      // Create simple Gmail subject line screenshot (like you just screenshot the subject area)
      const emailRowHTML = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <title>Gmail Subject Line - ${domain}</title>
          <style>
            /* Gmail's exact fonts and colors */
            @import url('https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;600&display=swap');
            
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            
            body { 
              font-family: 'Google Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              background: #ffffff;
              margin: 0;
              padding: 20px;
            }
            
            /* Simple Gmail subject line container */
            .gmail-subject-container {
              background: #ffffff;
              border: 1px solid #f1f3f4;
              border-radius: 8px;
              padding: 20px;
              max-width: 600px;
              margin: 0 auto;
              box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            }
            
            /* Email header info */
            .email-header {
              display: flex;
              align-items: center;
              justify-content: space-between;
              margin-bottom: 16px;
              padding-bottom: 12px;
              border-bottom: 1px solid #f1f3f4;
            }
            
            .email-sender {
              color: #202124;
              font-size: 14px;
              font-weight: 500;
            }
            
            .email-date {
              color: #5f6368;
              font-size: 12px;
            }
            
            /* Email subject line - FULL VISIBLE */
            .email-subject {
              color: #202124;
              font-size: 18px;
              font-weight: 600;
              line-height: 1.4;
              word-wrap: break-word;
              margin-bottom: 12px;
            }
            
            /* Email preview text */
            .email-preview {
              color: #5f6368;
              font-size: 14px;
              line-height: 1.4;
              word-wrap: break-word;
            }
            
            /* Subtle Gmail branding */
            .gmail-indicator {
              position: absolute;
              top: 8px;
              right: 8px;
              color: #5f6368;
              font-size: 10px;
              opacity: 0.6;
            }
          </style>
        </head>
        <body>
          <div class="gmail-subject-container">
            <div class="gmail-indicator">Gmail</div>
            
            <div class="email-header">
              <div class="email-sender">${senderName}</div>
              <div class="email-date">${emailDate}</div>
            </div>
            
            <div class="email-subject">${emailSubject}</div>
            <div class="email-preview">${emailSubject}</div>
          </div>
        </body>
        </html>
      `;
      
      // Set the HTML content
      await page.setContent(emailRowHTML);
      
      // Wait for content to render
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Take screenshot of expanded email view
      const filename = `screenshots/${domain}-${founder}-expanded-email-${Date.now()}.png`;
      
      await page.screenshot({
        path: filename,
        fullPage: false
      });
      
      console.log(`✅ Expanded Gmail email screenshot saved: ${filename}`);
      
      return {
        success: true,
        domain,
        founder,
        filename,
        emailSubject: emailSubject,
        timestamp: new Date().toISOString()
      };
      
    } finally {
      await browser.close();
    }
    
  } catch (error) {
    console.error(`❌ Expanded Gmail email screenshot failed for ${domain}:`, error.message);
    
    return {
      success: false,
      domain,
      founder,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}

// 📊 Generate CSV for Instantly integration
async function generateScreenshotCSV() {
  try {
    console.log('\n📊 Generating CSV for Instantly integration...');
    
    // CSV headers
    const csvHeaders = [
      "NAME",
      "FIRSTLINE",
      "X",
      "LEADMAGNETNAME",
      "SCREENSHOT_OF_EMAIL",
      "LOOM_LINK",
      
      'Domain',
      'Founder',
      'Email',
      'ScreenshotPath',
      'Subject',
      'Opening',
      'FullEmail',
      'LeadMagnet',
      'Status'
    ];
      const founderEmail = await getFounderEmailForDomain(domain);
    const csvRows = [];
    
    for (const screenshot of screenshotData.successful) {
      const domain = screenshot.domain;
      const founder = screenshot.founder;
      const founderEmail = await getFounderEmailForDomain(domain);
      const leadMagnet = getLeadMagnetForDomain(domain);
      const status = determineDomainStatus(domain);
      
      // Generate outreach content
      const outreach = generatePersonalizedOutreach(domain, status, founder, leadMagnet);
      
      // Generate X variable using AI
      const xVariable = await generateXVariable(domain, leadMagnet, founder);
      
      csvRows.push([
        founder, // NAME
        outreach?.opening || `Hey ${founder}, I just signed up for your ${leadMagnet} and noticed something important...`, // FIRSTLINE
        xVariable, // X
        leadMagnet, // LEADMAGNETNAME
        screenshot.filename, // SCREENSHOT_OF_EMAIL
        "https://www.loom.com/share/your-loom-id", // LOOM_LINK
        domain, // Domain (keeping for reference)
        founderEmail, // Email (keeping for reference)
        outreach?.subject || `Quick question about your email deliverability`, // Subject (keeping for reference)
        outreach?.fullEmail || "Full outreach email content here", // FullEmail (keeping for reference)
        status // Status (keeping for reference)
      ]);
    }      const leadMagnet = getLeadMagnetForDomain(domain);
      const status = determineDomainStatus(domain);
      
      // Generate outreach content
      const outreach = generatePersonalizedOutreach(domain, status, founder, leadMagnet);
      
            // Generate X variable using AI
      const xVariable = await generateXVariable(domain, leadMagnet, founder);
    }
    
    // Create CSV content
    const csvContent = [
      csvHeaders.join(','),
      ...csvRows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    
    // Save CSV
    const csvFilename = `outreach-with-screenshots-${Date.now()}.csv`;
    await fs.writeFile(csvFilename, csvContent);
    
    console.log(`✅ CSV generated: ${csvFilename}`);
    console.log(`📋 Ready for Instantly integration!`);
    
    return csvFilename;
    
  } catch (error) {
    console.error('❌ Error generating CSV:', error.message);
    return null;
  }
}

// 📧 Get founder email for domain
async function getFounderEmailForDomain(domain) {
  try {
    const files = await fs.readdir('.');
    const emailAnalysisFiles = files.filter(f => f.startsWith('email-analysis-') && f.endsWith('.json'));
    
    if (emailAnalysisFiles.length === 0) return 'contact@' + domain;
    
    const latestFile = emailAnalysisFiles.sort().pop();
    const emailData = JSON.parse(await fs.readFile(latestFile, 'utf8'));
    const emails = emailData.successful || [];
    
    const domainEmail = emails.find(email => {
      if (!email.from) return false;
      return extractEmailDomain(email.from) === domain;
    });
    
    if (domainEmail) {
      const emailMatch = domainEmail.from.match(/<([^>]+)>/);
      return emailMatch ? emailMatch[1] : 'contact@' + domain;
    }
    
    return 'contact@' + domain;
    
  } catch (error) {
    return 'contact@' + domain;
  }
}

// Run the email checker
if (import.meta.url === `file://${process.argv[1]}`) {
  checkSignupEmails().catch(console.error);
}

export { checkSignupEmails, analyzeEmailContent, generateEmailReport };

// 🎯 Generate X variable (what they're doing) using AI
async function generateXVariable(domain, leadMagnet, founder) {
  try {
    console.log(`🎯 Generating X variable for ${domain}...`);
    
    const prompt = `Based on this information, generate a short phrase describing what this person is doing (for use in: "I know you're busy doing [X]"):

Domain: ${domain}
Lead Magnet: ${leadMagnet}
Founder: ${founder}

Examples of good X variables:
- "coaching people on YouTube growth"
- "teaching entrepreneurs how to scale their businesses"
- "helping women build their fitness coaching businesses"
- "training coaches on client acquisition"
- "creating content for your course community"

Generate a similar short phrase (3-8 words) that accurately describes what this person is busy doing based on their domain and lead magnet.

Return ONLY the phrase, nothing else.`;

    const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
      model: 'deepseek-chat',
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 50,
      temperature: 0.7
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    const xVariable = response.data.choices[0].message.content.trim();
    console.log(`✅ X variable for ${domain}: "${xVariable}"`);
    
    return xVariable;
    
  } catch (error) {
    console.error(`❌ Error generating X variable for ${domain}:`, error.message);
    
    // Fallback based on lead magnet
    if (leadMagnet.toLowerCase().includes('youtube')) {
      return 'growing your YouTube channel';
    } else if (leadMagnet.toLowerCase().includes('marketing')) {
      return 'marketing your business';
    } else if (leadMagnet.toLowerCase().includes('course')) {
      return 'creating online courses';
    } else if (leadMagnet.toLowerCase().includes('coaching')) {
      return 'coaching your clients';
    } else {
      return 'building your business';
    }
  }
}

