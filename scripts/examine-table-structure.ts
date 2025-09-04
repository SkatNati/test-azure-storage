#!/usr/bin/env npx tsx
/**
 * Examine the actual structure of the Azure Table to understand the data
 */

import { TableClient, odata } from '@azure/data-tables';
import { config } from 'dotenv';

// Load environment variables
config();

const CONNECTION_STRING = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const TABLE_NAME = process.env.AZURE_TABLE_NAME || 'Activities';

async function examineTableStructure() {
  console.log('Examining table structure for:', TABLE_NAME);
  
  const tableClient = TableClient.fromConnectionString(CONNECTION_STRING, TABLE_NAME);
  
  try {
    // Get a few sample entities to understand the structure
    console.log('\nFetching sample entities...\n');
    
    let count = 0;
    const samples: any[] = [];
    
    // Get first 5 entities
    for await (const entity of tableClient.listEntities()) {
      samples.push(entity);
      count++;
      if (count >= 5) break;
    }
    
    if (samples.length === 0) {
      console.log('No entities found in the table.');
      return;
    }
    
    // Show structure of first entity
    console.log('=== FIRST ENTITY STRUCTURE ===');
    const first = samples[0];
    console.log('\nAll properties:');
    for (const [key, value] of Object.entries(first)) {
      const valueStr = typeof value === 'object' ? JSON.stringify(value) : String(value);
      console.log(`  ${key}: ${valueStr.substring(0, 100)}`);
    }
    
    console.log('\n=== SAMPLE DATA (5 entities) ===');
    samples.forEach((entity, idx) => {
      console.log(`\nEntity ${idx + 1}:`);
      console.log(`  PartitionKey: ${entity.partitionKey}`);
      console.log(`  RowKey: ${entity.rowKey}`);
      console.log(`  Timestamp: ${entity.timestamp}`);
      
      // Show other properties
      const otherProps = Object.keys(entity).filter(k => 
        !['partitionKey', 'rowKey', 'timestamp', 'etag'].includes(k)
      );
      
      if (otherProps.length > 0) {
        console.log('  Other properties:', otherProps.join(', '));
      }
    });
    
    // Get unique partition key patterns
    console.log('\n=== ANALYZING PARTITION KEY PATTERNS ===');
    const partitionKeys = new Set<string>();
    let analyzed = 0;
    
    for await (const entity of tableClient.listEntities()) {
      partitionKeys.add(entity.partitionKey as string);
      analyzed++;
      if (partitionKeys.size >= 10 || analyzed >= 1000) break;
    }
    
    console.log(`\nUnique PartitionKey samples (first ${Math.min(10, partitionKeys.size)}):`);
    Array.from(partitionKeys).slice(0, 10).forEach(pk => {
      console.log(`  - ${pk}`);
    });
    
    // Test date range query
    console.log('\n=== TESTING DATE RANGE QUERIES ===');
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    const filter = odata`Timestamp ge ${dayAgo} and Timestamp lt ${now}`;
    let recentCount = 0;
    
    for await (const _ of tableClient.listEntities({ queryOptions: { filter } })) {
      recentCount++;
      if (recentCount >= 100) break;
    }
    
    console.log(`\nEntities from last 24 hours: ${recentCount}${recentCount >= 100 ? '+' : ''}`);
    
  } catch (error) {
    console.error('Error examining table:', error);
  }
}

examineTableStructure().catch(console.error);