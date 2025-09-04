#!/usr/bin/env npx tsx
/**
 * Find the first and last records in the table by date
 */

import { TableClient } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function findDateBoundaries() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  console.log('Finding first and last records in table...\n');
  
  let firstRecord: any = null;
  let lastRecord: any = null;
  let firstDate: string | null = null;
  let lastDate: string | null = null;
  let recordCount = 0;
  
  // Scan all records to find absolute first and last
  for await (const entity of client.listEntities()) {
    recordCount++;
    
    const pk = entity.partitionKey as string;
    const datetime = entity.datetime || entity.timestamp;
    
    // Track first record (earliest date)
    if (!firstDate || pk < firstDate || (pk === firstDate && datetime < firstRecord.datetime)) {
      firstDate = pk;
      firstRecord = {
        partitionKey: pk,
        rowKey: entity.rowKey,
        datetime: datetime,
        userEmail: entity.userEmail,
        eventType: entity.eventType
      };
    }
    
    // Track last record (latest date)
    if (!lastDate || pk > lastDate || (pk === lastDate && datetime > lastRecord.datetime)) {
      lastDate = pk;
      lastRecord = {
        partitionKey: pk,
        rowKey: entity.rowKey,
        datetime: datetime,
        userEmail: entity.userEmail,
        eventType: entity.eventType
      };
    }
    
    // Progress indicator every 10000 records
    if (recordCount % 10000 === 0) {
      process.stdout.write(`\rScanned ${recordCount} records...`);
    }
  }
  
  console.log(`\rScanned ${recordCount} total records\n`);
  
  console.log('=== FIRST RECORD (EARLIEST) ===');
  console.log(`PartitionKey: ${firstRecord.partitionKey}`);
  console.log(`RowKey: ${firstRecord.rowKey}`);
  console.log(`DateTime: ${firstRecord.datetime}`);
  console.log(`UserEmail: ${firstRecord.userEmail}`);
  console.log(`EventType: ${firstRecord.eventType}`);
  
  console.log('\n=== LAST RECORD (LATEST) ===');
  console.log(`PartitionKey: ${lastRecord.partitionKey}`);
  console.log(`RowKey: ${lastRecord.rowKey}`);
  console.log(`DateTime: ${lastRecord.datetime}`);
  console.log(`UserEmail: ${lastRecord.userEmail}`);
  console.log(`EventType: ${lastRecord.eventType}`);
  
  // Calculate date range
  const start = new Date(firstRecord.partitionKey);
  const end = new Date(lastRecord.partitionKey);
  const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  
  console.log('\n=== SUMMARY ===');
  console.log(`Total Records: ${recordCount.toLocaleString()}`);
  console.log(`Date Range: ${firstRecord.partitionKey} to ${lastRecord.partitionKey}`);
  console.log(`Span: ${daysDiff} days`);
}

findDateBoundaries().catch(console.error);