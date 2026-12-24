const DAY_SPECIAL_PREFIX_REGEX = /^ds\s*-\s*/i;

/**
 * Detects whether an incoming Petpooja item name has a Day Special prefix
 * (e.g. "Ds-Chicken Roast", "Ds - Chicken Roast", "ds-Fish Curry").
 */
export function isDaySpecialItemName(itemName: string | null | undefined): boolean {
  if (!itemName) return false;
  return DAY_SPECIAL_PREFIX_REGEX.test(itemName.trim());
}
