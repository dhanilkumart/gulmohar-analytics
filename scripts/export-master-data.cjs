const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const TABLES = [
  ["categories", "organization_id"],
  ["canonical_dishes", "organization_id"],
  ["products", "organization_id"],
  ["product_material_costs", "organization_id"],
  ["outlet_product_settings", "outlet_id"],
  ["departments", "outlet_id"],
  ["purchase_consumption_categories", "organization_id"],
  ["expense_categories", "organization_id"],
  ["platform_commission_rates", "organization_id"],
  ["wastage_reasons", "organization_id"],
  ["breakage_reasons", "organization_id"],
  ["wastage_items", "organization_id"],
  ["breakage_items", "organization_id"],
  ["ingredients", "organization_id"]
];

async function main() {
  const [organizations] = await prisma.$queryRaw`
    SELECT to_jsonb(o) AS data
    FROM organizations o
    WHERE code = 'AG'
  `;

  if (!organizations) throw new Error("Organization AG not found");

  const org = organizations.data;

  const [outlets] = await prisma.$queryRaw`
    SELECT to_jsonb(o) AS data
    FROM outlets o
    WHERE organization_id = ${org.id}::uuid
      AND code = 'KOZ-001'
  `;

  if (!outlets) throw new Error("Outlet KOZ-001 not found");

  const outlet = outlets.data;

  const exportData = {
    metadata: {
      generatedAt: new Date().toISOString(),
      sourceDatabase: "gulmohar_analytics",
      organizationCode: org.code,
      organizationId: org.id,
      outletCode: outlet.code,
      outletId: outlet.id,
      excluded: [
        "user_accounts",
        "user_sessions",
        "login_attempts",
        "sales_orders",
        "sales_order_items",
        "purchases",
        "consumption",
        "expenses",
        "attendance",
        "activity_logs"
      ]
    },
    organization: org,
    outlet,
    tables: {}
  };

  for (const [table, scopeColumn] of TABLES) {
    const scopeId =
      scopeColumn === "outlet_id" ? outlet.id : org.id;

    const rows = await prisma.$queryRawUnsafe(
      `SELECT COALESCE(json_agg(to_jsonb(t) ORDER BY t.id), '[]'::json) AS rows
       FROM "${table}" t
       WHERE "${scopeColumn}" = $1::uuid`,
      scopeId
    );

    exportData.tables[table] = rows[0].rows;

    console.log(`${table}: ${rows[0].rows.length}`);
  }

  // Local user IDs must not be carried into production.
  for (const row of exportData.tables.product_material_costs) {
    row.recorded_by_id = null;
  }

  const output = path.resolve(
    "deployment-audit/gulmohar-master-data.json"
  );

  fs.writeFileSync(output, JSON.stringify(exportData, null, 2));

  console.log("\nExport completed:");
  console.log(output);
  console.log("Products:", exportData.tables.products.length);
  console.log("Categories:", exportData.tables.categories.length);
  console.log("Canonical dishes:", exportData.tables.canonical_dishes.length);
  console.log("Material costs:", exportData.tables.product_material_costs.length);
}

main()
  .catch(error => {
    console.error("EXPORT FAILED:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
