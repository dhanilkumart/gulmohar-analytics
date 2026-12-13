import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  resolveActivityVisibility,
  sanitizeAuditData,
} from "../src/lib/audit/activity-log";

describe("Activity Log & Audit Trail", () => {
  it("strips sensitive fields from audit snapshots", () => {
    const cleaned = sanitizeAuditData({
      amount: 500,
      password: "secret",
      passwordHash: "hash",
      sessionToken: "tok",
      notes: "Valid note",
    });
    assert.deepEqual(cleaned, { amount: 500, notes: "Valid note" });
  });

  it("grants ADMIN organization-wide visibility", () => {
    const vis = resolveActivityVisibility(
      { id: "u1", role: "admin", organizationId: "org-1" },
      "outlet-1"
    );
    assert.equal(vis.allowed, true);
    assert.equal(vis.outletId, null);
    assert.equal(vis.actorUserId, null);
    assert.equal(vis.allowedModules, null);
  });

  it("scopes OPERATION_MANAGER to authorized outlet and permitted modules", () => {
    const vis = resolveActivityVisibility(
      { id: "u2", role: "operation_manager", organizationId: "org-1" },
      "outlet-1"
    );
    assert.equal(vis.allowed, true);
    assert.equal(vis.outletId, "outlet-1");
    assert.equal(vis.actorUserId, null);
    assert.ok(vis.allowedModules?.includes("PURCHASE"));
    assert.ok(vis.allowedModules?.includes("MASTER_DATA"));
  });

  it("scopes STAFF strictly to their own actorUserId", () => {
    const vis = resolveActivityVisibility(
      { id: "u3", role: "staff", organizationId: "org-1" },
      "outlet-1"
    );
    assert.equal(vis.allowed, true);
    assert.equal(vis.actorUserId, "u3");
  });
});
