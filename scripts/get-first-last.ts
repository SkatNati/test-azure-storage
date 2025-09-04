#!/usr/bin/env npx tsx

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function getFirstAndLast() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // Get FIRST record (oldest)
  console.log('FIRST RECORD:');
  const firstQuery = client.listEntities({
    queryOptions: {
      select: ['partitionKey', 'rowKey', 'timestamp', 'datetime', 'userEmail']
    }
  });
  
  for await (const entity of firstQuery) {
    console.log(entity);
    break; // Just get first one
  }
  
  // Get LAST record - query with future date and work backwards
  console.log('\nLAST RECORD:');
  let lastEntity = null;
  for await (const entity of client.listEntities()) {
    lastEntity = entity;
  }
  console.log(lastEntity);
}

getFirstAndLast().catch(console.error);