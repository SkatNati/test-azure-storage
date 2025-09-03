#!/usr/bin/env npx tsx
/**
 * Performance measurement script for Azure Table Storage queries across date windows.
 * 
 * Usage:
 *   npx tsx scripts/measure-azure-table-query.ts
 *   npx tsx scripts/measure-azure-table-query.ts --start 2025-08-01
 *   
 * Required environment variables:
 *   - AZURE_STORAGE_CONNECTION_STRING
 *   - AZURE_TABLE_NAME
 * 
 * Output: logs/measure-azure-table-query.md
 */

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

// Load environment variables
config();

// Configuration
const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'ActivitiesISO';
const WINDOWS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90];
const ITERATIONS_PER_WINDOW = 10;

// Validate required environment variables
if (!CONNECTION_STRING) {
  console.error('Error: AZURE_STORAGE_CONNECTION_STRING environment variable is required');
  process.exitCode = 1;
  process.exit(1);
}

if (!TABLE_NAME) {
  console.error('Error: AZURE_TABLE_NAME environment variable is required');
  process.exitCode = 1;
  process.exit(1);
}

/**
 * Parse command-line arguments for optional start date
 */
function parseArgs(): Date {
  const args = process.argv.slice(2);
  const startIndex = args.indexOf('--start');
  
  if (startIndex !== -1 && args[startIndex + 1]) {
    const dateStr = args[startIndex + 1];
    const parsed = new Date(`${dateStr}T00:00:00.000Z`);
    
    if (isNaN(parsed.getTime())) {
      console.error(`Error: Invalid date format '${dateStr}'. Use YYYY-MM-DD format.`);
      process.exitCode = 1;
      process.exit(1);
    }
    
    return parsed;
  }
  
  // Default to today's 00:00:00 UTC
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return today;
}

/**
 * Measure query iteration time for a specific date range
 */
async function measureQuery(
  client: TableClient,
  startDate: Date,
  endDate: Date
): Promise<number> {
  const startISO = startDate.toISOString();
  const endISO = endDate.toISOString();
  
  // Build filter with Timestamp only (no PartitionKey/RowKey)
  const filter = odata`timestamp ge datetime'${startISO}' and timestamp lt datetime'${endISO}'`;
  
  // Measure precise timing
  const startTime = process.hrtime.bigint();
  
  // Iterate through query results without collecting or counting
  for await (const _ of client.listEntities({ queryOptions: { filter } })) {
    // no-op - just iterate
  }
  
  const endTime = process.hrtime.bigint();
  
  // Convert to milliseconds with 2 decimal precision
  const durationNs = endTime - startTime;
  const durationMs = Number(durationNs) / 1_000_000;
  
  return Math.round(durationMs * 100) / 100;
}

/**
 * Run performance measurements and generate report
 */
async function runMeasurements(): Promise<void> {
  try {
    console.log('Starting Azure Table Storage query performance measurement...');
    
    // Parse start date
    const startDate = parseArgs();
    console.log(`Using start date: ${startDate.toISOString()}`);
    
    // Initialize table client
    const tableClient = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
    
    // Get package version info
    const azureTablesVersion = require('@azure/data-tables/package.json').version;
    const nodeVersion = process.version;
    
    // Prepare results
    const results: Array<{
      window: number;
      runs: number[];
      average: number;
    }> = [];
    
    // Run measurements for each window
    for (const windowDays of WINDOWS) {
      console.log(`\nMeasuring ${windowDays}-day window...`);
      
      // Calculate date range
      const endDate = new Date(startDate);
      const queryStartDate = new Date(startDate);
      queryStartDate.setUTCDate(queryStartDate.getUTCDate() - windowDays);
      
      // Run iterations
      const runs: number[] = [];
      for (let i = 0; i < ITERATIONS_PER_WINDOW; i++) {
        process.stdout.write(`  Run ${i + 1}/${ITERATIONS_PER_WINDOW}...`);
        
        try {
          const duration = await measureQuery(tableClient, queryStartDate, endDate);
          runs.push(duration);
          console.log(` ${duration}ms`);
        } catch (err) {
          console.log(' Error');
          throw err;
        }
      }
      
      // Calculate average
      const average = Math.round((runs.reduce((a, b) => a + b, 0) / runs.length) * 100) / 100;
      
      results.push({
        window: windowDays,
        runs,
        average
      });
      
      console.log(`  Average: ${average}ms`);
    }
    
    // Generate markdown report
    const executionTime = new Date().toISOString();
    const report = generateMarkdownReport(
      results,
      startDate,
      executionTime,
      TABLE_NAME,
      nodeVersion,
      azureTablesVersion
    );
    
    // Ensure logs directory exists
    const logsDir = join(process.cwd(), 'logs');
    if (!existsSync(logsDir)) {
      mkdirSync(logsDir, { recursive: true });
    }
    
    // Write report
    const reportPath = join(logsDir, 'measure-azure-table-query.md');
    writeFileSync(reportPath, report, 'utf8');
    console.log(`\nReport written to: ${reportPath}`);
    
    // Run validation scripts
    runValidationScripts();
    
  } catch (error) {
    console.error('\nError during measurement:', error);
    process.exitCode = 1;
    throw error;
  }
}

/**
 * Generate markdown report
 */
function generateMarkdownReport(
  results: Array<{ window: number; runs: number[]; average: number }>,
  startDate: Date,
  executionTime: string,
  tableName: string,
  nodeVersion: string,
  azureTablesVersion: string
): string {
  const lines: string[] = [];
  
  // Title and timestamp
  lines.push('# Azure Table Storage Query Performance Measurement');
  lines.push(`\nExecution Time (UTC): ${executionTime}`);
  lines.push('');
  
  // Configuration summary
  lines.push('## Configuration');
  lines.push(`- **Table Name:** ${tableName}`);
  lines.push(`- **Start Date (UTC):** ${startDate.toISOString()}`);
  lines.push(`- **Windows (days):** ${WINDOWS.join(', ')}`);
  lines.push(`- **Iterations per window:** ${ITERATIONS_PER_WINDOW}`);
  lines.push(`- **Node Version:** ${nodeVersion}`);
  lines.push(`- **@azure/data-tables Version:** ${azureTablesVersion}`);
  lines.push('');
  
  // Results table
  lines.push('## Results');
  lines.push('');
  lines.push('| Window (days) | Runs (10x ms) | Average (ms) |');
  lines.push('|---------------|---------------|--------------|');
  
  for (const result of results) {
    const runsStr = result.runs.map(r => r.toFixed(2)).join(', ');
    lines.push(`| ${result.window} | ${runsStr} | ${result.average.toFixed(2)} |`);
  }
  
  lines.push('');
  
  // Notes section
  lines.push('## Notes');
  lines.push('');
  lines.push('- No PartitionKey/RowKey filters were used in any queries.');
  lines.push('- No result count was computed; only full-iteration timing was measured.');
  lines.push('- Queries used only Timestamp range filters.');
  lines.push('- Each measurement represents the time to fully iterate through the query results without collecting or processing them.');
  
  return lines.join('\n');
}

/**
 * Run lint and TypeScript validation scripts
 */
function runValidationScripts(): void {
  console.log('\n--- Running validation scripts ---');
  
  const scripts = [
    { name: 'lint', command: 'npm run lint' },
    { name: 'typecheck', command: 'npm run typecheck' },
    { name: 'tscheck', command: 'npm run tscheck' },
    { name: 'tsc', command: 'npm run tsc' }
  ];
  
  // Check package.json for available scripts
  try {
    const packageJson = require('../package.json');
    const availableScripts = packageJson.scripts || {};
    
    for (const script of scripts) {
      const scriptName = script.name === 'tsc' ? 'tsc' : script.name;
      
      if (availableScripts[scriptName]) {
        console.log(`\nRunning: ${script.command}`);
        try {
          execSync(script.command, { 
            stdio: 'inherit', 
            shell: '/bin/bash',
            cwd: process.cwd()
          });
        } catch (err) {
          console.error(`Warning: ${script.command} failed`);
        }
        
        // Only run the first available typecheck variant
        if (['typecheck', 'tscheck', 'tsc'].includes(script.name)) {
          break;
        }
      } else if (script.name === 'lint') {
        console.log(`\nNotice: No lint script found in package.json. Skipping.`);
      }
    }
  } catch (err) {
    console.log('\nNotice: Could not read package.json scripts. Skipping validation.');
  }
}

// Main execution
(async () => {
  try {
    await runMeasurements();
  } catch (error) {
    process.exitCode = 1;
  }
})();