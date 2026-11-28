import { mkdir, open, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { istDate, shiftSyncDate, validSyncDate } from "./daily-sync";
import { normalizePetpoojaOrder } from "./normalizer";
import type { NormalizedSalesOrder, PetpoojaPaginationResult } from "@/types/petpooja";
import type { OrderIngestionResult } from "./ingestion-service";

export const BACKFILL_MIN_DATE = "2025-01-01";

export interface BackfillState {
  version: 1;
  completedDates: string[];
  failedDates: string[];
  processedOrders: number;
  createdOrders: number;
  updatedOrders: number;
  skippedOrders: number;
  failedOrders: number;
}

export class BackfillStateStore {
  constructor(public readonly directory: string) {}

  async load(): Promise<BackfillState> {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    try {
      const raw = await readFile(join(this.directory, "backfill-state.json"), "utf8");
      const parsed = JSON.parse(raw) as BackfillState;
      if (parsed.version !== 1 || !Array.isArray(parsed.completedDates) || !Array.isArray(parsed.failedDates)) {
        throw new Error("invalid_backfill_state");
      }
      return parsed;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return {
          version: 1,
          completedDates: [],
          failedDates: [],
          processedOrders: 0,
          createdOrders: 0,
          updatedOrders: 0,
          skippedOrders: 0,
          failedOrders: 0,
        };
      }
      throw error;
    }
  }

  async save(state: BackfillState): Promise<void> {
    const tmp = join(this.directory, "backfill-state.json.tmp");
    const file = await open(tmp, "w", 0o600);
    try {
      await file.writeFile(JSON.stringify(state, null, 2) + "\n");
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(tmp, join(this.directory, "backfill-state.json"));
  }
}

export function resolveBackfillRange(options: { from?: string; to?: string; now: Date }): string[] {
  const latestCompleted = shiftSyncDate(istDate(options.now), -1);
  const from = options.from ?? BACKFILL_MIN_DATE;
  const to = options.to ?? latestCompleted;

  if (!validSyncDate(from) || !validSyncDate(to) || from > to) {
    throw new Error("invalid_dates");
  }
  if (from < BACKFILL_MIN_DATE) {
    throw new Error("backfill_before_2025_01_01");
  }
  if (to > latestCompleted) {
    throw new Error("backfill_future_or_incomplete_date");
  }

  const dates: string[] = [];
  for (let d = from; d <= to; d = shiftSyncDate(d, 1)) {
    dates.push(d);
  }
  return dates;
}

export interface BackfillRunOptions {
  from?: string;
  to?: string;
  now: Date;
  dryRun: boolean;
  signal?: AbortSignal;
}

export interface BackfillSummary {
  exitCode: number;
  datesAttempted: number;
  datesSucceeded: number;
  datesFailed: number;
  processedOrders: number;
  createdOrders: number;
  updatedOrders: number;
  skippedOrders: number;
  failedOrders: number;
  deduplicatedOrders: number;
}

export async function runHistoricalBackfill(
  options: BackfillRunOptions,
  stateStore: BackfillStateStore,
  fetchDate: (date: string) => Promise<PetpoojaPaginationResult>,
  ingestOrder: (order: NormalizedSalesOrder) => Promise<OrderIngestionResult>
): Promise<BackfillSummary> {
  const dates = resolveBackfillRange({ from: options.from, to: options.to, now: options.now });
  const state = await stateStore.load();
  const completedSet = new Set(state.completedDates);
  const seenOrders = new Set<string>();

  let datesAttempted = 0;
  let datesSucceeded = 0;
  let datesFailed = 0;
  let processedOrders = 0;
  let createdOrders = 0;
  let updatedOrders = 0;
  let skippedOrders = 0;
  let failedOrders = 0;
  let deduplicatedOrders = 0;

  for (const date of dates) {
    if (options.signal?.aborted) break;
    if (completedSet.has(date)) continue;

    datesAttempted++;
    try {
      const pageResult = await fetchDate(date);
      let dateHadFailure = false;

      for (const entry of pageResult.orders) {
        if (options.signal?.aborted) break;
        const norm = normalizePetpoojaOrder(entry);
        if (!norm.success || !norm.order) {
          failedOrders++;
          dateHadFailure = true;
          continue;
        }
        if (norm.order.orderDate < BACKFILL_MIN_DATE) {
          skippedOrders++;
          continue;
        }

        const dedupKey = `${norm.order.petpoojaRestId}:${norm.order.petpoojaOrderId}:${norm.order.orderDate}`;
        if (seenOrders.has(dedupKey)) {
          deduplicatedOrders++;
          continue;
        }
        seenOrders.add(dedupKey);
        processedOrders++;

        if (options.dryRun) {
          continue;
        }

        const res = await ingestOrder(norm.order);
        if (!res.success) {
          failedOrders++;
          dateHadFailure = true;
        } else if (res.status === "created") {
          createdOrders++;
        } else if (res.status === "updated") {
          updatedOrders++;
        } else {
          skippedOrders++;
        }
      }

      if (dateHadFailure) {
        datesFailed++;
        if (!state.failedDates.includes(date)) state.failedDates.push(date);
      } else {
        datesSucceeded++;
        state.failedDates = state.failedDates.filter((d) => d !== date);
        if (!options.dryRun) {
          completedSet.add(date);
          state.completedDates = [...completedSet].sort();
        }
      }
    } catch {
      datesFailed++;
      if (!state.failedDates.includes(date)) state.failedDates.push(date);
    }

    if (!options.dryRun) {
      state.processedOrders += processedOrders;
      state.createdOrders += createdOrders;
      state.updatedOrders += updatedOrders;
      state.skippedOrders += skippedOrders;
      state.failedOrders += failedOrders;
      await stateStore.save(state);
    }
  }

  return {
    exitCode: datesFailed > 0 || options.signal?.aborted ? 2 : 0,
    datesAttempted,
    datesSucceeded,
    datesFailed,
    processedOrders,
    createdOrders,
    updatedOrders,
    skippedOrders,
    failedOrders,
    deduplicatedOrders,
  };
}
