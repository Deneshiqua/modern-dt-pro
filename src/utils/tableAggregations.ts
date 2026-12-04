import type { AggregationFn, FilterFn } from "@tanstack/react-table";
import { rankItem } from "@tanstack/match-sorter-utils";

import type { DataTableAggregate } from "../types";
import { isRemoteGroupPlaceholder } from "../data-source/remoteGroups";

export const fuzzyFilter: FilterFn<any> = (row, columnId, value, addMeta) => {
  const itemRank = rankItem(row.getValue(columnId), value);
  addMeta({ itemRank });
  return itemRank.passed;
};

/** Satirdan kolon degerini guvenli okur (grup yapraklarinda getValue bazen bos kalabilir). */
export const readRowNumber = (
  row: { getValue: (id: string) => unknown; original?: unknown },
  columnId: string,
) => {
  const value = row.getValue(columnId);
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  if (value !== null && value !== undefined && value !== "") {
    const parsed = parseFloat(String(value));
    if (!Number.isNaN(parsed)) return parsed;
  }
  const original = row.original as Record<string, unknown> | undefined;
  const raw = original?.[columnId];
  if (typeof raw === "number" && !Number.isNaN(raw)) return raw;
  if (raw !== null && raw !== undefined && raw !== "") {
    const parsed = parseFloat(String(raw));
    if (!Number.isNaN(parsed)) return parsed;
  }
  return undefined;
};

export const sumAggregationFn: AggregationFn<any> = (columnId, leafRows) => {
  return leafRows
    .filter((row) => !isRemoteGroupPlaceholder(row.original))
    .reduce((sum, row) => sum + (readRowNumber(row, columnId) ?? 0), 0);
};

export const avgAggregationFn: AggregationFn<any> = (columnId, leafRows) => {
  const dataRows = leafRows.filter(
    (row) => !isRemoteGroupPlaceholder(row.original),
  );
  const sum = dataRows.reduce((total, row) => total + (readRowNumber(row, columnId) ?? 0), 0);
  return dataRows.length > 0 ? sum / dataRows.length : 0;
};

export const countAggregationFn: AggregationFn<any> = (_columnId, leafRows) => {
  return leafRows.filter(
    (row) => !isRemoteGroupPlaceholder(row.original),
  ).length;
};

export const minAggregationFn: AggregationFn<any> = (columnId, leafRows) => {
  let min: number | undefined;
  leafRows
    .filter((row) => !isRemoteGroupPlaceholder(row.original))
    .forEach((row) => {
      const numValue = readRowNumber(row, columnId);
      if (numValue === undefined) return;
      min = min === undefined ? numValue : Math.min(min, numValue);
    });
  // null: TanStack cache'e yazilsin; undefined gosterimi olmasin
  return min ?? null;
};

export const maxAggregationFn: AggregationFn<any> = (columnId, leafRows) => {
  let max: number | undefined;
  leafRows
    .filter((row) => !isRemoteGroupPlaceholder(row.original))
    .forEach((row) => {
      const numValue = readRowNumber(row, columnId);
      if (numValue === undefined) return;
      max = max === undefined ? numValue : Math.max(max, numValue);
    });
  return max ?? null;
};

export const emptyAggregationFn: AggregationFn<any> = () => null;

export const resolveAggregationFn = <T,>(
  aggregation?: DataTableAggregate<T>,
): AggregationFn<T> | undefined => {
  if (typeof aggregation === "function") return aggregation;
  if (aggregation === "sum") return sumAggregationFn;
  if (aggregation === "avg") return avgAggregationFn;
  if (aggregation === "count") return countAggregationFn;
  if (aggregation === "min") return minAggregationFn;
  if (aggregation === "max") return maxAggregationFn;
  return undefined;
};
