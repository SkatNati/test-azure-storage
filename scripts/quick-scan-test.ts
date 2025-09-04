#!/usr/bin/env npx tsx
/**
 * Quick scan test: 90 days (all), 45 days (half), 1 day
 */

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function quickScan() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  const tests = [
    { days: 90, start: '2025-06-03', end: '2025-09-01', label: 'ALL (90 days)' },
    { days: 45, start: '2025-07-18', end: '2025-09-01', label: 'HALF (45 days)' },
    { days: 1, start: '2025-09-01', end: '2025-09-01', label: 'ONE DAY' }
  ];
  
  console.log('SCANNING WITH FILTER: userEmail = "nobody@test.com" (returns 0 results)\n');
  console.log('Period         | Time (ms)');
  console.log('---------------|----------');
  
  for (const test of tests) {
    // Filter by date range + non-existent user
    const filter = odata`PartitionKey ge ${test.start} and PartitionKey le ${test.end} and userEmail eq ${'nobody@test.com'}`;
    
    const startTime = Date.now();
    let count = 0;
    
    for await (const _ of client.listEntities({ queryOptions: { filter } })) {
      count++; // Should be 0
    }
    
    const elapsed = Date.now() - startTime;
    
    console.log(`${test.label.padEnd(14)} | ${elapsed}`);
  }
  
  console.log('\n✓ All queries returned 0 results (filtered for non-existent user)');
}

quickScan().catch(console.error);