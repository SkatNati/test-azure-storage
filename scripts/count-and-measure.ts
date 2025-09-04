#!/usr/bin/env npx tsx
/**
 * Count records in July and measure scan performance across 3 months
 */

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function countAndMeasure() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // First, count records in July (31 days)
  console.log('COUNTING RECORDS IN JULY 2025...');
  const julyFilter = odata`PartitionKey ge ${'2025-07-01'} and PartitionKey le ${'2025-07-31'}`;
  let julyCount = 0;
  
  const countStart = Date.now();
  for await (const _ of client.listEntities({ queryOptions: { filter: julyFilter } })) {
    julyCount++;
  }
  const countTime = Date.now() - countStart;
  
  console.log(`Records in July: ${julyCount.toLocaleString()}`);
  console.log(`Count time: ${countTime} ms`);
  console.log(`Time per 100K records: ${Math.round(countTime / julyCount * 100000)} ms\n`);
  
  // Now run 10 measurement points across 90 days
  console.log('PERFORMANCE MEASUREMENTS (10 points across 90 days)\n');
  console.log('Days | Date Range        | Records | Scan Time (ms) | ms/100K records');
  console.log('-----|-------------------|---------|----------------|----------------');
  
  const measurements = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90];
  
  for (const days of measurements) {
    const endDate = new Date('2025-09-01');
    const startDate = new Date('2025-09-01');
    startDate.setDate(startDate.getDate() - days + 1);
    
    const startStr = startDate.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];
    
    // Filter for non-existent user (0 results)
    const filter = odata`PartitionKey ge ${startStr} and PartitionKey le ${endStr} and userEmail eq ${'nobody@test.com'}`;
    
    const scanStart = Date.now();
    let scanCount = 0;
    
    for await (const _ of client.listEntities({ queryOptions: { filter } })) {
      scanCount++; // Should be 0
    }
    
    const scanTime = Date.now() - scanStart;
    
    // Estimate records scanned based on July density
    const estimatedRecords = Math.round(julyCount / 31 * days);
    const timePerHundredK = estimatedRecords > 0 ? Math.round(scanTime / estimatedRecords * 100000) : 0;
    
    console.log(`${String(days).padEnd(4)} | ${startStr} to ${endStr.substring(5)} | ${String(estimatedRecords).padStart(7)} | ${String(scanTime).padStart(14)} | ${String(timePerHundredK).padStart(15)}`);
  }
  
  console.log('\n=== SUMMARY ===');
  console.log(`Total records in table: ~${Math.round(julyCount * 3).toLocaleString()} (estimated)`);
  console.log(`Records per day average: ~${Math.round(julyCount / 31).toLocaleString()}`);
  console.log('Scan type: Full partition scan with userEmail filter');
  console.log('Network: Same throughout (no data transfer as 0 results returned)');
  console.log('\nNOTE: Azure Table Storage scans are server-side.');
  console.log('Times include: network latency + server scan time + query parsing');
}

countAndMeasure().catch(console.error);