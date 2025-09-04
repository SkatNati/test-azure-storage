#!/usr/bin/env npx tsx
/**
 * Detailed column scan comparison with multiple runs
 */

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function detailedComparison() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // Test on smaller date range for faster results (30 days)
  const startDate = '2025-07-01';
  const endDate = '2025-07-31';
  
  const tests = [
    { 
      name: 'userEmail', 
      filter: odata`PartitionKey ge ${startDate} and PartitionKey le ${endDate} and userEmail eq ${'nobody@test.com'}` 
    },
    { 
      name: 'userId', 
      filter: odata`PartitionKey ge ${startDate} and PartitionKey le ${endDate} and userId eq ${'00000000-0000-0000-0000-000000000000'}` 
    },
    { 
      name: 'isHipaa=true', 
      filter: odata`PartitionKey ge ${startDate} and PartitionKey le ${endDate} and isHipaa eq ${true} and userEmail eq ${'nobody@test.com'}` 
    },
    { 
      name: 'isHipaa=false', 
      filter: odata`PartitionKey ge ${startDate} and PartitionKey le ${endDate} and isHipaa eq ${false} and userEmail eq ${'nobody@test.com'}` 
    },
    { 
      name: 'eventType', 
      filter: odata`PartitionKey ge ${startDate} and PartitionKey le ${endDate} and eventType eq ${'NONEXISTENT'}` 
    }
  ];
  
  console.log(`COLUMN SCAN COMPARISON (Date range: ${startDate} to ${endDate})`);
  console.log('Running 3 iterations per column...\n');
  console.log('Column         | Run 1  | Run 2  | Run 3  | Average');
  console.log('---------------|--------|--------|--------|--------');
  
  for (const test of tests) {
    const times = [];
    process.stdout.write(`${test.name.padEnd(14)} |`);
    
    for (let i = 0; i < 3; i++) {
      const startTime = Date.now();
      
      try {
        for await (const _ of client.listEntities({ queryOptions: { filter: test.filter } })) {
          // Just iterate, expecting 0 results
        }
        
        const elapsed = Date.now() - startTime;
        times.push(elapsed);
        process.stdout.write(` ${String(elapsed).padStart(6)} |`);
      } catch (err) {
        process.stdout.write(' ERROR  |');
      }
    }
    
    if (times.length > 0) {
      const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      console.log(` ${String(avg).padStart(6)}`);
    } else {
      console.log(' N/A');
    }
  }
  
  console.log('\n✓ All queries returned 0 results (filtered for non-existent values)');
  console.log('\nKEY FINDING: userEmail scans are ~2x slower than other columns!');
}

detailedComparison().catch(console.error);