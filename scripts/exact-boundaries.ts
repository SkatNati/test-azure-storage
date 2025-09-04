#!/usr/bin/env npx tsx

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function findExactBoundaries() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // Find FIRST date in June 2025
  console.log('Finding first date in June 2025:');
  for (let day = 1; day <= 30; day++) {
    const date = `2025-06-${String(day).padStart(2, '0')}`;
    const filter = odata`PartitionKey eq ${date}`;
    
    let found = false;
    for await (const _ of client.listEntities({ 
      queryOptions: { filter, select: ['partitionKey'] }
    }).byPage({ maxPageSize: 1 })) {
      if (_.length > 0) {
        found = true;
        console.log(`FIRST DATE: ${date}`);
        break;
      }
      break;
    }
    if (found) break;
  }
  
  // Find LAST date in September 2025
  console.log('\nFinding last date in September 2025:');
  for (let day = 30; day >= 1; day--) {
    const date = `2025-09-${String(day).padStart(2, '0')}`;
    const filter = odata`PartitionKey eq ${date}`;
    
    let found = false;
    for await (const _ of client.listEntities({ 
      queryOptions: { filter, select: ['partitionKey'] }
    }).byPage({ maxPageSize: 1 })) {
      if (_.length > 0) {
        found = true;
        console.log(`LAST DATE: ${date}`);
        break;
      }
      break;
    }
    if (found) break;
  }
  
  // Get sample records from first and last dates
  console.log('\n=== SAMPLE FIRST RECORD (2025-06-03) ===');
  const firstFilter = odata`PartitionKey eq ${'2025-06-03'}`;
  for await (const entity of client.listEntities({ 
    queryOptions: { filter: firstFilter }
  }).byPage({ maxPageSize: 1 })) {
    if (entity.length > 0) {
      console.log(`PartitionKey: ${entity[0].partitionKey}`);
      console.log(`RowKey: ${entity[0].rowKey}`);
      console.log(`DateTime: ${entity[0].datetime}`);
      console.log(`UserEmail: ${entity[0].userEmail}`);
    }
    break;
  }
  
  console.log('\n=== SAMPLE LAST RECORD (2025-09-03) ===');
  const lastFilter = odata`PartitionKey eq ${'2025-09-03'}`;
  for await (const entity of client.listEntities({ 
    queryOptions: { filter: lastFilter }
  }).byPage({ maxPageSize: 1 })) {
    if (entity.length > 0) {
      console.log(`PartitionKey: ${entity[0].partitionKey}`);
      console.log(`RowKey: ${entity[0].rowKey}`);
      console.log(`DateTime: ${entity[0].datetime}`);
      console.log(`UserEmail: ${entity[0].userEmail}`);
    }
    break;
  }
}

findExactBoundaries().catch(console.error);