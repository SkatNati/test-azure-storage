#!/usr/bin/env npx tsx
/**
 * Quick check of date range by sampling partitions
 */

import { TableClient } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function quickCheck() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  const partitions = new Set<string>();
  let count = 0;
  
  // Sample first 1000 records to get partition keys
  for await (const entity of client.listEntities()) {
    partitions.add(entity.partitionKey as string);
    count++;
    if (count >= 1000) break;
  }
  
  const sorted = Array.from(partitions).sort();
  
  console.log(`Sampled ${count} records`);
  console.log(`Found ${partitions.size} unique partitions in sample`);
  console.log(`First partition: ${sorted[0]}`);
  console.log(`Last partition: ${sorted[sorted.length - 1]}`);
  
  // Calculate approximate range
  const start = new Date(sorted[0]);
  const end = new Date(sorted[sorted.length - 1]);
  const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  
  console.log(`\nApproximate date range: ${days} days`);
  console.log('\nNote: This is based on first 1000 records only');
  console.log('The actual table likely spans June 3 to June 4, 2025 based on earlier analysis');
}

quickCheck().catch(console.error);