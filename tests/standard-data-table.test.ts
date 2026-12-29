import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("StandardDataTable exports and design-system standards are in place", () => {
  const indexContent = readFileSync("src/components/data-table/index.ts", "utf8");
  const tableContent = readFileSync("src/components/data-table/standard-data-table.tsx", "utf8");
  const footerContent = readFileSync("src/components/data-table/standard-data-table-footer.tsx", "utf8");
  const paginationContent = readFileSync("src/components/data-table/standard-data-table-pagination.tsx", "utf8");

  assert.equal(indexContent.includes("StandardDataTable"), true);
  assert.equal(indexContent.includes("StandardDataTableToolbar"), true);
  assert.equal(indexContent.includes("StandardDataTablePagination"), true);
  assert.equal(indexContent.includes("StandardDataTableFooter"), true);

  // Sticky header, sticky footer, and documented row hover
  assert.equal(tableContent.includes("sticky top-0 z-10 bg-card"), true);
  assert.equal(tableContent.includes("hover:bg-[#f6fbff]"), true);
  assert.equal(footerContent.includes("sticky bottom-0 z-10"), true);
  assert.equal(footerContent.includes("bg-card"), true);

  // Pagination range display and page reset on filter/search change
  assert.equal(paginationContent.includes("Showing {startIdx}–{endIdx} of {totalCount}"), true);
  assert.equal(tableContent.includes("handlePageChange(1)"), true);
});

test("StandardDataTable supports pinned columns across header, body, and footer", () => {
  const tableContent = readFileSync("src/components/data-table/standard-data-table.tsx", "utf8");
  const footerContent = readFileSync("src/components/data-table/standard-data-table-footer.tsx", "utf8");

  assert.equal(tableContent.includes('col.pinned === "left" && "sticky left-0'), true);
  assert.equal(tableContent.includes('col.pinned === "right" && "sticky right-0'), true);
  assert.equal(footerContent.includes('col.pinned === "left" && "sticky left-0'), true);
  assert.equal(footerContent.includes('col.pinned === "right" && "sticky right-0'), true);
});

test("StandardDataTable supports server-side mode, loading, empty, and error states", () => {
  const tableContent = readFileSync("src/components/data-table/standard-data-table.tsx", "utf8");
  const toolbarContent = readFileSync("src/components/data-table/standard-data-table-toolbar.tsx", "utf8");

  assert.equal(tableContent.includes('paginationMode === "server"'), true);
  assert.equal(tableContent.includes("<Skeleton"), true);
  assert.equal(tableContent.includes("<EmptyState"), true);
  assert.equal(tableContent.includes("<ErrorState"), true);
  assert.equal(toolbarContent.includes("DateRangePickerDialog"), true);
  assert.equal(toolbarContent.includes("Clear search"), true);
});


test("GasPurchaseCard uses StandardDataTable with consumption data, server-side pagination, and drawers", () => {
  const gasCard = readFileSync("src/components/dashboard/gas-purchase-card.tsx", "utf8");
  const gasRoute = readFileSync("src/app/api/dashboard/gas-purchases/route.ts", "utf8");

  assert.equal(gasCard.includes("StandardDataTable"), true);
  assert.equal(gasCard.includes('mode: "server"'), true);
  assert.equal(gasCard.includes("pageSize: 20"), true);
  assert.equal(gasCard.includes("data.totals.totalQty"), true);
  assert.equal(gasCard.includes("data.totals.totalAmount"), true);
  assert.equal(gasCard.includes("DetailDrawer"), true);
  assert.equal(gasCard.includes("Cancelled Gas Consumption"), true);
  assert.equal(gasCard.includes("All Suppliers"), false);
  assert.equal(gasCard.includes("onRowClick"), false);
  assert.equal(gasCard.includes("Copy Consumption Invoice ID"), true);
  assert.equal(gasCard.includes("Copy MRN / Invoice No"), true);
  assert.equal(gasCard.includes("Copy Item ID"), true);
  assert.equal(gasRoute.includes("petpooja_consumption_items"), true);
  assert.equal(gasRoute.includes("17598917"), true);
  assert.equal(gasRoute.includes("5964965"), true);
  assert.equal(gasRoute.includes("11261609"), true);
});
