#!/usr/bin/env node

import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);

// Configuration
const PHASE_DELAY = 3 * 60 * 60 * 1000; // 3 hours in milliseconds (for testing)
const PIPELINE_LOG_FILE = 'pipeline-log.json';

class AutomatedPipeline {
  constructor() {
    this.currentPhase = 'idle';
    this.startTime = null;
    this.phaseResults = {};
    this.isRunning = false;
  }

  async start() {
    if (this.isRunning) {
      console.log('❌ Pipeline is already running');
      return;
    }

    console.log('🚀 Starting Automated Pipeline...');
    console.log('📋 Phase 1: Lead Finding (main.js)');
    console.log('📋 Phase 2: Email Signups (phase2.js)');
    console.log('📋 Phase 3: Email Analysis (3h delay)');
    console.log('');

    this.isRunning = true;
    this.startTime = new Date();
    
    try {
              // Phase 1: Lead Finding (using the stable ultra-simple version)
    await this.runPhase('main-ultra-simple', 'Lead Finding');
    
    // Add delay between phases to prevent Puppeteer conflicts
    console.log('⏱️ Waiting 10 seconds between Phase 1 and 2 to prevent Puppeteer conflicts...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    // Phase 2: Email Signups (using original tested version)
    await this.runPhase('phase2', 'Email Signups');
      
      // Wait 3 hours for emails to arrive (testing mode)
      console.log(`⏰ Waiting 3 hours before Phase 3...`);
      console.log(`📅 Phase 3 will run at: ${new Date(Date.now() + PHASE_DELAY).toLocaleString()}`);
      console.log(`💡 You can check status anytime with: npm run pipeline-status`);
      
      // Schedule Phase 3
      setTimeout(async () => {
        await this.runPhase('phase3', 'Email Analysis');
        await this.completePipeline();
      }, PHASE_DELAY);
      
    } catch (error) {
      console.error('❌ Pipeline failed:', error.message);
      this.isRunning = false;
    }
  }

  async runPhase(phase, description) {
    console.log(`🔄 Running ${description}...`);
    this.currentPhase = phase;
    
    try {
      const scriptPath = `${phase}.js`;
      const { stdout, stderr } = await execAsync(`node ${scriptPath}`);
      
      if (stderr) {
        console.log(`⚠️ ${description} warnings:`, stderr);
      }
      
      console.log(`✅ ${description} completed successfully`);
      this.phaseResults[phase] = { success: true, output: stdout };
      
      // Save progress
      await this.saveProgress();
      
    } catch (error) {
      console.error(`❌ ${description} failed:`, error.message);
      this.phaseResults[phase] = { success: false, error: error.message };
      throw error;
    }
  }

  async completePipeline() {
      console.log('🎉 Pipeline completed successfully!');
  console.log('');
  console.log('📊 Results Summary:');
  console.log('• Phase 1 (Lead Finding - main.js): ✅ Complete');
  console.log('• Phase 2 (Email Signups - phase2.js): ✅ Complete');
  console.log('• Phase 3 (Email Analysis - phase3.js): ✅ Complete');
    console.log('');
    console.log('📧 Check your generated files for outreach opportunities!');
    
    this.isRunning = false;
    this.currentPhase = 'complete';
    await this.saveProgress();
  }

  async saveProgress() {
    const progress = {
      currentPhase: this.currentPhase,
      startTime: this.startTime,
      phaseResults: this.phaseResults,
      isRunning: this.isRunning,
      lastUpdated: new Date()
    };
    
    await fs.writeFile(PIPELINE_LOG_FILE, JSON.stringify(progress, null, 2));
  }

  async getStatus() {
    try {
      const data = await fs.readFile(PIPELINE_LOG_FILE, 'utf8');
      const progress = JSON.parse(data);
      
      if (progress.isRunning) {
        const elapsed = Date.now() - new Date(progress.startTime).getTime();
        const remaining = Math.max(0, PHASE_DELAY - elapsed);
        
        console.log('📊 Pipeline Status:');
        console.log(`🔄 Current Phase: ${progress.currentPhase}`);
        console.log(`⏰ Started: ${new Date(progress.startTime).toLocaleString()}`);
        
        if (progress.currentPhase === 'phase2') {
          const hoursRemaining = Math.ceil(remaining / (60 * 60 * 1000));
          console.log(`⏳ Phase 3 will run in: ${hoursRemaining} hours`);
        }
        
        console.log(`📋 Phase Results:`, progress.phaseResults);
      } else {
        console.log('📊 Pipeline Status: Complete or Not Running');
        if (progress.phaseResults) {
          console.log(`📋 Phase Results:`, progress.phaseResults);
        }
      }
      
    } catch (error) {
      console.log('📊 Pipeline Status: No pipeline has been run yet');
    }
  }
}

// CLI Commands
const pipeline = new AutomatedPipeline();

const command = process.argv[2];

switch (command) {
  case 'start':
    pipeline.start();
    break;
  case 'status':
    pipeline.getStatus();
    break;
  default:
    console.log('🚀 Automated Pipeline Commands:');
    console.log('  npm run pipeline-start  - Start the full pipeline');
    console.log('  npm run pipeline-status - Check pipeline status');
    console.log('');
    console.log('📋 The pipeline will:');
    console.log('  1. Run Phase 1 (Lead Finding)');
    console.log('  2. Run Phase 2 (Email Signups)');
    console.log('  3. Wait 24 hours for emails to arrive');
    console.log('  4. Run Phase 3 (Email Analysis)');
    console.log('  5. Generate outreach-ready CSV');
}
