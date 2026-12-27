"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, ErrorState } from "@/components/dashboard/ui-kit";
import { cn } from "@/lib/utils";
import { StandardDataTableFooter } from "./standard-data-table-footer";
import { StandardDataTablePagination } from "./standard-data-table-pagination";
import { StandardDataTableToolbar } from "./standard-data-table-toolbar";
import type {
  StandardColumnDef,
  StandardDataTableProps,
  StandardDateRange,
  StandardSortState,
} from "./standard-data-table-types";

export function StandardDataTable<T>({
  data,
  columns,
  getRowId,
  title,
  description,
  features,
  search,
  dateRange,
  filters = [],
  actions = [],
  pagination,
  sort,
  footer,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or date range.",
  onRowClick,
  maxHeight = "420px",
  className,
}: StandardDataTableProps<T>) {
  const showSearch = features?.search ?? Boolean(search);
  const showDateRange = features?.dateRange ?? Boolean(dateRange);
  const showFilters = features?.filters ?? filters.length > 0;
  const enableSorting = features?.sorting ?? true;
  const enablePagination = features?.pagination ?? true;
  const stickyHeader = features?.stickyHeader ?? true;
  const stickyFooter = features?.stickyFooter ?? true;

  const paginationMode = pagination?.mode ?? "client";
  const pageSize = pagination?.pageSize ?? 20;

  // Search state (controlled or uncontrolled)
  const [internalSearch, setInternalSearch] = useState(search?.value ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(search?.value ?? "");
  const activeSearch = search?.value !== undefined ? search.value : internalSearch;

  useEffect(() => {
    const ms = search?.debounceMs ?? 0;
    if (ms <= 0) {
      setDebouncedSearch(activeSearch);
      return;
    }
    const timer = setTimeout(() => setDebouncedSearch(activeSearch), ms);
    return () => clearTimeout(timer);
  }, [activeSearch, search?.debounceMs]);

  // Filter state
  const [internalFilters, setInternalFilters] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of filters) {
      init[f.id] = f.value ?? f.defaultValue ?? "all";
    }
    return init;
  });

  const resolvedFilters = useMemo(() => {
    const map: Record<string, string> = {};
    for (const f of filters) {
      map[f.id] = f.value !== undefined ? f.value : (internalFilters[f.id] ?? f.defaultValue ?? "all");
    }
    return map;
  }, [filters, internalFilters]);

  // Date range state
  const [internalDateRange, setInternalDateRange] = useState<StandardDateRange | null>(
    dateRange?.defaultValue ?? null
  );
  const activeDateRange =
    dateRange?.value !== undefined ? dateRange.value : internalDateRange;

  // Sort state
  const [internalSort, setInternalSort] = useState<StandardSortState | null>(null);
  const activeSort = sort?.value !== undefined ? sort.value : internalSort;

  // Page state
  const [internalPage, setInternalPage] = useState(1);
  const activePage = pagination?.page !== undefined ? pagination.page : internalPage;

  const visibleColumns = useMemo(
    () => columns.filter((c) => c.visible !== false),
    [columns]
  );

  const handlePageChange = (nextPage: number) => {
    if (pagination?.onPageChange) {
      pagination.onPageChange(nextPage);
    } else {
      setInternalPage(nextPage);
    }
  };

  const handleSearchChange = (value: string) => {
    if (search?.onChange) {
      search.onChange(value);
    } else {
      setInternalSearch(value);
    }
    handlePageChange(1);
  };

  const handleFilterChange = (filterId: string, value: string) => {
    const target = filters.find((f) => f.id === filterId);
    if (target?.onChange) {
      target.onChange(value);
    } else {
      setInternalFilters((prev) => ({ ...prev, [filterId]: value }));
    }
    handlePageChange(1);
  };

  const handleDateRangeChange = (range: StandardDateRange | null) => {
    if (dateRange?.onChange) {
      dateRange.onChange(range);
    } else {
      setInternalDateRange(range);
    }
    handlePageChange(1);
  };

  const handleSortToggle = (col: StandardColumnDef<T>) => {
    if (!enableSorting || col.sortable === false) return;
    const next: StandardSortState =
      activeSort?.columnId === col.id && activeSort.direction === "asc"
        ? { columnId: col.id, direction: "desc" }
        : { columnId: col.id, direction: "asc" };
    if (sort?.onChange) {
      sort.onChange(next);
    } else {
      setInternalSort(next);
    }
  };

  // Client-side filtering & sorting
  const processedRows = useMemo(() => {
    if (paginationMode === "server") {
      return data;
    }

    let rows = data;

    if (showSearch && debouncedSearch.trim()) {
      const q = debouncedSearch.trim().toLowerCase();
      rows = rows.filter((row) => {
        if (search?.match) return search.match(row, q);
        return visibleColumns.some((col) => {
          const val = col.sortValue ? col.sortValue(row) : null;
          return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
        });
      });
    }

    if (showFilters && filters.length > 0) {
      for (const f of filters) {
        const selected = resolvedFilters[f.id];
        if (selected && selected !== "all" && f.match) {
          rows = rows.filter((row) => f.match!(row, selected));
        }
      }
    }

    if (enableSorting && activeSort) {
      const col = visibleColumns.find((c) => c.id === activeSort.columnId);
      if (col?.sortValue) {
        const dir = activeSort.direction === "asc" ? 1 : -1;
        rows = [...rows].sort((a, b) => {
          const va = col.sortValue!(a);
          const vb = col.sortValue!(b);
          if (va === vb) return 0;
          if (va === null || va === undefined) return 1;
          if (vb === null || vb === undefined) return -1;
          if (typeof va === "number" && typeof vb === "number") {
            return (va - vb) * dir;
          }
          return String(va).localeCompare(String(vb)) * dir;
        });
      }
    }

    return rows;
  }, [
    paginationMode,
    data,
    showSearch,
    debouncedSearch,
    search,
    visibleColumns,
    showFilters,
    filters,
    resolvedFilters,
    enableSorting,
    activeSort,
  ]);

  const totalCount =
    paginationMode === "server"
      ? (pagination?.totalCount ?? data.length)
      : processedRows.length;

  const pagedRows = useMemo(() => {
    if (!enablePagination || paginationMode === "server") {
      return processedRows;
    }
    const start = (activePage - 1) * pageSize;
    return processedRows.slice(start, start + pageSize);
  }, [enablePagination, paginationMode, processedRows, activePage, pageSize]);

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="pb-3">
        <StandardDataTableToolbar
          title={title}
          description={description}
          showSearch={showSearch}
          searchPlaceholder={search?.placeholder}
          searchValue={activeSearch}
          onSearchChange={handleSearchChange}
          showDateRange={showDateRange}
          dateRangeConfig={dateRange}
          dateRangeValue={activeDateRange}
          onDateRangeChange={handleDateRangeChange}
          showFilters={showFilters}
          filters={filters}
          filterValues={resolvedFilters}
          onFilterChange={handleFilterChange}
          actions={actions}
        />
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col justify-between gap-3">
        {error ? (
          <ErrorState message={error} onRetry={onRetry} />
        ) : (
          <div
            className="min-h-0 flex-1 overflow-auto [&_[data-slot=table-container]]:overflow-visible"
            style={{ maxHeight }}
          >
            <Table>
              <TableHeader
                className={cn(
                  stickyHeader &&
                    "sticky top-0 z-10 bg-card shadow-[0_1px_0_0_hsl(var(--border))]"
                )}
              >
                <TableRow>
                  {visibleColumns.map((col) => {
                    const isSortable = enableSorting && col.sortable !== false && (Boolean(col.sortValue) || paginationMode === "server");
                    const isSorted = activeSort?.columnId === col.id;
                    return (
                      <TableHead
                        key={col.id}
                        style={{
                          width: col.width,
                          minWidth: col.minWidth,
                          maxWidth: col.maxWidth,
                        }}
                        className={cn(
                          "whitespace-nowrap",
                          col.align === "right" && "text-right",
                          col.align === "center" && "text-center",
                          col.pinned === "left" && "sticky left-0 z-20 bg-card",
                          col.pinned === "right" && "sticky right-0 z-20 bg-card",
                          col.headerClassName
                        )}
                      >
                        {isSortable ? (
                          <button
                            type="button"
                            onClick={() => handleSortToggle(col)}
                            className={cn(
                              "inline-flex items-center gap-1 font-medium hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded",
                              col.align === "right" && "flex-row-reverse"
                            )}
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              activeSort.direction === "asc" ? (
                                <ArrowUp className="h-3 w-3" />
                              ) : (
                                <ArrowDown className="h-3 w-3" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-50" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>

              <TableBody>
                {loading && pagedRows.length === 0 ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <TableRow key={`skeleton-${idx}`}>
                      {visibleColumns.map((col) => (
                        <TableCell key={col.id}>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : pagedRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={visibleColumns.length} className="p-6">
                      <EmptyState title={emptyTitle} message={emptyDescription} />
                    </TableCell>
                  </TableRow>
                ) : (
                  pagedRows.map((row, idx) => {
                    const rowKey = getRowId ? getRowId(row, idx) : String(idx);
                    return (
                      <TableRow
                        key={rowKey}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                        className={cn(
                          "transition-colors hover:bg-[#f6fbff]",
                          onRowClick && "cursor-pointer"
                        )}
                      >
                        {visibleColumns.map((col) => (
                          <TableCell
                            key={col.id}
                            style={{
                              width: col.width,
                              minWidth: col.minWidth,
                              maxWidth: col.maxWidth,
                            }}
                            className={cn(
                              col.align === "right" && "text-right tabular-nums",
                              col.align === "center" && "text-center",
                              col.pinned === "left" && "sticky left-0 z-10 bg-card",
                              col.pinned === "right" && "sticky right-0 z-10 bg-card",
                              col.className
                            )}
                          >
                            {col.cell(row)}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>

              <StandardDataTableFooter
                columns={visibleColumns}
                rows={processedRows}
                sticky={stickyFooter}
                customFooter={footer}
              />
            </Table>
          </div>
        )}

        {enablePagination && (
          <StandardDataTablePagination
            page={activePage}
            pageSize={pageSize}
            totalCount={totalCount}
            loading={loading}
            onPageChange={handlePageChange}
          />
        )}
      </CardContent>
    </Card>
  );
}
