import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { Prisma, PrismaClient } from "@prisma/client";
import { restaurantConfig } from "../src/config/restaurant";

const prisma = new PrismaClient();

export type MenuType = "NORMAL" | "DELIVERY" | "TAKEAWAY" | "DAY_SPECIAL";

export function classifyMenuType(name: string): MenuType {
  const trimmed = name.trim();
  if (trimmed.endsWith("[D]") || trimmed.endsWith("[d]")) return "DELIVERY";
  if (trimmed.endsWith("[T]") || trimmed.endsWith("[t]")) return "TAKEAWAY";
  if (/^ds-/i.test(trimmed)) return "DAY_SPECIAL";
  return "NORMAL";
}

export function cleanDishName(name: string): string {
  return name
    .trim()
    .replace(/\s*\[(D|T)\]$/i, "")
    .replace(/^ds-\s*/i, "")
    .trim();
}

export function cleanCategoryName(category: string): string {
  return category.trim().replace(/\s*\[(D|T)\]$/i, "").trim();
}

// 20 user-approved mappings from possible-matching-dishes(1).xlsx
export const APPROVED_COST_MAPPINGS: Array<{
  petpoojaBaseName: string;
  variationName?: string;
  costingName: string;
}> = [
  { petpoojaBaseName: "French Fries", variationName: "Regular", costingName: "French fries (Regular)" },
  { petpoojaBaseName: "French Fries", variationName: "Cheesy", costingName: "French fries (Cheesy)" },
  { petpoojaBaseName: "Gobi Manchurian", variationName: "Dry", costingName: "Gobi Manchurian Dry" },
  { petpoojaBaseName: "Gobi Manchurian", variationName: "Gravy", costingName: "Gobi Manchurian (Gravy)" },
  { petpoojaBaseName: "Paneer Manchurian", variationName: "Dry", costingName: "Paneer Manchurian  Dry" },
  { petpoojaBaseName: "Paneer Manchurian", variationName: "Gravy", costingName: "Paneer Manchurian (Gravy)" },
  { petpoojaBaseName: "Mushroom Manchurian", variationName: "Dry", costingName: "Mushroom Manchurian Dry" },
  { petpoojaBaseName: "Mushroom Manchurian", variationName: "Gravy", costingName: "Mushroom Manchurian (Gravy)" },
  { petpoojaBaseName: "Gobi Chilli Garlic", variationName: "Dry", costingName: "Gobi Chilli Garlic  Dry" },
  { petpoojaBaseName: "Gobi Chilli Garlic", variationName: "Gravy", costingName: "Gobi Chilli Garlic (Gravy)" },
  { petpoojaBaseName: "Paneer Chilli Garlic", variationName: "Dry", costingName: "Paneer Chilli Garlic Dry" },
  { petpoojaBaseName: "Paneer Chilli Garlic", variationName: "Gravy", costingName: "Paneer Chilli Garlic (Gravy)" },
  { petpoojaBaseName: "Mushroom Chilli Garlic", variationName: "Dry", costingName: "Mushroom Chilli Garlic Dry" },
  { petpoojaBaseName: "Mushroom Chilli Garlic", variationName: "Gravy", costingName: "Mushroom Chilli Garlic (Gravy)" },
  { petpoojaBaseName: "amrthsari Thali", costingName: "Amritsari Thali" },
  { petpoojaBaseName: "Missi Rotti", costingName: "Missi Roti" },
  { petpoojaBaseName: "paneer Pasanda", costingName: "Paneer Pasanda**" },
  { petpoojaBaseName: "Gobi Manchurian Dry (single)", costingName: "Gobi Manchurian Dry" },
  { petpoojaBaseName: "Pappad", variationName: "Roasted", costingName: "Roasted Papad (Set)" },
  { petpoojaBaseName: "Pappad", variationName: "Masala", costingName: "Masala Papad (Set)" },
];

export async function runImport(
  menuRows: Array<{
    name: string;
    shortCode: string;
    category: string;
    price: number;
    variationGroup?: string;
    variations?: Array<{ name: string; price: number }>;
  }>,
  costRows: Array<{ category: string; name: string; cost: number }>
) {
  const outlet = await prisma.outlet.findFirst({
    where: { code: restaurantConfig.outletCode, isActive: true },
    select: { id: true, organizationId: true },
  });
  if (!outlet) throw new Error("Active outlet not found.");

  const effectiveDate = new Date("2026-11-01T00:00:00.000Z");
  const costByName = new Map<string, number>();
  for (const c of costRows) {
    costByName.set(c.name.trim().toLowerCase(), c.cost);
  }

  let productsCreated = 0;
  let productsUpdated = 0;
  let mappingsUpserted = 0;
  let costsInserted = 0;
  let missingCosts = 0;

  await prisma.$transaction(async (tx) => {
    for (const row of menuRows) {
      const menuType = classifyMenuType(row.name);
      const catName = cleanCategoryName(row.category);
      const catCode = `PP-${catName.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 24)}`;

      const category = await tx.category.upsert({
        where: { organizationId_categoryCode: { organizationId: outlet.organizationId, categoryCode: catCode } },
        create: { organizationId: outlet.organizationId, categoryCode: catCode, name: catName, isActive: true },
        update: { name: catName, isActive: true },
      });

      const variants =
        row.variations && row.variations.length > 0
          ? row.variations.map((v) => ({ variationName: v.name, price: v.price }))
          : [{ variationName: null as string | null, price: row.price }];

      for (const v of variants) {
        const suffix = v.variationName ? `-${v.variationName.toUpperCase()}` : "";
        const productCode = `PP-${row.shortCode.trim().replace(/\s+/g, "_")}${suffix}`;
        const displayName = v.variationName ? `${row.name.trim()} (${v.variationName})` : row.name.trim();

        const existing = await tx.product.findUnique({
          where: { organizationId_productCode: { organizationId: outlet.organizationId, productCode } },
          select: { id: true },
        });

        const product = await tx.product.upsert({
          where: { organizationId_productCode: { organizationId: outlet.organizationId, productCode } },
          create: {
            organizationId: outlet.organizationId,
            categoryId: category.id,
            productCode,
            name: displayName,
            defaultSellingPrice: new Prisma.Decimal(v.price.toFixed(2)),
            menuType,
            variationName: v.variationName,
            petpoojaName: row.name.trim(),
            petpoojaShortCode: row.shortCode.trim(),
            isActive: true,
          },
          update: {
            categoryId: category.id,
            name: displayName,
            defaultSellingPrice: new Prisma.Decimal(v.price.toFixed(2)),
            menuType,
            variationName: v.variationName,
            petpoojaName: row.name.trim(),
            petpoojaShortCode: row.shortCode.trim(),
          },
        });

        if (existing) productsUpdated++;
        else productsCreated++;

        await tx.outletProductSetting.upsert({
          where: { outletId_productId: { outletId: outlet.id, productId: product.id } },
          create: { outletId: outlet.id, productId: product.id, petpoojaItemId: null, isAvailable: true },
          update: { isAvailable: true },
        });
        mappingsUpserted++;

        // Resolve cost: exact match or approved mapping
        const baseClean = cleanDishName(row.name);
        const approved = APPROVED_COST_MAPPINGS.find(
          (m) =>
            m.petpoojaBaseName.toLowerCase() === baseClean.toLowerCase() &&
            (!m.variationName || m.variationName.toLowerCase() === (v.variationName ?? "").toLowerCase())
        );

        const costValue = approved
          ? costByName.get(approved.costingName.trim().toLowerCase()) ?? null
          : costByName.get(baseClean.toLowerCase()) ?? null;

        if (costValue !== null) {
          const existingCost = await tx.productMaterialCost.findFirst({
            where: { productId: product.id, effectiveFrom: effectiveDate },
          });
          if (!existingCost) {
            await tx.productMaterialCost.create({
              data: {
                organizationId: outlet.organizationId,
                productId: product.id,
                materialCost: new Prisma.Decimal(costValue.toFixed(2)),
                effectiveFrom: effectiveDate,
                notes: approved ? `Approved mapping: ${approved.costingName}` : "Exact name match",
              },
            });
            costsInserted++;
          }
        } else {
          missingCosts++;
        }
      }
    }
  }, { timeout: 120000, maxWait: 10000 });

  return { productsCreated, productsUpdated, mappingsUpserted, costsInserted, missingCosts };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

export async function main(args = process.argv.slice(2)) {
  const menuPath = args.find((a) => a.startsWith("--menu="))?.slice(7) ?? "prisma/seeds/data/Gulmohar Menu.csv";
  const costingPath = args.find((a) => a.startsWith("--costing="))?.slice(10);
  if (!costingPath) throw new Error("--costing=<path> is required");

  const lines = readFileSync(menuPath, "utf8").split(/\r?\n/).filter((l) => l.trim().length > 0);
  const header = parseCsvLine(lines[0]);
  const idx = (col: string) => header.indexOf(col);

  const menuRows = lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const name = cols[idx("Name")] ?? "";
    const shortCode = cols[idx("Short_Code")] ?? "";
    const category = cols[idx("Category")] ?? "";
    const price = Number(cols[idx("Price")] ?? 0) || 0;
    const variationGroup = cols[idx("Variation_group_name")] ?? "";
    const variations: Array<{ name: string; price: number }> = [];
    if (variationGroup.trim() === "Customisation") {
      // Two variation pairs in CSV columns 23..30
      const v1Name = cols[23]?.trim();
      const v1Price = Number(cols[24] ?? 0) || 0;
      const v2Name = cols[27]?.trim();
      const v2Price = Number(cols[28] ?? 0) || 0;
      if (v1Name) variations.push({ name: v1Name, price: v1Price });
      if (v2Name) variations.push({ name: v2Name, price: v2Price });
    }
    return { name, shortCode, category, price, variationGroup, variations };
  });

  const costRows = JSON.parse(readFileSync(costingPath, "utf8")) as Array<{ category: string; name: string; cost: number }>;
  const summary = await runImport(menuRows, costRows);
  console.log(JSON.stringify({ csvRows: menuRows.length, costRows: costRows.length, ...summary }, null, 2));
  await prisma.$disconnect();
}

if (basename(process.argv[1] ?? "") === "import-petpooja-menu-cost.ts") void main();

