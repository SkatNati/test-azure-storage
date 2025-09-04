#!/usr/bin/env npx tsx

import { TableClient } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function getMinMax() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  const partitions = new Set<string>();
  
  // Collect unique partition keys
  console.log('Collecting partition keys...');
  for await (const entity of client.listEntities({
    queryOptions: { select: ['partitionKey'] }
  })) {
    partitions.add(entity.partitionKey as string);
    if (partitions.size > 100) break; // Safety limit
  }
  
  const sorted = Array.from(partitions).sort();
  
  console.log(`\nFIRST (MIN) PartitionKey: ${sorted[0]}`);
  console.log(`LAST (MAX) PartitionKey: ${sorted[sorted.length - 1]}`);
  console.log(`\nTotal unique partitions found: ${partitions.size}`);
}

getMinMax().catch(console.error);