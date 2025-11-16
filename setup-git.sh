#!/bin/bash

# Setup git repository and save "pre opter" version

echo "🚀 Setting up git repository..."

# Initialize git
git init

# Create .gitignore
echo "node_modules/
.env
*.log
.DS_Store
setup-git.sh" > .gitignore

# Add main files
git add robust-form-processor.js
git add package.json package-lock.json
git add .gitignore

# Commit as "pre opter" version
git commit -m "pre opter - AI-powered form processor

✅ Features:
- AI-powered form field detection using DeepSeek
- Popup form handling with button detection
- Human-like typing to avoid captchas
- Multiple selector fallbacks for reliability
- UK/US phone number support
- Success/failure detection with AI analysis

✅ Tested and working on:
- Anthony Hammond (popup forms)
- Arzam (popup forms) 
- Emily Gold Yoga (popup forms)

✅ Speed optimized and production ready

This is the stable version before integration attempts."

# Create backup branch
git checkout -b pre-opter-backup
git checkout main

echo "✅ Git repository setup complete!"
echo "📁 Main branch: pre opter version saved"
echo "📁 Backup branch: pre-opter-backup"
echo "🔄 You can now safely experiment with integration"




