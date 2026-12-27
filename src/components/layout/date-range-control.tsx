"use client";

import { useTransition } from "react";
import { format } from "date-fns";
import { presetLabel, type ResolvedGlobalRange } from "@/lib/date-range-params";
import { useGlobalRange } from "./use-global-range";
import { DateRangePickerDialog, parseISODateLocal } from "@/components/ui/date-range-picker";

function formatRangeLabel(resolved: ResolvedGlobalRange): string {
  if (resolved.selection.preset !== "custom") return presetLabel(resolved.selection.preset);
  const from = parseISODateLocal(resolved.range.from);
  const to = parseISODateLocal(resolved.range.to);
  if (resolved.range.from === resolved.range.to) return format(from, "dd MMM yyyy");
  return `${format(from, "dd MMM")} – ${format(to, "dd MMM yyyy")}`;
}

export function DateRangeControl() {
  const { resolved, setSelection } = useGlobalRange();
  const [isPending, startTransition] = useTransition();

  return (
    <DateRangePickerDialog
      preset={resolved.selection.preset}
      range={resolved.range}
      label={formatRangeLabel(resolved)}
      description="Select a date range for your dashboard."
      isPending={isPending}
      triggerVariant="default"
      onApply={(selection) => {
        startTransition(() => {
          setSelection(selection);
        });
      }}
    />
  );
}
