import {
  CalculatorIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  EyeSlashIcon,
  Squares2X2Icon,
  TableCellsIcon,
} from "@heroicons/react/24/outline";

import type { DataTableColumnAggregate, DataTableContextMenuItem } from "../types";
import { PIVOT_AGGREGATE_LABELS } from "../pivot/PivotFieldChooser";
import { ContextMenu } from "./ContextMenu";

const AGGREGATE_OPTIONS = Object.keys(PIVOT_AGGREGATE_LABELS) as DataTableColumnAggregate[];

function aggregateItems(
  selected: DataTableColumnAggregate | null,
  isNumeric: boolean,
  onChange: (aggregate: DataTableColumnAggregate | null) => void,
): DataTableContextMenuItem[] {
  return [
    ...AGGREGATE_OPTIONS.map((kind) => ({
      key: kind,
      label: PIVOT_AGGREGATE_LABELS[kind],
      checked: selected === kind,
      onSelect: () => {
        // Sayisal olmayan kolonlarda toplam/ort. anlamsiz; Adet'e cevir
        if (!isNumeric && kind !== "count") onChange("count");
        else onChange(kind);
      },
    })),
    { type: "separator" as const },
    {
      label: "Gizle",
      checked: selected === null,
      onSelect: () => onChange(null),
    },
  ];
}

export type ColumnHeaderContextMenuProps = {
  position: { x: number; y: number };
  isPinnedLeft: boolean;
  isPinnedRight: boolean;
  isHideDisabled: boolean;
  isGroupDisabled: boolean;
  /** Grup satiri ozet turu. */
  groupAggregate: DataTableColumnAggregate | null;
  /** Genel Toplam satiri ozet turu. */
  footerAggregate: DataTableColumnAggregate | null;
  /** Sayisal olmayan kolonlarda Toplam/Ort./Min/Max secilirse Adet uygulanir. */
  isNumeric: boolean;
  onHide: () => void;
  onGroup: () => void;
  onPinLeft: () => void;
  onPinRight: () => void;
  onGroupAggregateChange: (aggregate: DataTableColumnAggregate | null) => void;
  onFooterAggregateChange: (aggregate: DataTableColumnAggregate | null) => void;
  onClose: () => void;
};

export function ColumnHeaderContextMenu({
  position,
  isPinnedLeft,
  isPinnedRight,
  isHideDisabled,
  isGroupDisabled,
  groupAggregate,
  footerAggregate,
  isNumeric,
  onHide,
  onGroup,
  onPinLeft,
  onPinRight,
  onGroupAggregateChange,
  onFooterAggregateChange,
  onClose,
}: ColumnHeaderContextMenuProps) {
  const items: DataTableContextMenuItem[] = [
    {
      label: "Gizle",
      icon: <EyeSlashIcon />,
      disabled: isHideDisabled,
      onSelect: onHide,
    },
    {
      label: "Grupla",
      icon: <Squares2X2Icon />,
      disabled: isGroupDisabled,
      onSelect: onGroup,
    },
    { type: "separator" },
    {
      label: "Grup özeti",
      icon: <CalculatorIcon />,
      items: aggregateItems(groupAggregate, isNumeric, onGroupAggregateChange),
    },
    {
      label: "Genel toplam",
      icon: <TableCellsIcon />,
      items: aggregateItems(footerAggregate, isNumeric, onFooterAggregateChange),
    },
    { type: "separator" },
    {
      label: isPinnedLeft ? "Sol sabiti kaldır" : "Sola Sabitle",
      icon: <ChevronDoubleLeftIcon />,
      checked: isPinnedLeft,
      onSelect: onPinLeft,
    },
    {
      label: isPinnedRight ? "Sağ sabiti kaldır" : "Sağa Sabitle",
      icon: <ChevronDoubleRightIcon />,
      checked: isPinnedRight,
      onSelect: onPinRight,
    },
  ];

  return (
    <ContextMenu
      x={position.x}
      y={position.y}
      items={items}
      onClose={onClose}
      ariaLabel="Kolon menüsü"
    />
  );
}
