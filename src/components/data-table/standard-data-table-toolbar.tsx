"use client";

import { Search, X } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DateRangePickerDialog, parseISODateLocal } from "@/components/ui/date-range-picker";
import type {
  StandardActionConfig,
  StandardDateRange,
  StandardDateRangeConfig,
  StandardFilterConfig,
} from "./standard-data-table-types";

interface StandardDataTableToolbarProps<T> {
  title?: string;
  description?: string;
  showSearch: boolean;
  searchPlaceholder?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  showDateRange: boolean;
  dateRangeConfig?: StandardDateRangeConfig;
  dateRangeValue: StandardDateRange | null;
  onDateRangeChange: (range: StandardDateRange | null) => void;
  showFilters: boolean;
  filters: StandardFilterConfig<T>[];
  filterValues: Record<string, string>;
  onFilterChange: (filterId: string, value: string) => void;
  actions: StandardActionConfig[];
}

export function StandardDataTableToolbar<T>({
  title,
  description,
  showSearch,
  searchPlaceholder = "Search...",
  searchValue,
  onSearchChange,
  showDateRange,
  dateRangeConfig,
  dateRangeValue,
  onDateRangeChange,
  showFilters,
  filters,
  filterValues,
  onFilterChange,
  actions,
}: StandardDataTableToolbarProps<T>) {
  const hasControls =
    showSearch ||
    showDateRange ||
    (showFilters && filters.length > 0) ||
    actions.length > 0;

  if (!title && !description && !hasControls) {
    return null;
  }

  const dateButtonLabel =
    dateRangeValue?.from && dateRangeValue?.to
      ? `${format(parseISODateLocal(dateRangeValue.from), "dd MMM")} - ${format(
          parseISODateLocal(dateRangeValue.to),
          "dd MMM"
        )}`
      : dateRangeConfig?.label ?? "All Dates";

  return (
    <div className="flex flex-col gap-3">
      {(title || description) && (
        <div className="min-w-0">
          {title && <CardTitle>{title}</CardTitle>}
          {description && <CardDescription className="mt-1">{description}</CardDescription>}
        </div>
      )}

      {hasControls && (
        <div className="flex flex-wrap items-center gap-2">
          {showSearch && (
            <div className="relative w-full sm:w-[200px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 pl-8 pr-7 text-xs"
                aria-label={searchPlaceholder}
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {showFilters &&
            filters.map((filter) => {
              const current = filterValues[filter.id] ?? filter.defaultValue ?? "all";
              return (
                <Select
                  key={filter.id}
                  value={current}
                  onValueChange={(v) => onFilterChange(filter.id, v)}
                >
                  <SelectTrigger className="h-8 w-[140px] text-xs" aria-label={filter.label}>
                    <SelectValue placeholder={filter.placeholder ?? filter.label} />
                  </SelectTrigger>
                  <SelectContent>
                    {filter.options.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              );
            })}

          {showDateRange && (
            <DateRangePickerDialog
              preset="custom"
              range={dateRangeValue}
              label={dateButtonLabel}
              description="Select a date range for this table."
              allowClear
              triggerVariant="compact"
              onApply={(_, resolvedRange) => onDateRangeChange(resolvedRange)}
              onClear={() => onDateRangeChange(null)}
            />
          )}

          {actions.map((action) => (
            <Button
              key={action.id}
              variant={action.variant ?? "outline"}
              size="sm"
              className="h-8 gap-1.5 text-xs cursor-pointer"
              disabled={action.disabled}
              onClick={action.onClick}
            >
              {action.icon}
              <span>{action.label}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
