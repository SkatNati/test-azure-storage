# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Development and Testing
```bash
# Run Azure Table Storage query performance test (with result iteration)
npm run test:azure-result

# Run Azure Table Storage no-result scan test (timestamp-only filter)
npm run test:azure-noresult

# Lint TypeScript files
npm run lint

# Type check without emitting files
npm run typecheck
```

### Script Execution
```bash
# Direct execution with optional parameters
npx tsx scripts/measure-azure-table-query.ts [--start YYYY-MM-DD]
npx tsx scripts/measure-azure-table-noresult.ts
```

## Architecture

This repository contains performance testing scripts for Azure Table Storage, specifically measuring query performance across different time windows.

### Key Components

1. **Query Performance Script** (`scripts/measure-azure-table-query.ts`)
   - Measures Azure Table Storage query performance across configurable date windows
   - Tests timestamp-based queries without PartitionKey/RowKey filters
   - Iterates through results without collecting/counting to measure pure iteration time
   - Generates markdown reports in `logs/` directory
   - Automatically runs validation (lint and typecheck) after measurements

2. **No-Result Scan Script** (`scripts/measure-azure-table-noresult.ts`)
   - Measures scan time for queries that return no results
   - Uses future-dated timestamp ranges to guarantee zero matches
   - Supports both connection string and Azure AD authentication
   - Outputs JSON results for easy parsing and graphing
   - Configurable windows, iterations, and tables via environment variables

### Environment Configuration

Required environment variables (in `.env` file):
- `AZURE_STORAGE_CONNECTION_STRING`: Connection string for Azure Storage
- `AZURE_TABLE_NAME`: Target table name (default: "ActivitiesISO")

Optional for AAD authentication:
- `AZURE_STORAGE_ACCOUNT_URL`: Storage account URL for managed identity/AAD auth

### TypeScript Configuration

- Strict mode enabled with comprehensive type checking
- Target: ES2020 with CommonJS modules
- All unused variables and parameters flagged as errors
- ESLint configured with TypeScript parser and recommended rules