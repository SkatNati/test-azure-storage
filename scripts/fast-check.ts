#!/usr/bin/env npx tsx

import { TableClient } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function fastCheck() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // Get first page only with small page size
  const iterator = client.listEntities({
    queryOptions: { 
      select: ['partitionKey', 'rowKey', 'datetime'],
    }
  }).byPage({ maxPageSize: 10 });
  
  const firstPage = await iterator.next();
  if (firstPage.value) {
    const records = firstPage.value;
    
    console.log('FIRST RECORD:');
    console.log(`PartitionKey: ${records[0].partitionKey}`);
    console.log(`RowKey: ${records[0].rowKey}`);
    console.log(`DateTime: ${records[0].datetime || records[0].timestamp}`);
    
    // For last, we need to check all partition keys
    const pks = records.map(r => r.partitionKey).sort();
    console.log('\nPartitionKeys in first 10 records:', pks);
  }
}

fastCheck().catch(console.error);