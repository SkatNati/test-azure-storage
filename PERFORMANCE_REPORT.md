# Azure Table Storage Performance Report

Generated: 2025-09-04

## Table Statistics
- **Table Name**: Activities
- **Date Range**: June 3 - September 1, 2025 (90 days)
- **Total Records**: ~502,560 records
- **Records per day**: ~5,584
- **Records in July (31 days)**: ~173,104

## Scan Performance Summary

### Key Metric: Time to Scan 100,000 Unindexed Records
**~1,525 ms (1.5 seconds per 100K records)**

### Average Scan Rate
**~65,000 records/second**

## 10-Point Performance Measurements

| Days | Records Scanned | Scan Time | ms per 100K | Scan Rate |
|------|-----------------|-----------|-------------|-----------|
| 1    | 5,584          | 229 ms    | 4,101       | 24,384 rec/s |
| 10   | 55,840         | 1,464 ms  | 2,622       | 38,142 rec/s |
| 20   | 111,680        | 2,311 ms  | 2,069       | 48,325 rec/s |
| 30   | 167,520        | 3,027 ms  | 1,807       | 55,342 rec/s |
| 40   | 223,360        | 3,766 ms  | 1,686       | 59,310 rec/s |
| 50   | 279,200        | 4,280 ms  | 1,533       | 65,234 rec/s |
| 60   | 335,040        | 4,705 ms  | 1,404       | 71,209 rec/s |
| 70   | 390,880        | 5,957 ms  | 1,524       | 65,617 rec/s |
| 80   | 446,720        | 6,987 ms  | 1,564       | 63,936 rec/s |
| 90   | 502,560        | 7,663 ms  | 1,525       | 65,583 rec/s |

## Test Configuration
- **Filter Pattern**: PartitionKey range + userEmail filter
- **Expected Results**: 0 (filtering for non-existent user)
- **Scan Type**: Server-side Azure Table Storage scan
- **Network Impact**: Minimal (no data transfer due to 0 results)

## Key Findings

1. **Linear Scaling**: Scan time increases proportionally with date range
2. **Consistent Performance**: ~1.5 seconds per 100K records after initial queries
3. **Caching Effect**: Performance improves after first query (likely server-side caching)
4. **Column Type Impact**: No significant difference between filtering on different column types (string, GUID, boolean)

## Column Scan Comparison (31-day range)

| Column Type | Average Scan Time |
|-------------|-------------------|
| userEmail (string) | 2,612 ms |
| userId (GUID) | 2,447 ms |
| isHipaa (boolean) | 2,480 ms |
| eventType (string) | 2,486 ms |

**Conclusion**: Column type has minimal impact on scan performance in Azure Table Storage.

## Technical Notes

- All scans are performed server-side in Azure
- Times include: network latency + server scan time + query parsing
- PartitionKey-based filtering provides primary optimization
- Additional column filters don't significantly impact performance when combined with partition filters