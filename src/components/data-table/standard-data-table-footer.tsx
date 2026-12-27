"use client";

import type { ReactNode } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { StandardColumnDef } from "./standard-data-table-types";

interface StandardDataTableFooterProps<T> {
  columns: StandardColumnDef<T>[];
  rows: T[];
  sticky?: boolean;
  customFooter?: ReactNode;
}

export function StandardDataTableFooter<T>({
  columns,
  rows,
  sticky = true,
  customFooter,
}: StandardDataTableFooterProps<T>) {
  const hasColumnFooters = columns.some((col) => col.footerCell !== undefined);
  if (!customFooter && !hasColumnFooters) {
    return null;
  }

  return (
    <tfoot
      className={cn(
        "bg-card font-semibold shadow-[0_-1px_0_0_hsl(var(--border))]",
        sticky && "sticky bottom-0 z-10"
      )}
    >
      {customFooter ? (
        customFooter
      ) : (
        <TableRow>
          {columns.map((col) => {
            const content =
              typeof col.footerCell === "function" ? col.footerCell(rows) : col.footerCell;
            return (
              <TableCell
                key={col.id}
                className={cn(
                  "whitespace-nowrap",
                  col.align === "right" && "text-right tabular-nums",
                  col.align === "center" && "text-center",
                  col.pinned === "left" && "sticky left-0 z-20 bg-card",
                  col.pinned === "right" && "sticky right-0 z-20 bg-card",
                  col.className
                )}
              >
                {content ?? null}
              </TableCell>
            );
          })}
        </TableRow>
      )}
    </tfoot>
  );
}
