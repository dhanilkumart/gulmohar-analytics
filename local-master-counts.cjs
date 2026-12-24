const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const tables = [
  "organization",
  "outlet",
  "userAccount",
  "userOutletAssignment",
  "department",
  "employee",
  "category",
  "product",
  "canonicalDish",
  "productMaterialCost",
  "ingredient",
  "recipeItem",
  "outletProductSetting",
  "wastageReason",
  "breakageReason",
  "purchaseConsumptionCategory",
  "expenseCategory",
  "platformCommissionRate"
];

async function main() {
  console.log("\n=== Local Master Data Counts ===");

  for (const table of tables) {
    const count = await prisma[table].count();
    console.log(`${table}: ${count}`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
