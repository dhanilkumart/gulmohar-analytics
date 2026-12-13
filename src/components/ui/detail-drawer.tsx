"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function DetailDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          "flex flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:max-w-full data-[side=right]:sm:w-[500px] data-[side=right]:sm:max-w-[500px] [&>button.absolute]:hidden",
          className
        )}
      >
        <SheetHeader className="sticky top-0 z-10 flex flex-row items-start justify-between gap-4 border-b border-border/70 bg-background px-6 py-5 text-left">
          <div className="min-w-0 flex-1 space-y-1">
            <SheetTitle className="text-[20px] font-semibold leading-snug tracking-tight text-foreground">
              {title}
            </SheetTitle>
            {description ? (
              <SheetDescription className="text-xs text-muted-foreground">
                {description}
              </SheetDescription>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/70 bg-muted/40 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </SheetHeader>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-[13px] leading-relaxed">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function DetailDrawerSummary({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border/70 bg-muted/30 p-4",
        className
      )}
    >
      {children}
    </div>
  );
}

export function DetailDrawerSection({
  heading,
  children,
  className,
}: {
  heading?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "space-y-2 border-t border-border/60 pt-4 first:border-t-0 first:pt-0",
        className
      )}
    >
      {heading ? (
        <h4 className="text-[14px] font-semibold text-foreground">{heading}</h4>
      ) : null}
      {children}
    </div>
  );
}
