import test from "node:test";
import assert from "node:assert/strict";
import { PetpoojaResolver, type OutletResolutionContext } from "../src/lib/petpooja/resolver";
import { canAccessDashboardRoute, canManageMasterData } from "../src/lib/auth/permissions";

function buildContext(): OutletResolutionContext {
  return {
    outlet: {
      outletId: "outlet-1",
      organizationId: "org-1",
      outletCode: "KOZ-001",
      outletName: "Gulmohar Restaurant",
    },
    outletItemSettingsMap: new Map([["344", "prod-gobi-344"]]),
    orgProductCodeMap: new Map([["PP-344", "prod-gobi-344"]]),
    channelProducts: [
      {
        id: "prod-gobi-344",
        menuType: "NORMAL",
        petpoojaShortCode: "511",
        petpoojaName: "Gobi 65 (single)",
        name: "Gobi 65 (single)",
      },
      {
        id: "prod-veg-kolapuri",
        menuType: "NORMAL",
        petpoojaShortCode: "582",
        petpoojaName: "Veg Kolapuri",
        name: "Veg Kolapuri",
      },
      {
        id: "prod-ds-veg-kolapuri",
        menuType: "NORMAL",
        petpoojaShortCode: "582",
        petpoojaName: "Ds-veg Kolapuri",
        name: "Ds-veg Kolapuri",
      },
    ],
  };
}

test("resolveProductWithContext resolves Priority 1 outlet_setting_item_id", () => {
  const resolver = new PetpoojaResolver();
  const res = resolver.resolveProductWithContext(buildContext(), {
    petpoojaItemId: "344",
    petpoojaItemCode: "344",
    itemName: "Gobi 65 (single)",
  });
  assert.equal(res.productId, "prod-gobi-344");
  assert.equal(res.matchMethod, "outlet_setting_item_id");
});

test("resolveProductWithContext resolves unique shortcode fallback", () => {
  const resolver = new PetpoojaResolver();
  const res = resolver.resolveProductWithContext(buildContext(), {
    petpoojaItemId: "",
    petpoojaItemCode: "511",
    itemName: "Gobi 65 (single)",
  });
  assert.equal(res.productId, "prod-gobi-344");
  assert.equal(res.matchMethod, "org_product_code");
});

test("resolveProductWithContext rejects ambiguous shortcode matches", () => {
  const resolver = new PetpoojaResolver();
  const res = resolver.resolveProductWithContext(buildContext(), {
    petpoojaItemId: "",
    petpoojaItemCode: "582",
    itemName: "Veg Kolapuri",
  });
  assert.equal(res.productId, null);
  assert.equal(res.matchMethod, "unmatched");
});

test("Mapping route and master-data permissions allow ADMIN and OPERATION_MANAGER, deny STAFF", () => {
  assert.equal(canAccessDashboardRoute("admin", "/dashboard/mapping"), true);
  assert.equal(canAccessDashboardRoute("operation_manager", "/dashboard/mapping"), true);
  assert.equal(canAccessDashboardRoute("staff", "/dashboard/mapping"), false);
  assert.equal(canManageMasterData("admin"), true);
  assert.equal(canManageMasterData("operation_manager"), true);
  assert.equal(canManageMasterData("staff"), false);
});
