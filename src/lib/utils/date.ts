const MONTH_ABBR = [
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

/**
 * Formats a date-only string (`YYYY-MM-DD`) or `Date` into `DD-MMM-YYYY`
 * (e.g. `2026-12-10` -> `10-Dec-2026`) without timezone-related shifts.
 */
export function formatDisplayDate(date: string | Date | null | undefined): string {
  if (date === null || date === undefined || date === "") {
    return "—";
  }

  if (typeof date === "string") {
    const trimmed = date.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${String(day).padStart(2, "0")}-${MONTH_ABBR[month - 1]}-${year}`;
      }
      return "—";
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return "—";
    }
    const d = String(parsed.getUTCDate()).padStart(2, "0");
    const m = MONTH_ABBR[parsed.getUTCMonth()];
    const y = parsed.getUTCFullYear();
    return `${d}-${m}-${y}`;
  }

  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  const d = String(date.getUTCDate()).padStart(2, "0");
  const m = MONTH_ABBR[date.getUTCMonth()];
  const y = date.getUTCFullYear();
  return `${d}-${m}-${y}`;
}

