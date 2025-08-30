// review-captcha-issues.js
import fs from "fs/promises";

async function reviewCaptchaIssues() {
  console.log("🔍 Reviewing captcha issues...\n");
  
  try {
    const manualRequired = await fs.readFile("captcha-manual-required.txt", "utf-8")
      .then(content => content.split("\n").filter(Boolean))
      .catch(() => []);
    
    const blocked = await fs.readFile("captcha-blocked-sites.txt", "utf-8")
      .then(content => content.split("\n").filter(Boolean))
      .catch(() => []);
    
    const unclear = await fs.readFile("captcha-unclear-requirements.txt", "utf-8")
      .then(content => content.split("\n").filter(Boolean))
      .catch(() => []);

    console.log(`📋 Manual Required: ${manualRequired.length} sites`);
    console.log(`🚫 Blocked Sites: ${blocked.length} sites`);
    console.log(`❓ Unclear Requirements: ${unclear.length} sites\n`);

    if (manualRequired.length > 0) {
      console.log("🔍 SITES NEEDING MANUAL CAPTCHA SOLVING:");
      manualRequired.forEach((line, i) => {
        const [url, reason, title] = line.split("\t");
        console.log(`${i + 1}. ${title || "No title"}`);
        console.log(`   URL: ${url}`);
        console.log(`   Issue: ${reason}\n`);
      });
    }

    console.log("💡 Open these URLs manually in your browser to solve captchas");
    console.log("💡 After solving, you can run the main algorithm again");
    
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

reviewCaptchaIssues();
