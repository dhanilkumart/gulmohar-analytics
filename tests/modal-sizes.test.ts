import test from "node:test";
import assert from "node:assert/strict";
import { MODAL_SIZES, getModalSizeClass } from "../src/lib/design-system/modal-sizes";

test("MODAL_SIZES defines all 7 semantic sizes and getModalSizeClass preserves default", () => {
  assert.deepEqual(Object.keys(MODAL_SIZES), ["xs", "sm", "md", "lg", "xl", "2xl", "full"]);
  assert.equal(getModalSizeClass(undefined), "sm:max-w-sm");
  assert.equal(getModalSizeClass("xs"), "sm:max-w-[360px]");
  assert.equal(getModalSizeClass("sm"), "sm:max-w-[480px]");
  assert.equal(getModalSizeClass("md"), "sm:max-w-[640px]");
  assert.equal(getModalSizeClass("lg"), "sm:max-w-[800px]");
  assert.equal(getModalSizeClass("xl"), "sm:max-w-[1024px]");
  assert.equal(getModalSizeClass("2xl"), "sm:max-w-[1200px]");
  assert.equal(getModalSizeClass("full"), "sm:max-w-[calc(100vw-2rem)]");
});
