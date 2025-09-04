#!/usr/bin/env npx tsx
/**
 * Performance measurement script for Azure Table Storage using PartitionKey filtering
 * Tests queries that return no results by filtering for non-existent userEmail
 * 
 * Strategy:
 * - Filter by PartitionKey (date range) + userEmail that doesn't exist
 * - Measure scan time for increasing date ranges (0 to 90 days)
 * - All queries return 0 results due to non-existent userEmail filter
 */

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';

// Load environment variables
config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

// Configuration
const ITERATIONS_PER_WINDOW = 5; // Number of iterations per time window
const DAY_WINDOWS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90];
const NON_EXISTENT_USER = 'zebra@nonexistent.com'; // This email doesn't exist in the data

// Validate connection
if (!CONNECTION_STRING) {
  console.error('Error: AZURE_STORAGE_CONNECTION_STRING environment variable is required');
  process.exit(1);
}

/**
 * Format date as YYYY-MM-DD for PartitionKey
 */
function formatDateAsPartitionKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Measure query time for a date range with user filter
 */
async function measureFilteredQuery(
  client: TableClient,
  startDate: Date,
  endDate: Date
): Promise<number> {
  const startPartition = formatDateAsPartitionKey(startDate);
  const endPartition = formatDateAsPartitionKey(endDate);
  
  // Build filter using PartitionKey range + userEmail that doesn't exist
  // This ensures 0 results while still scanning the partition range
  const filter = odata`PartitionKey ge ${startPartition} and PartitionKey le ${endPartition} and userEmail eq ${NON_EXISTENT_USER}`;
  
  const startTime = process.hrtime.bigint();
  
  // Iterate through results (will be empty due to non-existent user)
  let count = 0;
  for await (const _ of client.listEntities({ queryOptions: { filter } })) {
    count++; // Should always be 0
  }
  
  const endTime = process.hrtime.bigint();
  const durationMs = Number(endTime - startTime) / 1_000_000;
  
  return Math.round(durationMs * 100) / 100;
}

/**
 * Main performance test
 */
async function runPerformanceTest() {
  console.log('Azure Table Storage Partition-Based Filter Performance Test');
  console.log('===========================================================');
  console.log(`Table: ${TABLE_NAME}`);
  console.log(`Filter: PartitionKey range + userEmail='${NON_EXISTENT_USER}'`);
  console.log(`Iterations per window: ${ITERATIONS_PER_WINDOW}`);
  console.log('');
  
  const tableClient = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // Use a recent date as the end date (today)
  const endDate = new Date();
  endDate.setHours(0, 0, 0, 0);
  
  const results: Array<{
    windowDays: number;
    startDate: string;
    endDate: string;
    iterations: number[];
    average: number;
    min: number;
    max: number;
  }> = [];
  
  // Test each time window
  for (const days of DAY_WINDOWS) {
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - days);
    
    console.log(`\nTesting ${days}-day window (${formatDateAsPartitionKey(startDate)} to ${formatDateAsPartitionKey(endDate)})...`);
    
    const iterations: number[] = [];
    
    // Run multiple iterations
    for (let i = 0; i < ITERATIONS_PER_WINDOW; i++) {
      process.stdout.write(`  Iteration ${i + 1}/${ITERATIONS_PER_WINDOW}: `);
      
      try {
        const duration = await measureFilteredQuery(tableClient, startDate, endDate);
        iterations.push(duration);
        console.log(`${duration}ms`);
      } catch (err) {
        console.log('Error');
        console.error(`    ${err}`);
        throw err;
      }
    }
    
    // Calculate statistics
    const average = Math.round((iterations.reduce((a, b) => a + b, 0) / iterations.length) * 100) / 100;
    const min = Math.min(...iterations);
    const max = Math.max(...iterations);
    
    results.push({
      windowDays: days,
      startDate: formatDateAsPartitionKey(startDate),
      endDate: formatDateAsPartitionKey(endDate),
      iterations,
      average,
      min,
      max
    });
    
    console.log(`  Statistics: Average=${average}ms, Min=${min}ms, Max=${max}ms`);
  }
  
  // Generate reports
  generateReports(results, endDate);
}

/**
 * Generate both JSON and Markdown reports
 */
function generateReports(results: any[], endDate: Date) {
  // Ensure logs directory exists
  const logsDir = join(process.cwd(), 'logs');
  if (!existsSync(logsDir)) {
    mkdirSync(logsDir, { recursive: true });
  }
  
  const timestamp = new Date().toISOString();
  
  // Generate JSON report
  const jsonReport = {
    timestamp,
    configuration: {
      table: TABLE_NAME,
      filterUser: NON_EXISTENT_USER,
      iterationsPerWindow: ITERATIONS_PER_WINDOW,
      endDate: endDate.toISOString(),
      dayWindows: DAY_WINDOWS
    },
    results
  };
  
  const jsonPath = join(logsDir, 'partition-filter-performance.json');
  writeFileSync(jsonPath, JSON.stringify(jsonReport, null, 2), 'utf8');
  console.log(`\n✓ JSON report written to: ${jsonPath}`);
  
  // Generate Markdown report
  const mdLines: string[] = [
    '# Azure Table Storage Partition-Based Filter Performance Report',
    '',
    `**Generated:** ${timestamp}`,
    '',
    '## Configuration',
    `- **Table:** ${TABLE_NAME}`,
    `- **Filter Pattern:** PartitionKey range + userEmail='${NON_EXISTENT_USER}'`,
    `- **Expected Results:** 0 (non-existent user)`,
    `- **Iterations per window:** ${ITERATIONS_PER_WINDOW}`,
    `- **End Date:** ${endDate.toISOString()}`,
    '',
    '## Performance Results',
    '',
    '| Days | Date Range | Avg (ms) | Min (ms) | Max (ms) | All Iterations (ms) |',
    '|------|------------|----------|----------|----------|---------------------|'
  ];
  
  for (const result of results) {
    const iterations = result.iterations.map(i => i.toFixed(1)).join(', ');
    mdLines.push(
      `| ${result.windowDays} | ${result.startDate} to ${result.endDate} | ${result.average.toFixed(2)} | ${result.min.toFixed(2)} | ${result.max.toFixed(2)} | ${iterations} |`
    );
  }
  
  mdLines.push('', '## Analysis', '');
  mdLines.push('This test measures the overhead of scanning date ranges using PartitionKey filtering.');
  mdLines.push('Since all queries filter for a non-existent userEmail, they return 0 results.');
  mdLines.push('The timing shows pure scan overhead without data transfer costs.');
  mdLines.push('');
  mdLines.push('### Key Observations:');
  mdLines.push('- Queries use PartitionKey (date) for efficient partition-level filtering');
  mdLines.push('- Additional userEmail filter ensures no data is returned');
  mdLines.push('- Performance should scale with the number of partitions scanned');
  
  const mdPath = join(logsDir, 'partition-filter-performance.md');
  writeFileSync(mdPath, mdLines.join('\n'), 'utf8');
  console.log(`✓ Markdown report written to: ${mdPath}`);
}

// Run the test
runPerformanceTest().catch(err => {
  console.error('\n❌ Error during performance test:', err);
  process.exit(1);
});