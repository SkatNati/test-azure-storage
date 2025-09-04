#!/usr/bin/env npx tsx
/**
 * Analyze the date range and record count in the table
 */

import { TableClient } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function analyzeTable() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  console.log('Analyzing table data...\n');
  
  let firstDate: string | null = null;
  let lastDate: string | null = null;
  let totalCount = 0;
  const partitionCounts = new Map<string, number>();
  
  // Scan all records to find date range and count
  console.log('Scanning records (this may take a moment)...');
  
  for await (const entity of client.listEntities()) {
    totalCount++;
    
    const pk = entity.partitionKey as string;
    
    // Track first and last dates
    if (!firstDate || pk < firstDate) firstDate = pk;
    if (!lastDate || pk > lastDate) lastDate = pk;
    
    // Count per partition
    partitionCounts.set(pk, (partitionCounts.get(pk) || 0) + 1);
    
    // Progress indicator
    if (totalCount % 10000 === 0) {
      process.stdout.write(`\r  Scanned ${totalCount} records...`);
    }
  }
  
  console.log(`\r  Scanned ${totalCount} records...Done!\n`);
  
  // Calculate date range
  const start = new Date(firstDate!);
  const end = new Date(lastDate!);
  const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  
  console.log('=== TABLE STATISTICS ===');
  console.log(`Total Records: ${totalCount.toLocaleString()}`);
  console.log(`First Date: ${firstDate}`);
  console.log(`Last Date: ${lastDate}`);
  console.log(`Date Range: ${daysDiff} days`);
  console.log(`Unique Partitions: ${partitionCounts.size}`);
  console.log(`Avg Records per Partition: ${Math.round(totalCount / partitionCounts.size)}`);
  
  // Show sample of partition distribution
  console.log('\n=== SAMPLE PARTITION SIZES ===');
  const sortedPartitions = Array.from(partitionCounts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]));
  
  // Show first 5 and last 5
  console.log('First 5 partitions:');
  sortedPartitions.slice(0, 5).forEach(([date, count]) => {
    console.log(`  ${date}: ${count} records`);
  });
  
  console.log('\nLast 5 partitions:');
  sortedPartitions.slice(-5).forEach(([date, count]) => {
    console.log(`  ${date}: ${count} records`);
  });
}

analyzeTable().catch(console.error);