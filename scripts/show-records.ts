#!/usr/bin/env npx tsx
/**
 * Show first 5 records with all columns and values
 */

import { TableClient } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function showRecords() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  console.log('FIRST 5 RECORDS WITH ALL COLUMNS:\n');
  console.log('=' .repeat(80));
  
  let count = 0;
  for await (const entity of client.listEntities()) {
    count++;
    console.log(`\nRECORD ${count}:`);
    console.log('-'.repeat(40));
    
    // Show all properties
    for (const [key, value] of Object.entries(entity)) {
      const valueStr = value === null ? 'null' : 
                       value === '' ? '(empty string)' : 
                       String(value);
      console.log(`  ${key}: ${valueStr}`);
    }
    
    if (count >= 5) break;
  }
  
  console.log('\n' + '='.repeat(80));
}

showRecords().catch(console.error);