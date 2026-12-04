# Modern DataTable Pro

A feature-rich, type-safe React data table built on TanStack Table. It includes grouping, filtering, sorting, row selection, virtualization, column resizing, Excel/JSON exports, and a DevExtreme-style pivot grid out of the box.

## Features

- Automatic columns inferred from your data
- Optional TanStack `ColumnDef` definitions for fully custom columns
- Column sorting, text filters, and faceted value filters
- Drag-and-drop grouping with separate group-row and sticky footer (Genel Toplam) aggregations
- Pivot grid with expandable row/column hierarchies, subtotals, date breakdowns, cell colors, number formatting, conditional formatting, JSON data import, and shareable configuration
- Table settings dialog: column chooser (show/hide, order, rename, **Σ** group-row aggregates), conditional formatting (cell or whole row), number formatting, cell colors, shareable JSON (`columnAggregates` / `columnFooterAggregates` / `view`), and JSON data import — appearance toggles stay in **Tablo Görünümü**
- Row selection with bulk action hooks
- Customizable right-click menu on rows (copy cell/row, select, your own items and submenus)
- Excel and JSON exports from a single download menu
- Global search and column visibility controls
- Resizable columns, sticky headers, and compact row mode
- Virtualized rendering for large data sets
- Controlled sorting, filtering, pagination, and row selection
- Server-side sorting, filtering, and pagination
- Abortable remote `DataSource` loading with lazy multi-level groups
- Loading, refresh, stable row IDs, and configurable page sizes
- Custom cell, group cell, and header renderers
- Light and dark theme support
- Full TypeScript declarations

## Requirements

- React 18 or later
- React DOM 18 or later

## Installation

```bash
npm install modern-dt-pro
```

You can also install it with pnpm or Yarn:

```bash
pnpm add modern-dt-pro
```

```bash
yarn add modern-dt-pro
```

## Quick start

```tsx
import { DataTable } from "modern-dt-pro";
import "modern-dt-pro/styles.css";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  active: boolean;
};

const products: Product[] = [
  {
    id: 1,
    name: "Mechanical Keyboard",
    category: "Accessories",
    price: 129,
    active: true,
  },
  {
    id: 2,
    name: "Ultrawide Monitor",
    category: "Displays",
    price: 699,
    active: true,
  },
];

export function ProductTable() {
  return (
    <DataTable
      data={products}
      title="Products"
      columnLabels={{
        name: "Product",
        category: "Category",
        price: "Price",
        active: "Status",
      }}
      enableRowSelection
      onSelectionChange={(rows) => console.log(rows)}
    />
  );
}
```

## Styling

Import the package stylesheet once in your application entry point:

```tsx
import "modern-dt-pro/styles.css";
```

When using Tailwind CSS v4, add the package build to your source scanning configuration:

```css
@source "../node_modules/modern-dt-pro/dist";
@import "modern-dt-pro/styles.css";
```

The component responds to a `dark` class on an ancestor element:

```tsx
<div className="dark">
  <DataTable data={products} />
</div>
```

## Custom renderers

Renderers are configured by data key. Cell renderers receive TanStack Table's `CellContext`, while header renderers receive `HeaderContext`.

```tsx
<DataTable
  data={products}
  headerTemplate={{
    name: () => <strong>Product</strong>,
  }}
  cellTemplate={{
    price: ({ getValue }) => `$${Number(getValue()).toFixed(2)}`,
    active: ({ getValue }) => (getValue() ? "Available" : "Unavailable"),
  }}
/>
```

## Custom TanStack columns

Pass `columns` when automatic column inference is not enough. Custom TanStack headers and cells are rendered as-is.

```tsx
import type { ColumnDef } from "@tanstack/react-table";

const columns: ColumnDef<Product>[] = [
  {
    accessorKey: "name",
    header: "Product",
    cell: ({ row }) => <strong>{row.original.name}</strong>,
  },
  {
    accessorKey: "price",
    header: "Price",
    cell: ({ getValue }) => `$${Number(getValue()).toFixed(2)}`,
  },
];

<DataTable
  data={products}
  columns={columns}
  getRowId={(row) => String(row.id)}
/>
```

## Grouping and aggregation

Aggregations are opt-in and split into two settings:

- **Group-row summaries** — `aggregate` prop or `settings.columnAggregates` (Alan Seçici **Σ**, or column header context menu → **Grup özeti**). UI values override the prop.
- **Grand total (footer)** — `settings.columnFooterAggregates` (header context menu → **Genel toplam**). Independent of group summaries; rendered in a sticky bottom **Genel Toplam** row.

Built-in kinds: `sum`, `avg`, `count`, `min`, `max`. The `aggregate` prop also accepts a custom TanStack `AggregationFn`. Legacy JSON that only has `columnAggregates` is copied into `columnFooterAggregates` on load.

**Code (prop):**

```tsx
<DataTable
  data={products}
  defaultGrouping={["category"]}
  aggregate={{
    price: "avg",
    id: "count",
  }}
  grupCellTemplate={{
    price: ({ getValue }) => `$${Number(getValue()).toFixed(2)}`,
  }}
/>
```

**UI (Tablo Ayarları → Alan Seçici):** each column has a **Σ** menu (same as Pivot: Toplam / Ortalama / Adet / En küçük / En büyük / Yok) for **group-row** summaries (`columnAggregates`). Appearance/feature toggles live in the toolbar **Tablo Görünümü** menu (not a settings dialog tab). Choices are included in Yapılandırma JSON and `stateStorageKey` persistence.

> The group renderer prop is named `grupCellTemplate`.

## Pivot grid

Pass a `pivot` configuration to render the data as a pivot grid instead of a flat table. Row and column hierarchies expand and collapse with +/−, subtotals and grand totals are calculated at every level, column headers are nested, and row/column headers stay pinned while scrolling. Pivot mode works with client-side `data` (not `dataSource`).

```tsx
import { DataTable, type DataTablePivotConfig } from "modern-dt-pro";

const [pivot, setPivot] = useState<DataTablePivotConfig<Sale>>({
  rows: ["region", "city"],
  columns: ["date::year", "date::quarter"],
  values: [{ field: "amount", aggregate: "sum", label: "Revenue" }],
});

<DataTable
  data={sales}
  pivot={pivot}
  onPivotChange={setPivot}
  enablePivotDataImport
/>;
```

### Configuration

| Key | Description |
| --- | --- |
| `rows` / `columns` | Dimension fields in hierarchy order. Date fields accept a breakdown: `"field::year"`, `quarter`, `month`, `day`, `hour`. |
| `values` | `{ field, aggregate: "sum" \| "avg" \| "count" \| "min" \| "max", label?, numberFormat?, cellStyles?, format? }` |
| `filters` / `filterValues` | Filter-only fields and the values to include per field (`null` for blanks). |
| `fieldLabels` | Display names for row/column/filter fields, e.g. `{ "department": "Department" }`. |
| `fieldSort` | Value order for row/column/filter fields: `{ sortBy?, order?: "asc" \| "desc" }` per field. `sortBy` is another field of the same record, e.g. `{ "branchName": { "sortBy": "displayOrder" } }`; ties fall back to the field's own value and blanks always come last. |
| `numberFormat` | Default number format for all data fields; `values[].numberFormat` overrides it per field. `textAlign` also applies to measure / leaf column headers. |
| `cellStyles` | Background/text colors for `cells`, `alternateCells` (second color; visible data columns alternate in order), `totals` (subtotals), and `grandTotals`; `values[].cellStyles` overrides per field. |
| `conditions` | Conditional formatting rules (see below). |
| `showRowTotals` / `showColumnTotals` | Subtotal rows/columns for expanded groups (default `true`). |
| `showRowGrandTotals` / `showColumnGrandTotals` | Grand total row/column (default `true`). |
| `expandedRows` / `expandedColumns` | Paths of expanded nodes; updated by +/− and expand/collapse all. |

Date values such as `"2025-03-14"` or `"2025-03-14T09:30:00"` are detected automatically and read in local time. Dropping a date field onto a dimension area expands it to Year › Month › Day.

### Built-in UI

- **Pivot settings** (Pivot button): one resizable dialog with tabs for Field Chooser, Conditional Formatting, Number Format, Cell Colors, Configuration, and Data. Drafts awaiting Apply are kept while switching tabs; tab headers show error counts, rule counts, and "configured" dots.
- **Tab visibility** (Table View menu → Pivot tabs): show or hide each settings tab. Initial state comes from `defaultPivotToolbar`, e.g. `{ configuration: false }`.
- **Field chooser** tab: drag fields between Filter, Row, Column, and Data areas; filter values with the funnel icon; switch the summary type with Σ. The dialog can be maximized and resized.
- **Field panel** (Table View menu): filter fields above the grid, data and row fields in the top-left corner, column fields above the column headers.
- **Chip context menu** (right click): Rename (F2), Reset name, Remove (Delete). Row, column, and filter chips also offer Sort ascending/descending and a "Sort by" submenu to order values by another field (stored in `fieldSort`); the filter value list follows the same order.
- **Cell colors** tab: background and text colors for data cells (with an optional second color that alternates column by column in the given order; total columns do not break the sequence), subtotals, and grand totals, as defaults or per data field. Text color is picked automatically for readability when omitted; conditional formatting is applied on top.
- **Number format** tab: WebDataRocks-style "Format cells" settings with alignment, thousands/decimal separators, decimal places, currency symbol and position, empty-cell text, and percent display. Choose "All values" for the default or a data field for a per-field override; changes are previewed and applied with Apply. Excel exports keep raw numbers.
- **Conditional formatting** tab: rules with a data field, an operator (`lt`, `lte`, `gt`, `gte`, `eq`, `neq`, `between`, `notBetween`, `empty`, `notEmpty`), a scope (`all`, `cells`, `totals`), and a format (background, text color, bold, italic). Later rules override earlier ones.
- **Data** tab (`enablePivotDataImport`): shows the current data as JSON; edit it, clear it and paste a new JSON array (or `{ "data": [...] }`), or load a file. Apply is disabled until the data changes. Errors are reported with line and column; applying resets the pivot and switches to the Field Chooser tab. `onPivotDataImport(rows)` is called.
- **Configuration** tab: summary and JSON view of the field chooser (including field sorting), cell colors, number format, and conditional formatting settings. Copy, download, load from file, edit, and apply with structural validation.
- **Download**: the pivot grid (merged cells) or the filtered raw data as Excel.
- Warnings for non-numeric sums, missing fields, empty data areas, and very wide/tall layouts.

```json
{
  "rows": ["region"],
  "columns": ["date::year"],
  "values": [{ "field": "amount", "aggregate": "sum", "label": "Revenue" }],
  "fieldLabels": { "region": "Region" },
  "fieldSort": { "region": { "sortBy": "regionOrder" } },
  "cellStyles": {
    "totals": { "backgroundColor": "#fef9c3" },
    "grandTotals": { "backgroundColor": "#dbeafe", "color": "#1e40af" }
  },
  "numberFormat": {
    "textAlign": "right",
    "thousandsSeparator": ",",
    "decimalSeparator": ".",
    "decimalPlaces": 2,
    "currencySymbol": "$",
    "currencyAlign": "left",
    "nullValue": "-",
    "isPercent": false
  },
  "conditions": [
    {
      "measure": { "field": "amount", "aggregate": "sum" },
      "operator": "gt",
      "value": 30000,
      "applyTo": "cells",
      "format": { "backgroundColor": "#dcfce7", "color": "#166534" }
    }
  ]
}
```

### Pivot props

- `pivot`: pivot configuration; renders the pivot grid when present
- `onPivotChange`: called whenever the configuration changes in the UI
- `enablePivotPanel`: shows the Pivot settings button, default `true`
- `defaultPivotFieldPanel`: opens the field panel initially, default `false`
- `enablePivotDataImport`: shows the Data tab, default `false`
- `onPivotDataImport`: called with the imported rows
- `defaultPivotToolbar`: initial settings tab visibility (`data`, `configuration`, `fieldChooser`, `cellStyles`, `numberFormat`, `conditions`), all visible by default

Headless helpers are exported as well: `buildPivotModel`, `layoutPivot`, `detectPivotFields`, `collectExpandablePaths`, and `pivotIntervalFieldId`.

### JSON editor (Monaco)

The Data and Configuration dialogs use a bundled `monaco-editor` (no CDN) with syntax highlighting and schema-based completion. It is code-split and only loaded when a JSON dialog opens; a plain textarea is used while loading or if it fails. Workers are loaded with Vite's `?worker` imports, so the pivot JSON editor targets Vite projects. An existing `self.MonacoEnvironment` is respected.

## Table settings

`enableSettingsPanel` adds a settings dialog to the toolbar with the same tabs as the pivot settings, adapted to a flat table:

- **Alan Seçici**: show/hide, reorder (drag or arrows) and rename columns; **Σ** sets the **group-row** summary type (`columnAggregates`). Column header context menu has separate **Grup özeti** and **Genel toplam** (`columnFooterAggregates`) entries. Footer summaries appear in a sticky bottom **Genel Toplam** row. Shares visibility with the toolbar column picker.
- **Koşullu Biçimlendirme**: rules such as `total >= 2000`; each rule paints the cell or the whole row and can be limited to data rows or group/total rows.
- **Sayı Biçimi**: default format for numeric columns plus per-column overrides (decimals, separators, currency, percent, alignment).
- **Hücre Renkleri**: colors for data rows (with an alternating 2nd color), group rows and the grand total row, globally or per column.
- **Yapılandırma**: summary and shareable JSON of all settings (copy, download, load from file, edit and apply), including appearance/feature switches as `view`. The JSON also includes the current grouping (`grouping`), kept in sync with the toolbar grouping area. Appearance switches themselves live in the toolbar **Tablo Görünümü** menu.
- **Veri**: paste or load a JSON list to rebuild the table (`enableDataImport`; not available with `dataSource`).

```tsx
import { DataTable, type DataTableSettings } from "modern-dt-pro";

const [settings, setSettings] = useState<DataTableSettings>({
  columnNumberFormats: { total: { decimalPlaces: 2, currencySymbol: "₺" } },
  conditions: [
    { id: "low-stock", column: "quantity", operator: "lt", value: 5, target: "row",
      format: { backgroundColor: "#fee2e2" } },
  ],
});

<DataTable
  data={rows}
  enableSettingsPanel
  enableDataImport
  settings={settings}
  onSettingsChange={setSettings}
/>
```

Use `defaultSettings` instead of `settings` for uncontrolled use; with `stateStorageKey` the settings are saved to `localStorage`. `settingsTabs={{ data: false }}` hides individual tabs.

The shareable JSON includes a `view` object, for example `{ "rowDense": true, "search": false }`. Applying that JSON (or passing `settings.view`) restores the Tablo Görünümü switches.

## Value mapping

Use `valueMappers` to display readable labels while keeping raw values in your data:

```tsx
<DataTable
  data={products}
  valueMappers={{
    active: {
      true: "Available",
      false: "Unavailable",
    },
  }}
/>
```

## Server-side mode

Set `type="server"` and control pagination, sorting, and column filters from your application. Pass `totalRowCount` so the table can calculate the available pages. Set `manualSorting` when rows arrive in the requested order from your API.

```tsx
import { useState } from "react";
import type {
  ColumnFiltersState,
  PaginationState,
  SortingState,
} from "@tanstack/react-table";

const [pagination, setPagination] = useState({
  pageIndex: 0,
  pageSize: 10,
});
const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
const [sorting, setSorting] = useState<SortingState>([]);

<DataTable
  type="server"
  data={rows}
  pagination={pagination}
  onPaginationChange={setPagination}
  totalRowCount={totalRowCount}
  columnFilters={columnFilters}
  onColumnFiltersChange={setColumnFilters}
  sorting={sorting}
  onSortingChange={setSorting}
  manualSorting
/>
```

This controlled mode remains supported for applications that already own request state. For new integrations, the `dataSource` API can build and execute load requests directly.

## Remote DataSource

`DataTableDataSource<T>` is transport-independent. Its `load` method receives `DataTableLoadOptions` plus an `AbortSignal`; it may return rows immediately or through a promise. `data` is optional when `dataSource` is present.
Set `key` to one field name or an array of field names for stable single or compound row IDs.

```tsx
import { useMemo, useRef } from "react";
import {
  DataTable,
  serializeLoadOptions,
  type DataTableDataSource,
  type DataTableHandle,
} from "modern-dt-pro";

const tableRef = useRef<DataTableHandle>(null);
const dataSource = useMemo<DataTableDataSource<Product>>(() => ({
  key: "id",
  async load(options, { signal }) {
    const query = serializeLoadOptions(options, {
      parameterNames: {
        skip: "offset",
        take: "limit",
        requireTotalCount: "includeCount",
      },
      transformValue: (value, name) =>
        name === "searchValue" ? String(value).trim() : value,
      omitEmpty: true,
    });
    const response = await fetch(`/api/products?${query}`, { signal });
    return response.json();
  },
}), []);

<DataTable
  ref={tableRef}
  dataSource={dataSource}
  remoteOperations
  defaultGrouping={["category", "brand"]}
/>

await tableRef.current?.reload();
```

`DataTableLoadOptions` can contain `skip`, `take`, `sort`, `filter`, `searchExpr`, `searchOperation`, `searchValue`, `group`, `groupPath`, count requirements, summary descriptors, `select`, and `userData`. Complex values are JSON encoded by `serializeLoadOptions`; primitive values are written directly to `URLSearchParams`.

`remoteOperations` accepts `true` or an object. `true` enables every flag:

- `filtering`
- `sorting`
- `paging`
- `grouping`
- `groupPaging`
- `summary`
- `searching`

The loader returns `DataTableLoadResult<T>`:

```ts
type DataTableLoadResult<T> = {
  data: T[] | DataTableGroupItem<T>[];
  totalCount?: number;
  groupCount?: number;
  summary?: unknown[];
  userData?: unknown;
};

type DataTableGroupItem<T> = {
  key: unknown;
  items?: T[] | DataTableGroupItem<T>[] | null;
  count?: number;
  summary?: unknown[];
};
```

For lazy remote grouping, return top-level group items with `items: null` or `items: undefined`. Expanding a group invokes `load` again with `groupPath` containing all ancestor keys. Return nested group items while grouping levels remain, then return leaf rows at the final level. `groupCount` drives top-level group paging; `totalCount` remains the total leaf count.

## Controlled row selection

Use TanStack `RowSelectionState` when selection must be reset or synchronized outside the table. `getRowId` keeps selection stable across refreshes and server pages.

```tsx
import type { RowSelectionState } from "@tanstack/react-table";

const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

<DataTable
  data={rows}
  enableRowSelection
  rowSelection={rowSelection}
  onRowSelectionChange={setRowSelection}
  getRowId={(row) => String(row.id)}
/>

// Secimi sifirla:
setRowSelection({});
```

## Loading and refresh

```tsx
<DataTable
  data={rows}
  isLoading={isLoading}
  loadingText="Records are loading..."
  onRefresh={loadRows}
  isRefreshing={isRefreshing}
  initialPageSize={20}
  pageSizeOptions={[10, 20, 50, 100]}
  itemLabel="records"
/>
```

## Notifications

Connect a toast library globally with `setDataTableNotify`:

```tsx
import { toast } from "sonner";
import { setDataTableNotify } from "modern-dt-pro";

setDataTableNotify((type, message) => toast[type](message));
```

Alternatively, provide an `onNotify` callback to an individual table.

## Row context menu

Right-clicking a data row opens a menu when `rowContextMenu` is set. Group and total rows, and buttons, links and inputs inside a row, keep the browser menu.

```tsx
// Built-in items: Copy cell, Copy row (tab separated), Select / Deselect when row selection is on
<DataTable data={rows} rowContextMenu />

// Keep the defaults and add your own
<DataTable
  data={rows}
  rowContextMenu={({ row, columnId, value, selectedRows, defaultItems }) => [
    ...defaultItems,
    { type: "separator" },
    { label: "Open", icon: <EyeIcon />, shortcut: "Enter", onSelect: () => openOrder(row.id) },
    {
      label: "Set status",
      items: STATUSES.map((status) => ({
        label: status.label,
        checked: row.status === status.value,
        onSelect: () => updateStatus(row.id, status.value),
      })),
    },
    { label: "Delete", danger: true, disabled: !row.canDelete, onSelect: () => remove(row.id) },
  ]}
/>
```

The function receives `row`, `index`, `columnId` (the right-clicked cell, `null` on the selection column), `value`, `displayValue`, `selectedRows`, `isSelected`, `defaultItems` and the mouse `event`. Return `false`, `null` or an empty array to fall back to the browser menu for that row.

Items (`DataTableContextMenuItem`) accept `label`, `icon`, `shortcut` (display only), `disabled`, `danger`, `checked`, `items` (submenu) and `onSelect`; `{ type: "separator" }` draws a divider. The menu supports arrow keys, Home/End, Enter, Escape and right/left arrows for submenus.

## Common props

- `data`: local row array; optional when `dataSource` is present
- `dataSource`: optional remote loader; makes `data` optional
- `remoteOperations`: `true` or per-operation remote flags
- `loadDebounceMs`: filter and search request debounce, default `300`
- `columns`: optional TanStack `ColumnDef[]`; disables automatic column inference
- `title`: optional table title
- `visibleColumns`: allowlist of columns to display
- `excludeColumns`: columns to hide
- `columnLabels`: display labels keyed by column name
- `defaultSorting`: initial TanStack sorting state
- `sorting` / `onSortingChange`: controlled sorting state
- `manualSorting`: disables client sorting for server-ordered rows
- `defaultGrouping`: initial grouped column keys
- `enableRowSelection`: enables row selection
- `rowSelection` / `onRowSelectionChange`: controlled row selection
- `getRowId`: stable row identifier
- `enableVirtualization`: enables virtualized rows
- `enableExcelExport` / `enableJsonExport`: controls the formats in the download menu
- `enableSearch`: controls global search
- `enableColumnResizing`: controls drag-to-resize
- `fitColumns`: fits columns to the available width
- `maxHeight`: limits the table viewport height
- `isLoading` / `loadingText`: loading state and message
- `onRefresh` / `isRefreshing`: toolbar refresh action
- `initialPageSize` / `pageSizeOptions`: pagination defaults
- `itemLabel`: record label used in selection and pagination summaries
- `toolbarExtra`: renders custom toolbar content
- `onRowDoubleClick`: called with the row data when a data row is double-clicked (ignored on group/total rows and on buttons, links and checkboxes)
- `rowContextMenu`: right-click menu on data rows (see [Row context menu](#row-context-menu))
- `rowClassName` / `rowStyle`: class or inline style for data rows; pass a function `(row, index) => ...` for per-row values
- `enableSettingsPanel` / `settings` / `defaultSettings` / `onSettingsChange`: table settings dialog (see [Table settings](#table-settings))
- `enableDataImport` / `onDataImport`: "Veri" tab in the settings dialog
- `pivot` / `onPivotChange`: pivot grid mode (see [Pivot grid](#pivot-grid))

See [`DataTableProps`](https://github.com/deneshiqua/modern-dt-pro/blob/main/src/types.ts) for the complete typed API.

## Development

Install dependencies and start the demo:

```bash
pnpm install
pnpm demo
```

The demo runs at `http://localhost:5174`.

Build and type-check the package:

```bash
pnpm test
pnpm typecheck
pnpm build
```

The package build is written to `dist`.

## License

MIT
