"use client";

import { useState } from "react";
import { ArrowRight, Calendar as CalendarIcon, CalendarDays, ChevronDown } from "lucide-react";
import { format } from "date-fns";
import type { DateRange as DayPickerRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  resolveDateRange,
  type DateRangePreset,
  type DateRangeSelection,
} from "@/lib/analytics/date-range";
import { presetLabel } from "@/lib/date-range-params";
import { cn } from "@/lib/utils";

const MODAL_PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7Days", label: "Last 7 Days" },
  { value: "last30Days", label: "Last 30 Days" },
  { value: "thisMonth", label: "This Month" },
  { value: "lastMonth", label: "Last Month" },
  { value: "custom", label: "Custom Range" },
];

export function parseISODateLocal(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function toISODateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface DateRangePickerDialogProps {
  preset?: DateRangePreset;
  range?: { from: string; to: string } | null;
  label: string;
  description?: string;
  isPending?: boolean;
  allowClear?: boolean;
  triggerVariant?: "default" | "compact";
  onApply: (selection: DateRangeSelection, resolvedRange: { from: string; to: string }) => void;
  onClear?: () => void;
}

export function DateRangePickerDialog({
  preset = "custom",
  range = null,
  label,
  description = "Select a date range.",
  isPending = false,
  allowClear = false,
  triggerVariant = "default",
  onApply,
  onClear,
}: DateRangePickerDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tempPreset, setTempPreset] = useState<DateRangePreset>(preset);
  const [tempRange, setTempRange] = useState<DayPickerRange | undefined>(undefined);
  const [calendarMonth, setCalendarMonth] = useState<Date | undefined>(undefined);

  const handleOpenChange = (open: boolean) => {
    if (open) {
      setTempPreset(preset);
      if (range?.from && range?.to) {
        const initialFrom = parseISODateLocal(range.from);
        const initialTo = parseISODateLocal(range.to);
        setTempRange({ from: initialFrom, to: initialTo });
        setCalendarMonth(initialFrom);
      } else {
        setTempRange(undefined);
        setCalendarMonth(new Date());
      }
    }
    setIsOpen(open);
  };

  const handleSelectPreset = (nextPreset: DateRangePreset) => {
    setTempPreset(nextPreset);
    if (nextPreset === "custom") return;

    const resolvedPreset = resolveDateRange({ preset: nextPreset });
    const fromDate = parseISODateLocal(resolvedPreset.from);
    const toDate = parseISODateLocal(resolvedPreset.to);

    setTempRange({ from: fromDate, to: toDate });
    setCalendarMonth(fromDate);
  };

  const handleCalendarSelect = (nextRange: DayPickerRange | undefined) => {
    setTempPreset("custom");
    setTempRange(nextRange);
  };

  const handleApply = () => {
    if (!tempRange?.from) return;

    const fromStr = toISODateLocal(tempRange.from);
    const toStr = tempRange.to ? toISODateLocal(tempRange.to) : fromStr;
    const finalSelection: DateRangeSelection =
      tempPreset === "custom"
        ? { preset: "custom", custom: { from: fromStr, to: toStr } }
        : { preset: tempPreset };

    onApply(finalSelection, { from: fromStr, to: toStr });
    setIsOpen(false);
  };

  const handleClear = () => {
    onClear?.();
    setIsOpen(false);
  };

  const isApplyDisabled = isPending || !tempRange?.from;
  const startFormatted = tempRange?.from ? format(tempRange.from, "dd MMM yyyy") : "";
  const endFormatted = tempRange?.to
    ? format(tempRange.to, "dd MMM yyyy")
    : tempRange?.from
      ? format(tempRange.from, "dd MMM yyyy")
      : "";

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {triggerVariant === "compact" ? (
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs font-normal cursor-pointer"
            aria-label="Select date range"
          >
            <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{label}</span>
          </Button>
        ) : (
          <Button
            variant="outline"
            className="bg-card h-9 rounded-xl px-3 shadow-xs transition-all hover:bg-secondary cursor-pointer"
          >
            <CalendarDays className="text-muted-foreground mr-1 h-4 w-4" />
            <span className="max-w-[12rem] truncate text-xs font-medium sm:text-sm">{label}</span>
            <ChevronDown className="text-muted-foreground ml-1 h-3.5 w-3.5" />
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] sm:w-[860px] sm:max-w-[860px] flex-col overflow-hidden p-0 rounded-2xl border-border bg-card shadow-2xl">
        <DialogHeader className="shrink-0 border-b border-border px-5 py-3.5 sm:px-6">
          <DialogTitle className="text-base font-semibold tracking-tight text-foreground">Date Range</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden md:flex-row">
          <div className="shrink-0 border-b border-border p-3 md:w-44 md:border-b-0 md:border-r md:p-3.5 bg-secondary/30">
            <div className="grid grid-cols-2 gap-1 md:flex md:flex-col">
              {MODAL_PRESETS.map((item) => {
                const isActive = tempPreset === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => handleSelectPreset(item.value)}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      isActive
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground/90 ml-1.5 hidden md:inline-block" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/50 px-2.5 py-1">
                <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Start:</span>
                <span className="font-semibold text-foreground">{startFormatted || "Select date"}</span>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/60 hidden sm:inline-block" />
              <div className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/50 px-2.5 py-1">
                <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">End:</span>
                <span className="font-semibold text-foreground">{endFormatted || "Select date"}</span>
              </div>
              {tempPreset !== "custom" && (
                <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {presetLabel(tempPreset)}
                </span>
              )}
            </div>

            <div className="flex justify-center py-0.5">
              <Calendar
                mode="range"
                numberOfMonths={2}
                showOutsideDays={false}
                selected={tempRange}
                onSelect={handleCalendarSelect}
                month={calendarMonth}
                onMonthChange={setCalendarMonth}
                className="p-0 border-0"
              />
            </div>
          </div>
        </div>

        <div className="shrink-0 m-0 border-t border-border bg-secondary/20 px-5 py-3.5 sm:px-6 flex flex-row items-center justify-between gap-4">
          <div className="text-xs text-muted-foreground truncate">
            {startFormatted ? (
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <span className="h-2 w-2 rounded-full bg-primary inline-block shrink-0" />
                <span className="truncate">
                  {startFormatted} {tempRange?.to && tempRange.to !== tempRange.from ? `– ${endFormatted}` : ""}
                </span>
              </span>
            ) : (
              "No dates selected"
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {allowClear && onClear && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="rounded-xl px-3 text-xs font-semibold cursor-pointer"
              >
                Clear
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
              className="rounded-xl px-4 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={isApplyDisabled}
              onClick={handleApply}
              className="rounded-xl px-5 text-xs font-semibold shadow-xs cursor-pointer"
            >
              {isPending ? "Applying..." : "Apply Range"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
