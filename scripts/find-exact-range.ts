#!/usr/bin/env npx tsx

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function findExactRange() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // Check broader range
  const months = [
    '2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06',
    '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12'
  ];
  
  console.log('Checking which months have data:');
  for (const month of months) {
    const startDate = `${month}-01`;
    const endDate = `${month}-31`;
    const filter = odata`PartitionKey ge ${startDate} and PartitionKey le ${endDate}`;
    
    for await (const entity of client.listEntities({ 
      queryOptions: { filter, select: ['partitionKey'] }
    }).byPage({ maxPageSize: 1 })) {
      if (entity.length > 0) {
        console.log(`${month}: HAS DATA (sample: ${entity[0].partitionKey})`);
      } else {
        console.log(`${month}: no data`);
      }
      break;
    }
  }
}

findExactRange().catch(console.error);