#!/usr/bin/env tsx
/**
 * Measure "no-result" scan time for Azure Table Storage using only the system Timestamp filter
 * (no PartitionKey/RowKey) across configurable day windows.
 *
 * ✅ Aligns with your auth style:
 *    - Connection string (AZURE_STORAGE_CONNECTION_STRING), or
 *    - Managed identity/AAD via AZURE_STORAGE_ACCOUNT_URL + DefaultAzureCredential
 * ✅ Targets your tables:
 *    - Activities (default)
 *    - Optionally HIPAALogs as well (INCLUDE_HIPAA=true)
 *
 * Strategy:
 *  - For each window in WINDOWS (default: 1,5,10,15,20,30,45,60,75,90 days),
 *    run ITERATIONS (default: 10) no-result scans **only on Timestamp** over a FUTURE range:
 *      [ now + FUTURE_OFFSET_DAYS, now + FUTURE_OFFSET_DAYS + windowDays )
 *    This guarantees zero matches (unless you write future-dated rows), while avoiding PK/RK.
 *  - Fully consume the async iterator so the service completes the query path.
 *  - Emit compact JSON for easy ingestion/graphing.
 *
 * Env vars:
 *  - AZURE_STORAGE_CONNECTION_STRING (optional if using AAD)
 *  - AZURE_STORAGE_ACCOUNT_URL (e.g., https://<acct>.table.core.windows.net) for AAD
 *  - WINDOWS="1,5,10,20,30,60,90"
 *  - ITERATIONS=10
 *  - FUTURE_OFFSET_DAYS=7
 *  - TABLES="Activities"            // comma-separated; default "Activities"
 *  - INCLUDE_HIPAA=true             // if set true and not present in TABLES, adds "HIPAALogs"
 */

import { TableClient, odata } from "@azure/data-tables";
import { DefaultAzureCredential } from "@azure/identity";
import * as dotenv from 'dotenv';
import { dirname, join } from 'path';
dotenv.config({ path: join(dirname(__filename), '..', '.env') });

// ---------- config helpers ----------
const ITERATIONS = parseInt(process.env.ITERATIONS ?? "10", 10);
const FUTURE_OFFSET_DAYS = parseInt(process.env.FUTURE_OFFSET_DAYS ?? "7", 10);
const WINDOWS_DEFAULT = [1, 5, 10, 15, 20, 30, 45, 60, 75, 90];

const includeHipaa = (process.env.INCLUDE_HIPAA ?? "false").toLowerCase() === "true";
const tablesFromEnv = ("ActivitiesISO")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const TABLES = Array.from(
  new Set([...tablesFromEnv, ...(includeHipaa && !tablesFromEnv.includes("HIPAALogs") ? ["HIPAALogs"] : [])])
);

const windows = (process.env.WINDOWS ?? "")
  .split(",")
  .map((s) => parseInt(s.trim(), 10))
  .filter((n) => Number.isFinite(n) && n > 0);

const DAY_WINDOWS = windows.length ? windows : WINDOWS_DEFAULT;

function buildClient(tableName: string): TableClient {
  const cs = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const accountUrl = process.env.AZURE_STORAGE_ACCOUNT_URL;
  if (cs) {
    return TableClient.fromConnectionString(cs, tableName);
  }
  if (accountUrl) {
    return new TableClient(accountUrl, tableName, new DefaultAzureCredential());
  }
  throw new Error("Azure Storage connection not configured. Provide AZURE_STORAGE_CONNECTION_STRING or AZURE_STORAGE_ACCOUNT_URL.");
}

// ---------- time helpers ----------
function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}
const tNowNs = () => process.hrtime.bigint();
const nsToMs = (ns: bigint) => Number(ns) / 1_000_000;

type PerTable = {
  table: string;
  iterations: number;
  futureOffsetDays: number;
  windows: number[];
  samples: Record<number, number[]>; // windowDays -> list of ms
  averages: Record<number, number>;  // windowDays -> avg ms
};

// ---------- core scan ----------
async function scanNoResultTimestampOnly(client: TableClient, windowDays: number): Promise<number> {
  const start = addDays(new Date(), FUTURE_OFFSET_DAYS);
  const end = addDays(start, windowDays);

  // Use **system property** Timestamp only — NO PK/RK hints
  const filter = odata`datetime ge ${start} and datetime lt ${end}`;

  const t0 = tNowNs();
  // Fully iterate (even though we expect no rows)
  for await (const _ of client.listEntities({ queryOptions: { filter } })) {
    // no-op; intentionally empty
  }
  return nsToMs(tNowNs() - t0);
}

// ---------- runner ----------
async function runForTable(tableName: string): Promise<PerTable> {
  const client = buildClient(tableName);
  const samples: Record<number, number[]> = {};
  const averages: Record<number, number> = {};

  for (const w of DAY_WINDOWS) {
    samples[w] = [];
    for (let i = 0; i < ITERATIONS; i++) {
      const ms = await scanNoResultTimestampOnly(client, w);
      samples[w].push(ms);
    }
    const avg = samples[w].reduce((a, b) => a + b, 0) / samples[w].length;
    averages[w] = avg;
  }

  return {
    table: tableName,
    iterations: ITERATIONS,
    futureOffsetDays: FUTURE_OFFSET_DAYS,
    windows: DAY_WINDOWS,
    samples,
    averages,
  };
}

async function main() {
  const perTable: PerTable[] = [];
  for (const t of TABLES) {
    perTable.push(await runForTable(t));
  }
  const out = {
    when: new Date().toISOString(),
    accountUrl: process.env.AZURE_STORAGE_ACCOUNT_URL ?? null,
    usedConnectionString: Boolean(process.env.AZURE_STORAGE_CONNECTION_STRING),
    results: perTable,
  };
  // Machine-parsable summary
  console.log(JSON.stringify(out, null, 2));
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exit(1);
});
