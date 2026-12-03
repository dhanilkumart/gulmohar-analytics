import assert from "node:assert/strict";
import { test } from "node:test";
import { PetpoojaResolver, type OutletResolutionContext } from "../src/lib/petpooja/resolver";

function makeContext(): OutletResolutionContext {
  const outletItemSettingsMap = new Map<string, string>([["PP-ID-100", "prod-normal-salad"]]);
  const orgProductCodeMap = new Map<string, string>();
  const channelProducts = [
    { id: "prod-normal-salad", menuType: "NORMAL", petpoojaShortCode: "1", petpoojaName: "Green Salad", name: "Green Salad" },
    { id: "prod-del-salad", menuType: "DELIVERY", petpoojaShortCode: "1 [d]", petpoojaName: "Green Salad [D]", name: "Green Salad [D]" },
    { id: "prod-tak-salad", menuType: "TAKEAWAY", petpoojaShortCode: "1 [T]", petpoojaName: "Green Salad [T]", name: "Green Salad [T]" },
    { id: "prod-ds-thali", menuType: "DAY_SPECIAL", petpoojaShortCode: "313", petpoojaName: "Ds-amrthsari Thali", name: "Ds-amrthsari Thali" },
    { id: "prod-fries-reg", menuType: "NORMAL", petpoojaShortCode: "16", petpoojaName: "French Fries", name: "French Fries (Regular)" },
    { id: "prod-fries-chz", menuType: "NORMAL", petpoojaShortCode: "16", petpoojaName: "French Fries", name: "French Fries (Cheesy)" },
    { id: "prod-gobi-dry", menuType: "NORMAL", petpoojaShortCode: "55", petpoojaName: "Gobi Manchurian", name: "Gobi Manchurian (Dry)" },
    { id: "prod-gobi-gravy", menuType: "NORMAL", petpoojaShortCode: "55", petpoojaName: "Gobi Manchurian", name: "Gobi Manchurian (Gravy)" },
  ];

  return {
    outlet: { outletId: "out-1", outletCode: "KOZ-001", outletName: "Gulmohar", organizationId: "org-1" },
    outletItemSettingsMap,
    orgProductCodeMap,
    channelProducts,
  };
}

test("PetpoojaResolver resolves by itemid, channel-scoped shortCode, and exact variant name", () => {
  const resolver = new PetpoojaResolver();
  const ctx = makeContext();

  // 1. Outlet-specific itemid
  const r1 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "PP-ID-100", petpoojaItemCode: "", itemName: "Green Salad", orderType: "Dine In" });
  assert.equal(r1.productId, "prod-normal-salad");

  // 2. Channel-scoped shortCode (Delivery vs Takeaway)
  const r2 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "NEW-ID", petpoojaItemCode: "1 [d]", itemName: "Green Salad [D]", orderType: "Delivery" });
  assert.equal(r2.productId, "prod-del-salad");

  const r3 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "NEW-ID-2", petpoojaItemCode: "1 [T]", itemName: "Green Salad [T]", orderType: "Pick Up" });
  assert.equal(r3.productId, "prod-tak-salad");

  // 3. Day Special on Dine In
  const r4 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "NEW-ID-3", petpoojaItemCode: "313", itemName: "Ds-amrthsari Thali", orderType: "Dine In" });
  assert.equal(r4.productId, "prod-ds-thali");

  // 4. Variants: Regular/Cheesy and Dry/Gravy (shortCode "16" & "55" are ambiguous, so exact name resolves)
  const r5 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "VAR-1", petpoojaItemCode: "16", itemName: "French Fries (Cheesy)", orderType: "Dine In" });
  assert.equal(r5.productId, "prod-fries-chz");

  const r6 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "VAR-2", petpoojaItemCode: "55", itemName: "Gobi Manchurian (Gravy)", orderType: "Dine In" });
  assert.equal(r6.productId, "prod-gobi-gravy");

  // 5. Cross-channel isolation: Delivery [D] item does NOT resolve on Dine In
  const r7 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "NEW-ID-4", petpoojaItemCode: "1 [d]", itemName: "Green Salad [D]", orderType: "Dine In" });
  assert.equal(r7.productId, null);

  // 6. Unknown item -> null
  const r8 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "UNKNOWN", petpoojaItemCode: "999", itemName: "New Mystery Dish", orderType: "Dine In" });
  assert.equal(r8.productId, null);
});

