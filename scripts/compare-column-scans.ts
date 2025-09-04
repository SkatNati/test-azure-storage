#!/usr/bin/env npx tsx
/**
 * Compare scan performance across different columns
 */

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function compareColumnScans() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // Test different column filters - all with non-existent values for 0 results
  const tests = [
    { 
      name: 'userEmail (string)', 
      filter: odata`PartitionKey ge ${'2025-06-03'} and PartitionKey le ${'2025-09-01'} and userEmail eq ${'nobody@test.com'}` 
    },
    { 
      name: 'userId (guid)', 
      filter: odata`PartitionKey ge ${'2025-06-03'} and PartitionKey le ${'2025-09-01'} and userId eq ${'00000000-0000-0000-0000-000000000000'}` 
    },
    { 
      name: 'isHipaa (boolean)', 
      filter: odata`PartitionKey ge ${'2025-06-03'} and PartitionKey le ${'2025-09-01'} and isHipaa eq ${null}` 
    },
    { 
      name: 'eventType (string)', 
      filter: odata`PartitionKey ge ${'2025-06-03'} and PartitionKey le ${'2025-09-01'} and eventType eq ${'NONEXISTENT'}` 
    },
    { 
      name: 'ipAddress (string)', 
      filter: odata`PartitionKey ge ${'2025-06-03'} and PartitionKey le ${'2025-09-01'} and ipAddress eq ${'999.999.999.999'}` 
    },
    { 
      name: 'activityType (string)', 
      filter: odata`PartitionKey ge ${'2025-06-03'} and PartitionKey le ${'2025-09-01'} and activityType eq ${'nonexistent'}` 
    }
  ];
  
  console.log('COMPARING SCAN PERFORMANCE BY COLUMN (90 days, 0 results expected)\n');
  console.log('Column            | Time (ms) | Notes');
  console.log('------------------|-----------|-------');
  
  const results = [];
  
  for (const test of tests) {
    const startTime = Date.now();
    let count = 0;
    
    try {
      for await (const _ of client.listEntities({ queryOptions: { filter: test.filter } })) {
        count++;
      }
      
      const elapsed = Date.now() - startTime;
      results.push({ name: test.name, time: elapsed });
      
      console.log(`${test.name.padEnd(17)} | ${String(elapsed).padEnd(9)} | ${count} results`);
    } catch (err) {
      console.log(`${test.name.padEnd(17)} | ERROR     | ${err.message}`);
    }
  }
  
  // Also test without any column filter (just partition key)
  console.log('\n--- BASELINE (PartitionKey only) ---');
  const baselineFilter = odata`PartitionKey ge ${'2025-06-03'} and PartitionKey le ${'2025-09-01'}`;
  const startTime = Date.now();
  let baselineCount = 0;
  
  for await (const _ of client.listEntities({ queryOptions: { filter: baselineFilter } })) {
    baselineCount++;
    if (baselineCount >= 100) break; // Stop after 100 to avoid timeout
  }
  
  const baselineTime = Date.now() - startTime;
  console.log(`PartitionKey only | ${baselineTime} ms | ${baselineCount}+ results (stopped at 100)`);
  
  // Analysis
  console.log('\n=== ANALYSIS ===');
  if (results.length > 0) {
    const fastest = results.reduce((min, r) => r.time < min.time ? r : min);
    const slowest = results.reduce((max, r) => r.time > max.time ? r : max);
    const avg = Math.round(results.reduce((sum, r) => sum + r.time, 0) / results.length);
    
    console.log(`Fastest: ${fastest.name} (${fastest.time} ms)`);
    console.log(`Slowest: ${slowest.name} (${slowest.time} ms)`);
    console.log(`Average: ${avg} ms`);
    console.log(`Variation: ${Math.round((slowest.time - fastest.time) / fastest.time * 100)}%`);
  }
}

compareColumnScans().catch(console.error);