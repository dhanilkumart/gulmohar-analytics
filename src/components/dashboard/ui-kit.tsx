import { ArrowDownRight, ArrowUpRight, Inbox, TriangleAlert } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

/**
 * Dashboard presentation primitives, ported from the Lovable UI's
 * src/components/app/ui-kit.tsx. These replace the earlier bare-bones
 * `MetricCard`/`ChartContainer` scaffolds (superseded — no delta/tone/
 * loading support) and are reusable across all dashboard pages, not
 * just the Executive Dashboard.
 */

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:flex sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        <h3 className="truncate text-base font-semibold">{title}</h3>
        {description ? (
          <p className="text-muted-foreground mt-0.5 truncate text-xs">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function DeltaBadge({
  value,
  invert = false,
  label,
  className,
}: {
  value: number;
  /** When true, a negative value is good (cost, wastage). */
  invert?: boolean;
  label?: string;
  className?: string;
}) {
  const good = invert ? value <= 0 : value >= 0;
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span
        className={cn(
          "num inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold",
          good ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
        )}
      >
        <Icon className="h-3 w-3" />
        {`${value > 0 ? "+" : ""}${value.toFixed(1)}%`}
      </span>
      {label ? <span className="text-muted-foreground text-xs">{label}</span> : null}
    </span>
  );
}

export type Tone = "neutral" | "positive" | "warning" | "negative" | "accent";

const toneClass: Record<Tone, string> = {
  neutral: "bg-secondary text-secondary-foreground",
  positive: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  negative: "bg-danger-soft text-danger",
  accent: "bg-primary-soft text-primary",
};

export function StatusBadge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        toneClass[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export type KpiGradientVariant =
  | "deep-green"
  | "royal-violet"
  | "ocean-blue"
  | "teal"
  | "flame-red"
  | "burnt-orange"
  | "saffron-amber"
  | "rose-pink";

export const kpiGradientBgClasses: Record<KpiGradientVariant, string> = {
  "deep-green": "bg-kpi-deep-green",
  "royal-violet": "bg-kpi-royal-violet",
  "ocean-blue": "bg-kpi-ocean-blue",
  teal: "bg-kpi-teal",
  "flame-red": "bg-kpi-flame-red",
  "burnt-orange": "bg-kpi-burnt-orange",
  "saffron-amber": "bg-kpi-saffron-amber",
  "rose-pink": "bg-kpi-rose-pink",
};

export const kpiGradientTheme: Record<
  KpiGradientVariant,
  {
    bg: string;
    footerBg: string;
    footerBorder: string;
    footerText: string;
    badge: string;
  }
> = {
  "flame-red": {
    bg: "bg-kpi-flame-red",
    footerBg: "bg-black/15",
    footerBorder: "border-t border-[#f55c46]",
    footerText: "text-white/95",
    badge: "bg-white/20 text-white border-white/25",
  },
  "saffron-amber": {
    bg: "bg-kpi-saffron-amber",
    footerBg: "bg-black/15",
    footerBorder: "border-t border-[#ffb95e]",
    footerText: "text-white/95",
    badge: "bg-white/20 text-white border-white/25",
  },
  "rose-pink": {
    bg: "bg-kpi-rose-pink",
    footerBg: "bg-black/15",
    footerBorder: "border-t border-[#ef64a0]",
    footerText: "text-white/95",
    badge: "bg-white/20 text-white border-white/25",
  },
  "deep-green": {
    bg: "bg-kpi-deep-green",
    footerBg: "bg-black/15",
    footerBorder: "border-t border-[#24ad7c]",
    footerText: "text-white/95",
    badge: "bg-white/20 text-white border-white/25",
  },
  "royal-violet": {
    bg: "bg-kpi-royal-violet",
    footerBg: "bg-black/15",
    footerBorder: "border-t border-[#b958e9]",
    footerText: "text-white/95",
    badge: "bg-white/20 text-white border-white/25",
  },
  "burnt-orange": {
    bg: "bg-kpi-burnt-orange",
    footerBg: "bg-black/15",
    footerBorder: "border-t border-[#e39264]",
    footerText: "text-white/95",
    badge: "bg-white/20 text-white border-white/25",
  },
  "ocean-blue": {
    bg: "bg-kpi-ocean-blue",
    footerBg: "bg-black/15",
    footerBorder: "border-t border-[#4697c5]",
    footerText: "text-white/95",
    badge: "bg-white/20 text-white border-white/25",
  },
  teal: {
    bg: "bg-kpi-teal",
    footerBg: "bg-black/15",
    footerBorder: "border-t border-[#45b7b3]",
    footerText: "text-white/95",
    badge: "bg-white/20 text-white border-white/25",
  },
};

export interface MetricCardProps {
  label: ReactNode;
  value: ReactNode;
  /** Percentage change vs. the previous period, from `comparePeriodValues`. Omit when comparison is off. */
  delta?: number;
  /** When true, a negative delta is good (cost, wastage) — matches `DeltaBadge`. */
  deltaInvert?: boolean;
  comparisonLabel?: string;
  sub?: string;
  icon?: ComponentType<{ className?: string }>;
  rightSlot?: ReactNode;
  tone?: Tone;
  highlight?: boolean;
  gradient?: KpiGradientVariant;
  textColor?: "white" | "black";
  footer?: ReactNode;
  loading?: boolean;
  className?: string;
}

export function MetricCard({
  label,
  value,
  delta,
  deltaInvert,
  comparisonLabel,
  sub,
  icon: Icon,
  rightSlot,
  tone = "neutral",
  highlight = false,
  gradient,
  textColor,
  footer,
  loading = false,
  className,
}: MetricCardProps) {
  if (loading) {
    return (
      <div className={cn("surface-card p-5", className)}>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-4 h-8 w-32" />
        <Skeleton className="mt-3 h-4 w-20" />
      </div>
    );
  }

  const hasGradient = Boolean(gradient);
  // Default text tone when gradient is applied: white for 1-6 & 8, black for saffron-amber (or explicitly passed textColor)
  const isWhiteText = textColor ? textColor === "white" : hasGradient && gradient !== "saffron-amber";
  const isBlackText = textColor ? textColor === "black" : hasGradient && gradient === "saffron-amber";

  return (
    <div
      className={cn(
        "surface-card group flex flex-col justify-between overflow-hidden text-left transition-all duration-200 border-border/40",
        !footer && "p-5",
        highlight && !hasGradient && "bg-primary text-primary-foreground border-primary",
        hasGradient && gradient && kpiGradientBgClasses[gradient],
        isWhiteText && "text-white border-white/20",
        isBlackText && "text-black border-black/20",
        className
      )}
    >
      <div className={cn("flex items-start justify-between gap-3", footer && "p-5")}>
        {/* Left Side: Label, Value, Delta */}
        <div className="@container min-w-0 flex-1">
          <p
            className={cn(
              "text-xs font-medium tracking-wide uppercase",
              highlight && !hasGradient && "text-primary-foreground/70",
              isWhiteText && "text-white/80",
              isBlackText && "text-black/75",
              !highlight && !hasGradient && "text-muted-foreground"
            )}
          >
            {label}
          </p>
          <div className="num mt-2 text-[clamp(1.05rem,19cqi,1.7rem)] font-bold tracking-tight">{value}</div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            {typeof delta === "number" ? (
              <DeltaBadge
                value={delta}
                invert={deltaInvert}
                label={highlight || hasGradient ? undefined : comparisonLabel}
                className={highlight || hasGradient ? "opacity-95" : undefined}
              />
            ) : null}
            {sub ? (
              <span
                className={cn(
                  "text-xs",
                  highlight && !hasGradient && "text-primary-foreground/75",
                  isWhiteText && "text-white/80",
                  isBlackText && "text-black/75",
                  !highlight && !hasGradient && "text-muted-foreground"
                )}
              >
                {sub}
              </span>
            ) : null}
          </div>
        </div>

        {/* Right Side: Mini Chart (occupying approx 40-45% width) or Icon */}
        {rightSlot ? (
          <div className="flex h-12 shrink-0 items-center justify-end self-center pl-2">
            {rightSlot}
          </div>
        ) : Icon ? (
          <span
            className={cn(
              "grid h-8 w-8 shrink-0 place-items-center rounded-xl",
              highlight && !hasGradient && "bg-primary-foreground/15",
              isWhiteText && "bg-white/20 text-white",
              isBlackText && "bg-black/10 text-black",
              !highlight && !hasGradient && toneClass[tone]
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      {footer ? (
        <div
          className={cn(
            "px-5 py-2.5 text-xs",
            gradient ? kpiGradientTheme[gradient].footerBg : "bg-muted/30",
            gradient ? kpiGradientTheme[gradient].footerBorder : "border-t border-border/40",
            gradient ? kpiGradientTheme[gradient].footerText : "text-muted-foreground"
          )}
        >
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export function ChartCard({
  title,
  description,
  action,
  footer,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("surface-card flex flex-col p-5", className)}>
      <SectionHeader title={title} description={description} action={action} />
      <div className={cn("mt-5 min-w-0 flex-1", bodyClassName)}>{children}</div>
      {footer ? <div className="border-border mt-4 border-t pt-4">{footer}</div> : null}
    </section>
  );
}

export function EmptyState({
  title = "No data available",
  message = "No data available for the selected period.",
}: {
  title?: string;
  message?: string;
}) {
  return (
    <div className="border-border flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-12 text-center">
      <Inbox className="text-muted-foreground h-6 w-6" />
      <p className="text-sm font-medium">{title}</p>
      <p className="text-muted-foreground max-w-xs text-xs">{message}</p>
    </div>
  );
}

export function ErrorState({
  message = "Something went wrong while loading this section.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="border-danger/40 bg-danger-soft/40 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-12 text-center">
      <TriangleAlert className="text-danger h-6 w-6" />
      <p className="text-sm font-medium">Couldn&apos;t load data</p>
      <p className="text-muted-foreground max-w-xs text-xs">{message}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-2 rounded-lg">
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function ChartSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-64 w-full rounded-xl", className)} />;
}

export function CoverageNote({ children }: { children: ReactNode }) {
  return (
    <p className="text-muted-foreground text-xs">
      <span className="bg-warning mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" />
      {children}
    </p>
  );
}
