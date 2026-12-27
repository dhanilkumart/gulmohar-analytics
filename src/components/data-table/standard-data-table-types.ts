import type { ReactNode } from "react";

export type StandardSortDirection = "asc" | "desc";

export interface StandardSortState {
  columnId: string;
  direction: StandardSortDirection;
}

export interface StandardColumnDef<T> {
  id: string;
  header: string | ReactNode;
  cell: (row: T) => ReactNode;
  align?: "left" | "center" | "right";
  sortable?: boolean;
  sortValue?: (row: T) => string | number | null | undefined;
  width?: string | number;
  minWidth?: string | number;
  maxWidth?: string | number;
  visible?: boolean;
  pinned?: "left" | "right";
  className?: string;
  headerClassName?: string;
  footerCell?: ReactNode | ((rows: T[]) => ReactNode);
}

export interface StandardFilterOption {
  label: string;
  value: string;
}

export interface StandardFilterConfig<T> {
  id: string;
  label: string;
  placeholder?: string;
  options: StandardFilterOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  match?: (row: T, value: string) => boolean;
}

export interface StandardDateRange {
  from: string;
  to: string;
}

export interface StandardDateRangeConfig {
  value?: StandardDateRange | null;
  defaultValue?: StandardDateRange | null;
  onChange?: (range: StandardDateRange | null) => void;
  label?: string;
}

export interface StandardActionConfig {
  id: string;
  label: string;
  icon?: ReactNode;
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive";
  disabled?: boolean;
  onClick: () => void;
}

export interface StandardPaginationConfig {
  mode?: "client" | "server";
  pageSize?: number;
  page?: number;
  totalCount?: number;
  onPageChange?: (page: number) => void;
}

export interface StandardFeaturesConfig {
  search?: boolean;
  dateRange?: boolean;
  filters?: boolean;
  sorting?: boolean;
  pagination?: boolean;
  stickyHeader?: boolean;
  stickyFooter?: boolean;
}

export interface StandardSearchConfig<T> {
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  debounceMs?: number;
  match?: (row: T, query: string) => boolean;
}

export interface StandardDataTableProps<T> {
  data: T[];
  columns: StandardColumnDef<T>[];
  getRowId?: (row: T, index: number) => string;
  title?: string;
  description?: string;
  features?: StandardFeaturesConfig;
  search?: StandardSearchConfig<T>;
  dateRange?: StandardDateRangeConfig;
  filters?: StandardFilterConfig<T>[];
  actions?: StandardActionConfig[];
  pagination?: StandardPaginationConfig;
  sort?: {
    value?: StandardSortState | null;
    onChange?: (sort: StandardSortState | null) => void;
  };
  footer?: ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  maxHeight?: string;
  className?: string;
}
