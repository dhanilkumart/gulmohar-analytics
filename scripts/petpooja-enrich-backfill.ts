import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { parseEnv } from "node:util";
import { PrismaClient } from "@prisma/client";
import { restaurantConfig } from "../src/config/restaurant";
import { BackfillStateStore, runHistoricalBackfill } from "../src/lib/petpooja/enrich-backfill";
import { PetpoojaIngestionService, type IngestionPrismaClient, type IngestionTransactionClient } from "../src/lib/petpooja/ingestion-service";
import { PetpoojaResolver } from "../src/lib/petpooja/resolver";
import { withSyncLock } from "../src/lib/petpooja/sync-lock";
import { retrySync, ScheduledPetpoojaClient } from "../src/lib/petpooja/sync-retry";

export async function main(args = process.argv.slice(2)): Promise<void> {
  if (args.includes("--help")) {
    console.log("Petpooja enrichment backfill: [--dry-run] [--from=YYYY-MM-DD] [--to=YYYY-MM-DD] [--state-dir=PATH]");
    return;
  }

  if (existsSync(".env")) {
    for (const [key, value] of Object.entries(parseEnv(readFileSync(".env", "utf8")))) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }

  const dryRun = args.includes("--dry-run");
  const from = args.find((a) => a.startsWith("--from="))?.slice(7);
  const to = args.find((a) => a.startsWith("--to="))?.slice(5);
  const stateDir = args.find((a) => a.startsWith("--state-dir="))?.slice(12) ?? join(homedir(), ".gulmohar-backfill");

  const abort = new AbortController();
  process.once("SIGINT", () => abort.abort());
  process.once("SIGTERM", () => abort.abort());

  const url = new URL(process.env.DATABASE_URL ?? "");
  const client = new PrismaClient({ datasources: { db: { url: url.toString() } }, log: [] });

  try {
    const execute = async () => {
      const outlet = await client.outlet.findUnique({
        where: { code: restaurantConfig.outletCode },
        select: { id: true, isActive: true, petpoojaRestId: true, organizationId: true },
      });
      if (!outlet?.isActive || !outlet.petpoojaRestId || process.env.PETPOOJA_REST_ID !== outlet.petpoojaRestId) {
        throw new Error("invalid_outlet_mapping");
      }

      const retry = { attempts: 3, baseDelayMs: 1000, maxDelayMs: 30000, signal: abort.signal };
      const api = new ScheduledPetpoojaClient(outlet.petpoojaRestId, retry, 30000);
      api.validateConfig();

      const resolver = new PetpoojaResolver(client);
      const context = await resolver.buildOutletResolutionContext({
        outletId: outlet.id,
        outletCode: restaurantConfig.outletCode,
        outletName: restaurantConfig.outletCode,
        organizationId: outlet.organizationId,
      });

      const resilient: IngestionPrismaClient = {
        salesOrder: client.salesOrder,
        salesOrderItem: client.salesOrderItem,
        $transaction: <T>(fn: (tx: IngestionTransactionClient) => Promise<T>) =>
          retrySync(() => client.$transaction((tx) => fn(tx as unknown as IngestionTransactionClient), { maxWait: 5000, timeout: 10000 }), retry),
      };
      const ingestion = new PetpoojaIngestionService(resilient, resolver);
      const store = new BackfillStateStore(stateDir);

      const summary = await runHistoricalBackfill(
        { from, to, now: new Date(), dryRun, signal: abort.signal },
        store,
        (date) => api.fetchAllOrders(date, { signal: abort.signal }),
        (order) => ingestion.ingestOrder(order, context)
      );
      console.log(JSON.stringify({ event: "backfill_finished", dryRun, ...summary }));
      return summary.exitCode;
    };

    process.exitCode = dryRun ? await execute() : await withSyncLock(url.toString(), 3600_000, execute);
  } finally {
    await client.$disconnect();
  }
}

if (basename(process.argv[1] ?? "") === "petpooja-enrich-backfill.ts") void main();
