"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ResolvedGlobalRange } from "@/lib/date-range-params";
import { cn } from "@/lib/utils";
import { useGlobalRange } from "./use-global-range";

const FULL_MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const YEAR_GRID_SIZE = 12;

interface MonthValue {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
}

function parseMonthFromISO(isoDate: string): MonthValue {
  const [y, m] = isoDate.split("-").map(Number);
  return {
    year: Number.isFinite(y) ? y : new Date().getFullYear(),
    month: Number.isFinite(m) && m >= 1 && m <= 12 ? m - 1 : 0,
  };
}

function formatMonthDisplay(value: MonthValue): string {
  return `${value.year}, ${FULL_MONTH_NAMES[value.month]}`;
}

function getMonthRangeISO(value: MonthValue): { start: string; end: string } {
  const mm = String(value.month + 1).padStart(2, "0");
  const lastDay = new Date(value.year, value.month + 1, 0).getDate();
  const dd = String(lastDay).padStart(2, "0");
  return {
    start: `${value.year}-${mm}-01`,
    end: `${value.year}-${mm}-${dd}`,
  };
}

function getYearBlockStart(year: number): number {
  return Math.floor(year / YEAR_GRID_SIZE) * YEAR_GRID_SIZE;
}

export function MonthFilterDropdown({
  initialResolved,
}: {
  initialResolved?: ResolvedGlobalRange;
}) {
  const { resolved: liveResolved, setSelection } = useGlobalRange();
  const resolved = liveResolved ?? initialResolved;

  const appliedMonth = parseMonthFromISO(resolved.range.from);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"month" | "year">("month");
  const [selectedMonth, setSelectedMonth] = useState<MonthValue>(appliedMonth);
  const [displayYear, setDisplayYear] = useState<number>(appliedMonth.year);
  const [yearBlockStart, setYearBlockStart] = useState<number>(
    getYearBlockStart(appliedMonth.year)
  );
  const [isPending, startTransition] = useTransition();

  const containerRef = useRef<HTMLDivElement>(null);

  const syncTempToApplied = () => {
    const current = parseMonthFromISO(resolved.range.from);
    setSelectedMonth(current);
    setDisplayYear(current.year);
    setYearBlockStart(getYearBlockStart(current.year));
    setView("month");
  };

  const handleToggle = () => {
    if (open) {
      setOpen(false);
      syncTempToApplied();
    } else {
      syncTempToApplied();
      setOpen(true);
    }
  };

  // Close on outside click or Escape key, discarding temporary changes
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        syncTempToApplied();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        syncTempToApplied();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  });

  const handleApply = () => {
    const { start, end } = getMonthRangeISO(selectedMonth);
    setOpen(false);
    startTransition(() => {
      setSelection({
        preset: "custom",
        custom: {
          from: start,
          to: end,
        },
      });
    });
  };

  const years = Array.from({ length: YEAR_GRID_SIZE }, (_, i) => yearBlockStart + i);

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger input */}
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "flex h-9 min-w-[180px] items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 text-sm font-medium text-foreground shadow-xs transition-colors",
          "cursor-pointer hover:border-border/80 hover:bg-muted/40",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          open && "border-primary/50 ring-2 ring-primary/15"
        )}
      >
        <span className="truncate tabular-nums">
          {formatMonthDisplay(appliedMonth)}
        </span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      {/* Dropdown panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Month and year selector"
          className="absolute right-0 top-full z-50 mt-2 w-[272px] rounded-2xl border border-border bg-card p-3.5 text-card-foreground shadow-lg"
        >
          {/* Header */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (view === "year") {
                  setYearBlockStart((prev) => prev - YEAR_GRID_SIZE);
                } else {
                  setDisplayYear((prev) => prev - 1);
                }
              }}
              aria-label={view === "year" ? "Previous years" : "Previous year"}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (view === "month") {
                  setYearBlockStart(getYearBlockStart(displayYear));
                  setView("year");
                }
              }}
              className={cn(
                "rounded-lg px-2.5 py-1 text-sm font-semibold text-foreground transition-colors",
                view === "month"
                  ? "cursor-pointer hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  : "cursor-default"
              )}
            >
              {view === "year"
                ? `${yearBlockStart}-${yearBlockStart + YEAR_GRID_SIZE - 1}`
                : displayYear}
            </button>

            <button
              type="button"
              onClick={() => {
                if (view === "year") {
                  setYearBlockStart((prev) => prev + YEAR_GRID_SIZE);
                } else {
                  setDisplayYear((prev) => prev + 1);
                }
              }}
              aria-label={view === "year" ? "Next years" : "Next year"}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Grid */}
          {view === "year" ? (
            <div className="grid grid-cols-3 gap-1.5">
              {years.map((year) => {
                const isSelected = year === displayYear;
                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => {
                      setDisplayYear(year);
                      setView("month");
                    }}
                    className={cn(
                      "h-9 cursor-pointer rounded-lg text-sm font-medium tabular-nums transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                      isSelected
                        ? "bg-foreground text-background"
                        : "text-foreground hover:bg-muted"
                    )}
                  >
                    {year}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {SHORT_MONTH_NAMES.map((label, monthIndex) => {
                const isSelected =
                  selectedMonth.year === displayYear &&
                  selectedMonth.month === monthIndex;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() =>
                      setSelectedMonth({ year: displayYear, month: monthIndex })
                    }
                    className={cn(
                      "h-9 cursor-pointer rounded-lg text-sm font-medium transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                      isSelected
                        ? "bg-foreground text-background"
                        : "text-foreground hover:bg-muted"
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Footer Apply */}
          <div className="mt-3.5 flex items-center justify-end border-t border-border pt-3">
            <Button
              size="sm"
              onClick={handleApply}
              disabled={isPending}
              className="w-full cursor-pointer rounded-xl text-xs font-semibold"
            >
              {isPending ? "Applying..." : "Apply"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

