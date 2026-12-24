export const MODAL_SIZES = {
  xs: "sm:max-w-[360px]",
  sm: "sm:max-w-[480px]",
  md: "sm:max-w-[640px]",
  lg: "sm:max-w-[800px]",
  xl: "sm:max-w-[1024px]",
  "2xl": "sm:max-w-[1200px]",
  full: "sm:max-w-[calc(100vw-2rem)]",
} as const;

export type ModalSize = keyof typeof MODAL_SIZES;

export function getModalSizeClass(size?: ModalSize): string {
  return size ? MODAL_SIZES[size] : "sm:max-w-sm";
}
