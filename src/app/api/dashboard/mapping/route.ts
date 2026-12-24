import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireUser } from "@/lib/auth/scope";
import { canManageMasterData } from "@/lib/auth/permissions";
import { restaurantConfig } from "@/config/restaurant";
import { recordActivity } from "@/lib/audit/activity-log";
import { invalidateAnalyticsCache } from "@/lib/cache/analytics-cache";
import { reprocessHistoricalSalesItems } from "@/lib/mapping/reprocess-sales-items";

export type MappingStatus = "UNMAPPED" | "COST_MISSING" | "COMPLETE";
export type IssueType =
  | "UNMAPPED"
  | "AMBIGUOUS_MATCH"
  | "CODE_MISMATCH"
  | "NAME_MISMATCH"
  | "COST_MISSING"
  | "REPROCESSING_FAILED"
  | "COMPLETE";

async function resolveKoz001Outlet(organizationId: string) {
  return prisma.outlet.findFirst({
    where: {
      organizationId,
      code: restaurantConfig.outletCode,
      isActive: true,
    },
    select: { id: true, code: true, name: true, organizationId: true },
  });
}

export async function GET(request: Request) {
  try {
    const user = await requireUser();

    if (!canManageMasterData(user!.role)) {
      return NextResponse.json(
        { error: "Forbidden: Mapping access requires Admin or Operation Manager role" },
        { status: 403 }
      );
    }

    const outlet = await resolveKoz001Outlet(user!.organizationId);
    if (!outlet) {
      return NextResponse.json(
        { error: `Active outlet '${restaurantConfig.outletCode}' not found` },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status") || "all";
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const menuTypeFilter = searchParams.get("menuType") || "all";
    const fromDate = searchParams.get("from");
    const toDate = searchParams.get("to");

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if ((fromDate && !dateRegex.test(fromDate)) || (toDate && !dateRegex.test(toDate))) {
      return NextResponse.json({ error: "Invalid date format. Expected YYYY-MM-DD." }, { status: 400 });
    }
    if (fromDate && toDate && fromDate > toDate) {
      return NextResponse.json({ error: "Invalid date range: 'from' must be <= 'to'." }, { status: 400 });
    }

    const params: unknown[] = [outlet.id];
    let dateFilterSql = "";
    if (fromDate) {
      params.push(fromDate);
      dateFilterSql += ` AND so.order_date >= $${params.length}::date`;
    }
    if (toDate) {
      params.push(toDate);
      dateFilterSql += ` AND so.order_date <= $${params.length}::date`;
    }

    const rawGroups = await prisma.$queryRawUnsafe<
      Array<{
        petpooja_item_code: string | null;
        item_name: string;
        product_id: string | null;
        sales_qty: number;
        tx_count: number;
        last_sold: string;
        unmapped_rows: number;
      }>
    >(
      `
      SELECT
        COALESCE(soi.petpooja_item_code, '') AS petpooja_item_code,
        soi.item_name,
        MAX(soi.product_id::text) AS product_id,
        COALESCE(SUM(soi.quantity), 0)::float AS sales_qty,
        COUNT(DISTINCT soi.sales_order_id)::int AS tx_count,
        MAX(so.order_date)::text AS last_sold,
        COUNT(*) FILTER (WHERE soi.product_id IS NULL)::int AS unmapped_rows
      FROM sales_order_items soi
      JOIN sales_orders so ON so.id = soi.sales_order_id
      WHERE so.outlet_id = $1::uuid
        ${dateFilterSql}
      GROUP BY COALESCE(soi.petpooja_item_code, ''), soi.item_name
      ORDER BY last_sold DESC, sales_qty DESC
      `,
      ...params
    );

    const [products, outletSettings, costs, categories] = await Promise.all([
      prisma.product.findMany({
        where: { organizationId: user!.organizationId },
        select: {
          id: true,
          productCode: true,
          name: true,
          menuType: true,
          petpoojaShortCode: true,
          petpoojaName: true,
          categoryId: true,
          isActive: true,
        },
        orderBy: [{ name: "asc" }],
      }),
      prisma.outletProductSetting.findMany({
        where: { outletId: outlet.id },
        select: { productId: true, petpoojaItemId: true },
      }),
      prisma.productMaterialCost.findMany({
        where: {
          organizationId: user!.organizationId,
        },
        orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
        select: {
          productId: true,
          materialCost: true,
          effectiveFrom: true,
        },
      }),
      prisma.category.findMany({
        where: { organizationId: user!.organizationId, isActive: true },
        select: { id: true, name: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    const productById = new Map(products.map((p) => [p.id, p]));
    const settingByProductId = new Map(outletSettings.map((s) => [s.productId, s.petpoojaItemId]));
    const costByProductId = new Map<string, { amount: number; effectiveFrom: string }>();
    for (const c of costs) {
      if (!costByProductId.has(c.productId)) {
        costByProductId.set(c.productId, {
          amount: Number(c.materialCost),
          effectiveFrom: c.effectiveFrom.toISOString().slice(0, 10),
        });
      }
    }

    const shortCodeCounts = new Map<string, number>();
    for (const p of products) {
      const code = (p.petpoojaShortCode ?? "").trim().toLowerCase();
      if (code) shortCodeCounts.set(code, (shortCodeCounts.get(code) ?? 0) + 1);
    }

    const enriched = rawGroups.map((g) => {
      const product = g.product_id ? productById.get(g.product_id) ?? null : null;
      const petpoojaItemId = product ? settingByProductId.get(product.id) ?? null : null;
      const costInfo = product ? costByProductId.get(product.id) ?? null : null;

      let mappingStatus: MappingStatus = "UNMAPPED";
      if (product) {
        mappingStatus = costInfo ? "COMPLETE" : "COST_MISSING";
      }

      let issueType: IssueType = "COMPLETE";
      let issueReason = "Mapped with material cost";
      let recommendedAction = "None";

      const normCode = (g.petpooja_item_code || "").trim().toLowerCase();
      if (!product) {
        if (normCode && (shortCodeCounts.get(normCode) ?? 0) > 1) {
          issueType = "AMBIGUOUS_MATCH";
          issueReason = `Multiple products share shortcode '${g.petpooja_item_code}'`;
          recommendedAction = "Link exact product";
        } else {
          issueType = "UNMAPPED";
          issueReason = "No internal product linked";
          recommendedAction = "Link or create product";
        }
      } else if (g.unmapped_rows > 0) {
        issueType = "REPROCESSING_FAILED";
        issueReason = `${g.unmapped_rows} historical sales row(s) still unlinked`;
        recommendedAction = "Retry reprocessing";
      } else if (
        petpoojaItemId &&
        g.petpooja_item_code &&
        petpoojaItemId.trim().toLowerCase() !== g.petpooja_item_code.trim().toLowerCase()
      ) {
        issueType = "CODE_MISMATCH";
        issueReason = `Configured ID '${petpoojaItemId}' differs from sales code '${g.petpooja_item_code}'`;
        recommendedAction = "Review identifier";
      } else if (
        product.name.trim().toLowerCase() !== g.item_name.trim().toLowerCase()
      ) {
        issueType = "NAME_MISMATCH";
        issueReason = `Sales name '${g.item_name}' differs from product '${product.name}'`;
        recommendedAction = "Review name";
      } else if (!costInfo) {
        issueType = "COST_MISSING";
        issueReason = "Applicable material cost is missing";
        recommendedAction = "Add material cost";
      }

      return {
        key: `${g.petpooja_item_code}::${g.item_name}`,
        petpoojaItemCode: g.petpooja_item_code || "",
        itemName: g.item_name,
        productId: product?.id ?? null,
        productCode: product?.productCode ?? null,
        productName: product?.name ?? null,
        menuType: product?.menuType ?? null,
        petpoojaItemId,
        salesQuantity: g.sales_qty,
        transactionCount: g.tx_count,
        lastSoldDate: g.last_sold,
        unmappedRowsCount: g.unmapped_rows,
        mappingStatus,
        materialCostStatus: costInfo ? "AVAILABLE" : "MISSING",
        materialCostPerServing: costInfo?.amount ?? null,
        materialCostEffectiveFrom: costInfo?.effectiveFrom ?? null,
        issueType,
        issueReason,
        recommendedAction,
      };
    });

    const summary = {
      total: enriched.length,
      unmapped: enriched.filter((r) => r.mappingStatus === "UNMAPPED").length,
      costMissing: enriched.filter((r) => r.mappingStatus === "COST_MISSING").length,
      complete: enriched.filter((r) => r.mappingStatus === "COMPLETE").length,
    };

    const filtered = enriched.filter((row) => {
      if (statusFilter === "unmapped" && row.mappingStatus !== "UNMAPPED") return false;
      if (statusFilter === "cost_missing" && row.mappingStatus !== "COST_MISSING") return false;
      if (statusFilter === "complete" && row.mappingStatus !== "COMPLETE") return false;
      if (statusFilter === "issues" && row.issueType === "COMPLETE") return false;
      if (menuTypeFilter !== "all" && (row.menuType || "UNMAPPED") !== menuTypeFilter) return false;
      if (search) {
        const hay = `${row.itemName} ${row.petpoojaItemCode} ${row.productCode ?? ""} ${row.productName ?? ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return NextResponse.json({
      outlet,
      summary,
      items: filtered,
      products,
      categories,
    });
  } catch (err) {
    console.error("GET /api/dashboard/mapping error:", err);
    return NextResponse.json({ error: "Failed to load mapping data" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();

    if (!canManageMasterData(user!.role)) {
      return NextResponse.json(
        { error: "Forbidden: Mapping modifications require Admin or Operation Manager role" },
        { status: 403 }
      );
    }

    const outlet = await resolveKoz001Outlet(user!.organizationId);
    if (!outlet) {
      return NextResponse.json(
        { error: `Active outlet '${restaurantConfig.outletCode}' not found` },
        { status: 404 }
      );
    }

    const body = await request.json();
    const {
      action,
      sourceItemCode,
      sourceItemName,
      productId,
      petpoojaItemId,
      materialCostPerServing,
      effectiveFrom,
      isDaySpecial,
      newProduct,
    } = body;

    if (!sourceItemName || typeof sourceItemName !== "string") {
      return NextResponse.json({ error: "sourceItemName is required" }, { status: 400 });
    }

    const cleanCode = String(sourceItemCode ?? "").trim();
    const cleanName = sourceItemName.trim();

    if (action === "reprocess") {
      if (!productId || typeof productId !== "string") {
        return NextResponse.json({ error: "productId is required for reprocessing" }, { status: 400 });
      }
      const reprocessResult = await reprocessHistoricalSalesItems({
        outletId: outlet.id,
        productId,
        sourceItemCode: cleanCode,
        sourceItemName: cleanName,
      });

      await recordActivity(prisma, {
        organizationId: user!.organizationId,
        outletId: outlet.id,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "UPDATE",
        module: "MAPPING",
        entityId: productId,
        afterData: {
          action: "reprocess",
          sourceItemCode: cleanCode,
          sourceItemName: cleanName,
          ...reprocessResult,
        },
      });

      return NextResponse.json({ success: true, reprocessResult });
    }

    let targetProductId = productId as string | undefined;
    let classificationStatus: "APPLIED" | "PRESERVED_DAY_SPECIAL" | "SKIPPED_SHARED" = "APPLIED";
    let classificationMessage: string | null = null;

    await prisma.$transaction(async (tx) => {
      const trimmedPetpoojaId =
        typeof petpoojaItemId === "string" && petpoojaItemId.trim()
          ? petpoojaItemId.trim()
          : cleanCode || null;
      if (action === "create_new") {
        if (!newProduct?.name?.trim() || !newProduct?.productCode?.trim() || !newProduct?.categoryId) {
          throw new Error("VALIDATION: Product name, product code, and category are required");
        }
        const trimmedCode = String(newProduct.productCode).trim().toUpperCase();
        const existing = await tx.product.findUnique({
          where: {
            organizationId_productCode: {
              organizationId: user!.organizationId,
              productCode: trimmedCode,
            },
          },
        });
        if (existing) {
          throw new Error(`VALIDATION: Product code '${trimmedCode}' already exists`);
        }

        const created = await tx.product.create({
          data: {
            organizationId: user!.organizationId,
            categoryId: String(newProduct.categoryId),
            productCode: trimmedCode,
            name: String(newProduct.name).trim(),
            defaultSellingPrice: 0,
            ...(isDaySpecial === true ? { menuType: "DAY_SPECIAL" } : {}),
            petpoojaShortCode: cleanCode || null,
            petpoojaName: cleanName,
            isActive: true,
          },
        });
        targetProductId = created.id;

        await recordActivity(tx, {
          organizationId: user!.organizationId,
          outletId: outlet.id,
          actorUserId: user!.id,
          actorRole: user!.role,
          action: "CREATE",
          module: "MAPPING",
          entityId: created.id,
          afterData: {
            action: "create_new_product",
            productCode: created.productCode,
            name: created.name,
            sourceItemCode: cleanCode,
            sourceItemName: cleanName,
          },
        });
      } else if (action === "link_existing") {
        if (!targetProductId) {
          throw new Error("VALIDATION: productId is required");
        }
        const prod = await tx.product.findFirst({
          where: { id: targetProductId, organizationId: user!.organizationId },
        });
        if (!prod) {
          throw new Error("VALIDATION: Selected product not found in organization");
        }
        if (isDaySpecial === true && prod.menuType === "NORMAL") {
          const [otherSalesCount, otherOutletSettingCount] = await Promise.all([
            tx.salesOrderItem.count({
              where: {
                productId: prod.id,
                NOT: {
                  itemName: cleanName,
                  ...(cleanCode ? { petpoojaItemCode: cleanCode } : {}),
                },
              },
            }),
            tx.outletProductSetting.count({
              where: {
                productId: prod.id,
                NOT: {
                  outletId: outlet.id,
                  ...(trimmedPetpoojaId ? { petpoojaItemId: trimmedPetpoojaId } : {}),
                },
              },
            }),
          ]);
          if (otherSalesCount === 0 && otherOutletSettingCount === 0) {
            await tx.product.update({
              where: { id: prod.id },
              data: { menuType: "DAY_SPECIAL" },
            });
          } else {
            classificationStatus = "SKIPPED_SHARED";
            classificationMessage =
              "Mapping saved, but Day Special classification was skipped because this product is shared with other mappings.";
          }
        } else if (isDaySpecial !== true && prod.menuType === "DAY_SPECIAL") {
          classificationStatus = "PRESERVED_DAY_SPECIAL";
          classificationMessage =
            "Mapping saved. Existing Day Special classification on this product was preserved.";
        }
      } else {
        throw new Error("VALIDATION: Unsupported mapping action");
      }

      await tx.outletProductSetting.upsert({
        where: {
          outletId_productId: {
            outletId: outlet.id,
            productId: targetProductId!,
          },
        },
        update: {
          petpoojaItemId: trimmedPetpoojaId,
        },
        create: {
          outletId: outlet.id,
          productId: targetProductId!,
          petpoojaItemId: trimmedPetpoojaId,
        },
      });

      if (
        materialCostPerServing !== undefined &&
        materialCostPerServing !== null &&
        String(materialCostPerServing).trim() !== ""
      ) {
        const costVal = Number(materialCostPerServing);
        if (Number.isNaN(costVal) || costVal < 0) {
          throw new Error("VALIDATION: Material cost must be a non-negative number");
        }
        const effDate = effectiveFrom ? new Date(effectiveFrom) : new Date();
        await tx.productMaterialCost.create({
          data: {
            organizationId: user!.organizationId,
            productId: targetProductId!,
            materialCost: costVal,
            effectiveFrom: effDate,
            recordedById: user!.id,
          },
        });
      }

      await recordActivity(tx, {
        organizationId: user!.organizationId,
        outletId: outlet.id,
        actorUserId: user!.id,
        actorRole: user!.role,
        action: "UPDATE",
        module: "MAPPING",
        entityId: targetProductId!,
        afterData: {
          action,
          sourceItemCode: cleanCode,
          sourceItemName: cleanName,
          petpoojaItemId: trimmedPetpoojaId,
          materialCostPerServing:
            materialCostPerServing !== undefined && String(materialCostPerServing).trim() !== ""
              ? Number(materialCostPerServing)
              : null,
        },
      });
    });

    // Run historical reprocessing outside the mapping save transaction
    // so a reprocessing failure never rolls back a saved mapping.
    let reprocessResult = { updatedCount: 0, skippedCount: 0, failedCount: 0 };
    let reprocessError: string | null = null;
    try {
      reprocessResult = await reprocessHistoricalSalesItems({
        outletId: outlet.id,
        productId: targetProductId!,
        sourceItemCode: cleanCode,
        sourceItemName: cleanName,
      });
    } catch (reErr) {
      reprocessError = reErr instanceof Error ? reErr.message : "Reprocessing failed";
      reprocessResult.failedCount = 1;
    }

    invalidateAnalyticsCache(user!.organizationId);

    return NextResponse.json({
      success: true,
      productId: targetProductId,
      classificationStatus,
      classificationMessage,
      reprocessResult,
      reprocessError,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save mapping";
    if (msg.startsWith("VALIDATION:")) {
      return NextResponse.json({ error: msg.replace("VALIDATION:", "").trim() }, { status: 400 });
    }
    console.error("POST /api/dashboard/mapping error:", err);
    return NextResponse.json({ error: "Failed to save mapping" }, { status: 500 });
  }
}
