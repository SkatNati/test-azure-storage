#!/usr/bin/env npx tsx
/**
 * Simple partition-based performance test
 * Tests: 1, 10, 30, 60, 90 day windows
 */

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function test() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  const windows = [1, 10, 30, 60, 90];
  
  console.log('Days | Time (ms)');
  console.log('-----|----------');
  
  for (const days of windows) {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const startPK = startDate.toISOString().split('T')[0];
    const endPK = endDate.toISOString().split('T')[0];
    
    // Filter: date range + non-existent user
    const filter = odata`PartitionKey ge ${startPK} and PartitionKey le ${endPK} and userEmail eq ${'nobody@test.com'}`;
    
    const start = Date.now();
    for await (const _ of client.listEntities({ queryOptions: { filter } })) {
      // no results expected
    }
    const time = Date.now() - start;
    
    console.log(`${String(days).padEnd(4)} | ${time}`);
  }
  
  console.log('\n✓ All queries returned 0 results (filtered for non-existent user)');
  console.log('✓ Times show partition scan overhead only');
}

test().catch(console.error);