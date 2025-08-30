import fs from 'fs/promises';

export class LoomAssigner {
  constructor() {
    this.loomTemplates = {
      noWelcomeSequence: {
        title: "Why You Need a Strategic Welcome Sequence",
        description: "Quick explanation of why welcome sequences are critical for converting subscribers to clients",
        duration: "3 minutes"
      },
      weakWelcomeSequence: {
        title: "Optimizing Your Welcome Sequence for Better Results", 
        description: "How to improve your existing welcome sequence to increase conversions",
        duration: "3 minutes"
      },
      spamIssues: {
        title: "Getting Your Emails Out of Spam",
        description: "Critical email deliverability fixes to ensure your emails reach inboxes",
        duration: "4 minutes"
      }
    };
  }

  async assignLooms(emailAnalysisResults) {
    const assignments = {
      noWelcomeSequence: [],
      weakWelcomeSequence: [],
      spamIssues: [],
      noLoomNeeded: []
    };

    for (const domain of Object.keys(emailAnalysisResults)) {
      const analysis = emailAnalysisResults[domain];
      
      if (analysis.status === 'NO_WELCOME_SEQUENCE') {
        assignments.noWelcomeSequence.push({
          domain,
          leadMagnet: analysis.leadMagnet || 'Free Resource',
          businessType: analysis.businessType || 'coaching'
        });
      } else if (analysis.status === 'WEAK_WELCOME_SEQUENCE') {
        assignments.weakWelcomeSequence.push({
          domain,
          leadMagnet: analysis.leadMagnet || 'Free Resource',
          businessType: analysis.businessType || 'coaching'
        });
      } else if (analysis.status === 'IN_SPAM') {
        assignments.spamIssues.push({
          domain,
          leadMagnet: analysis.leadMagnet || 'Free Resource',
          businessType: analysis.businessType || 'coaching'
        });
      } else {
        assignments.noLoomNeeded.push({
          domain,
          reason: 'Good welcome sequence or no outreach needed'
        });
      }
    }

    return assignments;
  }

  generateLoomInstructions(assignments) {
    const instructions = [];
    
    if (assignments.noWelcomeSequence.length > 0) {
      instructions.push({
        type: 'NO_WELCOME_SEQUENCE',
        count: assignments.noWelcomeSequence.length,
        template: this.loomTemplates.noWelcomeSequence,
        domains: assignments.noWelcomeSequence.map(a => a.domain)
      });
    }

    if (assignments.weakWelcomeSequence.length > 0) {
      instructions.push({
        type: 'WEAK_WELCOME_SEQUENCE',
        count: assignments.weakWelcomeSequence.length,
        template: this.loomTemplates.weakWelcomeSequence,
        domains: assignments.weakWelcomeSequence.map(a => a.domain)
      });
    }

    if (assignments.spamIssues.length > 0) {
      instructions.push({
        type: 'SPAM_ISSUES',
        count: assignments.spamIssues.length,
        template: this.loomTemplates.spamIssues,
        domains: assignments.spamIssues.map(a => a.domain)
      });
    }

    return instructions;
  }

  async saveLoomAssignments(assignments, timestamp) {
    const baseFilename = `loom-assignments-${timestamp}`;
    
    // Save detailed assignments
    await fs.writeFile(
      `${baseFilename}.json`,
      JSON.stringify(assignments, null, 2)
    );

    // Save human-readable summary
    const summary = this.generateSummary(assignments);
    await fs.writeFile(`${baseFilename}.txt`, summary);

    console.log(`📹 Loom assignments saved to ${baseFilename}.*`);
    return baseFilename;
  }

  generateSummary(assignments) {
    let summary = '📹 LOOM ASSIGNMENTS SUMMARY\n';
    summary += '='.repeat(50) + '\n\n';

    if (assignments.noWelcomeSequence.length > 0) {
      summary += `🚨 NO WELCOME SEQUENCE (${assignments.noWelcomeSequence.length} domains)\n`;
      summary += 'Template: Why You Need a Strategic Welcome Sequence\n';
      summary += 'Duration: 3 minutes\n';
      summary += 'Domains:\n';
      assignments.noWelcomeSequence.forEach(a => {
        summary += `  • ${a.domain} (${a.businessType})\n`;
      });
      summary += '\n';
    }

    if (assignments.weakWelcomeSequence.length > 0) {
      summary += `⚠️ WEAK WELCOME SEQUENCE (${assignments.weakWelcomeSequence.length} domains)\n`;
      summary += 'Template: Optimizing Your Welcome Sequence for Better Results\n';
      summary += 'Duration: 3 minutes\n';
      summary += 'Domains:\n';
      assignments.weakWelcomeSequence.forEach(a => {
        summary += `  • ${a.domain} (${a.businessType})\n`;
      });
      summary += '\n';
    }

    if (assignments.spamIssues.length > 0) {
      summary += `📧 SPAM ISSUES (${assignments.spamIssues.length} domains)\n`;
      summary += 'Template: Getting Your Emails Out of Spam\n';
      summary += 'Duration: 4 minutes\n';
      summary += 'Domains:\n';
      assignments.spamIssues.forEach(a => {
        summary += `  • ${a.domain} (${a.businessType})\n`;
      });
      summary += '\n';
    }

    return summary;
  }
}

export default LoomAssigner;
