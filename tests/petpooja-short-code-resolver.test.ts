import assert from "node:assert/strict";
import { PetpoojaResolver, type ResolvedOutlet } from "@/lib/petpooja/resolver";

const outlet: ResolvedOutlet = {
  outletId: "outlet-1",
  organizationId: "org-1",
  outletCode: "OUT-1",
  outletName: "Gulmohar",
};

const catalog = [
  { id: "prod-86", organizationId: "org-1", productCode: "PP-86", menuType: "NORMAL", petpoojaShortCode: "86", petpoojaName: "French Fries", name: "French Fries" },
  { id: "prod-86-d", organizationId: "org-1", productCode: "PP-86_[d]", menuType: "DELIVERY", petpoojaShortCode: "86 [d]", petpoojaName: "French Fries [D]", name: "French Fries [D]" },
  { id: "prod-86-t", organizationId: "org-1", productCode: "PP-86_[T]", menuType: "TAKEAWAY", petpoojaShortCode: "86 [T]", petpoojaName: "French Fries [T]", name: "French Fries [T]" },
  { id: "prod-dup-1", organizationId: "org-1", productCode: "PP-99A", menuType: "NORMAL", petpoojaShortCode: "99", petpoojaName: "Dup A", name: "Dup A" },
  { id: "prod-dup-2", organizationId: "org-1", productCode: "PP-99B", menuType: "NORMAL", petpoojaShortCode: " 99 ", petpoojaName: "Dup B", name: "Dup B" },
  { id: "prod-other-org", organizationId: "org-2", productCode: "PP-77", menuType: "NORMAL", petpoojaShortCode: "77", petpoojaName: "Other Org Dish", name: "Other Org Dish" },
];

const mockPrisma = {
  outlet: {},
  outletProductSetting: {
    findMany: async () => [],
    findFirst: async () => null,
  },
  product: {
    findMany: async ({ where }: { where: { organizationId: string } }) =>
      catalog.filter((p) => p.organizationId === where.organizationId && p.petpoojaShortCode !== null),
  },
} as unknown as ConstructorParameters<typeof PetpoojaResolver>[0];

async function run() {
  const resolver = new PetpoojaResolver(mockPrisma);
  const ctx = await resolver.buildOutletResolutionContext(outlet);

  // 1. Exact short-code match
  const r1 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "123", petpoojaItemCode: "86", itemName: "French Fries" });
  assert.equal(r1.productId, "prod-86");

  // 2. Whitespace and case normalization
  const r2 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "", petpoojaItemCode: "  86  [D] ", itemName: "French Fries [D]" });
  assert.equal(r2.productId, "prod-86-d");

  // 3. Takeaway variant
  const r3 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "", petpoojaItemCode: "86 [t]", itemName: "French Fries [T]" });
  assert.equal(r3.productId, "prod-86-t");

  // 4. Duplicate short-code ambiguity -> unmatched (null)
  const r4 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "", petpoojaItemCode: "99", itemName: "Dup A" });
  assert.equal(r4.productId, null);
  assert.equal(r4.matchMethod, "unmatched");

  // 5. Missing item code -> unmatched (even if name matches)
  const r5 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "", petpoojaItemCode: "", itemName: "French Fries" });
  assert.equal(r5.productId, null);

  // 6. Unmatched item code -> unmatched
  const r6 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "", petpoojaItemCode: "9999", itemName: "Unknown" });
  assert.equal(r6.productId, null);

  // 7. Organization isolation -> org-2 product "77" must not match in org-1
  const r7 = resolver.resolveProductWithContext(ctx, { petpoojaItemId: "", petpoojaItemCode: "77", itemName: "Other Org Dish" });
  assert.equal(r7.productId, null);

  // 8. Non-context resolveProduct matches identically
  const r8 = await resolver.resolveProduct(outlet, { petpoojaItemId: "", petpoojaItemCode: "86 [D]", itemName: "French Fries [D]" });
  assert.equal(r8.productId, "prod-86-d");

  console.log("✅ All 8 Petpooja short-code resolver tests passed.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

