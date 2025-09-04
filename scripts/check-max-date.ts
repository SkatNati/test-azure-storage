#!/usr/bin/env npx tsx

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function checkMaxDate() {
  const client = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  // Try different dates to find the max
  const dates = [
    '2025-06-04',
    '2025-06-05', 
    '2025-06-10',
    '2025-06-30',
    '2025-07-01',
    '2025-08-01',
    '2025-09-01'
  ];
  
  for (const date of dates) {
    const filter = odata`PartitionKey eq ${date}`;
    let found = false;
    
    for await (const entity of client.listEntities({ 
      queryOptions: { filter, select: ['partitionKey'] }
    }).byPage({ maxPageSize: 1 })) {
      if (entity.length > 0) {
        found = true;
        break;
      }
      break;
    }
    
    console.log(`${date}: ${found ? 'HAS DATA' : 'no data'}`);
  }
}

checkMaxDate().catch(console.error);