import {
    ColumnDef,
    ColumnFiltersState,
    ColumnSizingState,
    ExpandedState,
    FilterFn,
    GroupingState,
    OnChangeFn,
    PaginationState,
    Row,
    RowSelectionState,
    SortingState,
    VisibilityState,
    flexRender,
    getCoreRowModel,
    getExpandedRowModel,
    getFacetedRowModel,
    getFacetedUniqueValues,
    getFilteredRowModel,
    getGroupedRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { AdjustmentsVerticalIcon, ArrowDownTrayIcon, ArrowPathIcon, ArrowUpTrayIcon, Bars3Icon, BarsArrowDownIcon, BarsArrowUpIcon, ChevronDoubleLeftIcon, ChevronDoubleRightIcon, CheckCircleIcon, ChevronLeftIcon, ClipboardDocumentIcon, CommandLineIcon, DocumentDuplicateIcon, FunnelIcon, MapPinIcon, TrashIcon, XMarkIcon as XMarkOutlineIcon } from "@heroicons/react/24/outline";
import { Button, Card, PopoverButton, TBody, TFoot, THead, Table, Td, Th, Tr } from "./ui";
import { ChevronDownIcon, ChevronRightIcon, XMarkIcon } from "@heroicons/react/20/solid";
import { CSSProperties, DragEvent, UIEvent, forwardRef, useCallback, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef, useState, type ForwardedRef, type MouseEvent as ReactMouseEvent, type ReactElement, type RefAttributes } from "react";
import { createPortal } from "react-dom";

import { CollapsibleSearch } from "./components/CollapsibleSearch";
import { TableColumnVisibility } from "./components/TableColumnVisibility";
import { TableViewMenu } from "./components/TableViewMenu";
import { ColumnHeaderContextMenu } from "./components/ColumnHeaderContextMenu";
import { ContextMenu } from "./components/ContextMenu";
import { ColumnResizeHandle } from "./components/ColumnResizeHandle";
import { ExportMenuButton } from "./components/ExportMenuButton";
import { HeaderSort } from "./components/HeaderSort";
import { IndeterminateCheckbox } from "./components/IndeterminateCheckbox";
import { SelectionActionButton } from "./components/SelectionActionButton";
import { VirtualPad } from "./components/VirtualPad";
import {
    FacetColumnFilter,
    TextColumnFilter,
    columnFilter,
} from "./filters/ColumnHeaderFilters";
import type {
    DataTableColumnAggregate,
    DataTableContextMenuItem,
    DataTableGroupItem,
    DataTableHandle,
    DataTableLoadOptions,
    DataTableProps,
    DataTableSettings,
    DataTableSettingsTab,
    ExportMode,
    ExportOptions,
    ExportScope,
    TableViewSettings,
} from "./types";
import {
    buildDataTableLoadOptions,
    normalizeDataTableGlobalFilter,
} from "./data-source/buildLoadOptions";
import { createDataSourceRowId } from "./data-source/createDataSourceRowId";
import { resolveRemoteOperations } from "./data-source/remoteOperations";
import {
    flattenRemoteGroups,
    getRemoteGroupPlaceholderPath,
    isDataTableGroupItem,
    isRemoteGroupPlaceholder,
    isRemoteGroupSentinel,
    remoteGroupPathKey,
    replaceRemoteGroupItems,
    type RemoteGroupMetadata,
} from "./data-source/remoteGroups";
import { notify } from "./utils/notify";
import { measureColumnAutoFitWidth, COLUMN_FILTER_MIN_WIDTH } from "./utils/measureColumnWidth";
import { formatCellValue, formatColumnHeader, isFiniteNumber } from "./utils/formatCellValue";
import { loadPersistedViewSettings, savePersistedViewSettings } from "./utils/persistViewSettings";
import {
    avgAggregationFn,
    countAggregationFn,
    emptyAggregationFn,
    fuzzyFilter,
    maxAggregationFn,
    minAggregationFn,
    resolveAggregationFn,
    sumAggregationFn,
} from "./utils/tableAggregations";
import {
    SELECT_COLUMN_CELL_CLASS,
    SELECT_COLUMN_STYLE,
    SELECT_COLUMN_WIDTH,
    getStickyCellClassName,
    getStickyCellStyle,
    isSelectColumnId,
    reorderPinnedColumns,
    resolveStickyKind,
    type StickyCellKind,
} from "./utils/stickyColumns";
import { countDataRowsInGroup, getColumnSelector, getSelectableLeafRows } from "./utils/tableRowHelpers";
import {
    buildExportFilename,
    exportTableToExcel,
    exportTableToJson,
    getExportableRows,
} from "./utils/exportTable";
import clsx from "clsx";
import { PivotDataTable } from "./pivot/PivotDataTable";
import { formatPivotNumber } from "./pivot/pivotNumberFormat";
import { TableSettingsDialog } from "./settings/TableSettingsDialog";
import {
    hasActiveTableConditions,
    loadPersistedTableSettings,
    pickTableViewSettings,
    resolveColumnNumberFormat,
    resolveColumnOrder,
    resolveTableCellColor,
    resolveTableConditionStyle,
    resolveTableRowConditionStyle,
    savePersistedTableSettings,
    toNumberOrNull,
    type TableCellKind,
} from "./settings/tableSettings";

// ----------------------------------------------------------------------

const MIN_COL_SIZE = 48;
const MAX_COL_SIZE = 640;
const AUTOFIT_SAMPLE_LIMIT = 300;

const EMPTY_GROUPING: GroupingState = [];
const EMPTY_EXPANDED: ExpandedState = {};
const EMPTY_DATA: never[] = [];
const EMPTY_SETTINGS: DataTableSettings = {};
const TEXT_ALIGN_CLASS = { left: "text-left", center: "text-center", right: "text-right" } as const;
const DEFAULT_ROW_HEIGHT = 48;
const DENSE_ROW_HEIGHT = 40;
const VIRTUAL_OVERSCAN = 10;
// Bu ogelerden gelen cift tiklamalar satir cift tiklamasi sayilmaz (secim kutusu, menuler, linkler)
const ROW_INTERACTIVE_SELECTOR = "button, a, input, select, textarea, label, [role='button'], [role='menuitem']";

const isAbortError = (error: unknown): boolean =>
    error instanceof Error && error.name === "AbortError";

function DataTableInner<T extends Record<string, any>>({
    data,
    dataSource,
    remoteOperations,
    loadDebounceMs = 300,
    columns: providedColumns,
    title,
    type = null,
    excludeColumns = [],
    visibleColumns,
    columnLabels,
    valueMappers,
    cellTemplate,
    grupCellTemplate,
    headerTemplate,
    aggregate,
    defaultGrouping = [],
    defaultSorting = [],
    sorting: controlledSorting,
    onSortingChange,
    manualSorting = false,
    hideInGroupRow = [],
    emptyMessage = "Gösterilecek veri bulunamadı",
    enableRowSelection = false,
    rowSelection: controlledRowSelection,
    onRowSelectionChange,
    getRowId,
    onSelectionChange,
    maxHeight = "auto",
    className,
    isLoading = false,
    loadingText = "Yükleniyor...",
    onRefresh,
    isRefreshing = false,
    pageSizeOptions = [10, 20, 50, 100],
    itemLabel = "kayıt",
    enableSorting = true,
    enableColumnFilter = true,
    enableColumnHeaderFilter = true,
    enableColumnPicker = true,
    enableColumnResizing = true,
    fitColumns = true,
    enableGrouping = true,
    enableExcelExport = true,
    enableJsonExport = true,
    enableSearch = true,
    enableTableViewMenu = true,
    enableVirtualization = false,
    defaultViewSettings,
    stateStorageKey,
    columnFilters: controlledColumnFilters,
    onColumnFiltersChange,
    pagination: controlledPagination,
    onPaginationChange,
    initialPageSize = 10,
    totalRowCount,
    sqlQuery,
    onDeleteSelected,
    deleteSelectedPopoverDescription,
    isDeleteSelectedDisabled = false,
    onTransferSelected,
    transferSelectedPopoverDescription,
    isTransferSelectedDisabled = false,
    selectionActions,
    onRowDoubleClick,
    rowContextMenu,
    rowClassName,
    rowStyle,
    enableSettingsPanel = false,
    settings: controlledSettings,
    defaultSettings,
    onSettingsChange,
    settingsTabs,
    enableDataImport = false,
    onDataImport,
    onNotify,
    toolbarExtra,
}: DataTableProps<T>, ref: ForwardedRef<DataTableHandle>) {
    const [internalSorting, setInternalSorting] = useState<SortingState>(defaultSorting);
    const [globalFilter, setGlobalFilter] = useState("");
    const [internalColumnFilters, setInternalColumnFilters] = useState<ColumnFiltersState>([]);
    // Tablo Ayarlari'nda kayitli gruplama varsa defaultGrouping yerine o kullanilir
    const [grouping, setGrouping] = useState<GroupingState>(() => {
        if (!enableGrouping) return EMPTY_GROUPING;
        const initialSettings = controlledSettings ?? loadPersistedTableSettings(stateStorageKey) ?? defaultSettings;
        return initialSettings?.grouping ?? defaultGrouping;
    });
    // Tablo Ayarlari (Alan Secici, sayi bicimi, hucre renkleri, kosullar, gorunum); kontrollu ya da kendi durumu
    const [internalSettings, setInternalSettings] = useState<DataTableSettings>(
        () => loadPersistedTableSettings(stateStorageKey) ?? defaultSettings ?? EMPTY_SETTINGS,
    );
    const [viewSettings, setViewSettings] = useState<TableViewSettings>(() => {
        const seededSettings =
            controlledSettings
            ?? loadPersistedTableSettings(stateStorageKey)
            ?? defaultSettings;
        return {
            fullScreen: defaultViewSettings?.fullScreen ?? false,
            rowDense: defaultViewSettings?.rowDense ?? false,
            columnBorders: defaultViewSettings?.columnBorders ?? true,
            stickyHeader: defaultViewSettings?.stickyHeader ?? true,
            rowSelection: enableRowSelection,
            sorting: enableSorting,
            columnFilter: enableColumnFilter,
            columnHeaderFilter: enableColumnHeaderFilter,
            columnPicker: enableColumnPicker,
            grouping: enableGrouping,
            expandGroups: defaultViewSettings?.expandGroups ?? true,
            excelExport: enableExcelExport,
            jsonExport: enableJsonExport,
            search: enableSearch,
            showTitle: defaultViewSettings?.showTitle ?? true,
            virtualization: defaultViewSettings?.virtualization ?? enableVirtualization,
            columnResizing: defaultViewSettings?.columnResizing ?? enableColumnResizing,
            fitColumns: defaultViewSettings?.fitColumns ?? fitColumns,
            ...loadPersistedViewSettings(stateStorageKey),
            // Yapilandirma / rapor JSON'daki view en son uygulanir
            ...pickTableViewSettings(seededSettings?.view),
        };
    });
    const isSettingsControlled = controlledSettings !== undefined;
    const tableSettings = controlledSettings ?? internalSettings;
    // Ayarlar yalnizca kullanilan tablolarda guncellenir/saklanir; digerlerinin davranisi degismez
    const settingsActive = enableSettingsPanel || isSettingsControlled || defaultSettings !== undefined;
    const tableSettingsRef = useRef(tableSettings);
    tableSettingsRef.current = tableSettings;
    const updateTableSettings = useCallback((next: DataTableSettings) => {
        if (!isSettingsControlled) setInternalSettings(next);
        onSettingsChange?.(next);
    }, [isSettingsControlled, onSettingsChange]);
    useEffect(() => {
        if (settingsActive && !isSettingsControlled) savePersistedTableSettings(stateStorageKey, internalSettings);
    }, [settingsActive, isSettingsControlled, stateStorageKey, internalSettings]);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [settingsTab, setSettingsTab] = useState<DataTableSettingsTab>("fieldChooser");

    // "Veri" sekmesiyle yuklenen liste; data prop'u degisirse ona geri donulur
    const [importedData, setImportedData] = useState<T[] | null>(null);
    useEffect(() => setImportedData(null), [data]);

    const rowSelectionEnabled = viewSettings.rowSelection;
    const sortingEnabled = viewSettings.sorting;
    const columnFilterEnabled = viewSettings.columnFilter;
    const columnHeaderFilterEnabled = viewSettings.columnHeaderFilter;
    const columnPickerEnabled = viewSettings.columnPicker;
    const columnResizingEnabled = viewSettings.columnResizing;
    const fitColumnsEnabled = viewSettings.fitColumns;
    const groupingEnabled = viewSettings.grouping;
    const excelExportEnabled = viewSettings.excelExport;
    const jsonExportEnabled = viewSettings.jsonExport;
    const searchEnabled = viewSettings.search;
    const [isGroupColumnSticky, setIsGroupColumnSticky] = useState(true);
    const [pinnedLeftColumn, setPinnedLeftColumn] = useState<string | null>(null);
    const [pinnedRightColumn, setPinnedRightColumn] = useState<string | null>(null);
    const [headerContextMenu, setHeaderContextMenu] = useState<{
        columnId: string;
        x: number;
        y: number;
    } | null>(null);
    const [rowMenu, setRowMenu] = useState<{
        x: number;
        y: number;
        items: DataTableContextMenuItem[];
    } | null>(null);
    // expandGroups settings.view / defaultViewSettings ile ayni kaynaktan baslamali
    const [expanded, setExpanded] = useState<ExpandedState>(() => {
        const seededSettings =
            controlledSettings
            ?? loadPersistedTableSettings(stateStorageKey)
            ?? defaultSettings;
        const expandGroups =
            pickTableViewSettings(seededSettings?.view)?.expandGroups
            ?? loadPersistedViewSettings(stateStorageKey)?.expandGroups
            ?? defaultViewSettings?.expandGroups
            ?? true;
        return expandGroups ? true : EMPTY_EXPANDED;
    });
    const [internalRowSelection, setInternalRowSelection] = useState<RowSelectionState>({});
    const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
    const [columnSizingCustomized, setColumnSizingCustomized] = useState(false);
    const [draggedGroupIndex, setDraggedGroupIndex] = useState<number | null>(null);
    const [queryTooltip, setQueryTooltip] = useState<{ x: number; y: number } | null>(null);
    const queryButtonRef = useRef<HTMLButtonElement>(null);
    const queryTooltipRef = useRef<HTMLDivElement>(null);
    const tableHeadRef = useRef<HTMLTableSectionElement>(null);
    const tableBodyRef = useRef<HTMLTableSectionElement>(null);
    const tableFootRef = useRef<HTMLTableSectionElement>(null);
    const tableGridRef = useRef<HTMLDivElement>(null);
    const horizontalScrollRef = useRef<HTMLDivElement>(null);
    const [internalPagination, setInternalPagination] = useState<PaginationState>({
        pageIndex: 0,
        pageSize: initialPageSize,
    });
    const [remoteRows, setRemoteRows] = useState<T[]>([]);
    const [remoteGroups, setRemoteGroups] = useState<DataTableGroupItem<T>[]>([]);
    const [remoteTotalCount, setRemoteTotalCount] = useState<number>();
    const [remoteGroupCount, setRemoteGroupCount] = useState<number>();
    const [, setRemoteSummary] = useState<unknown[]>();
    const [, setRemoteGroupLoadMetadata] = useState<Record<string, {
        totalCount?: number;
        groupCount?: number;
        summary?: unknown[];
        userData?: unknown;
    }>>({});
    const [remoteGroupLoadingKeys, setRemoteGroupLoadingKeys] = useState<Set<string>>(
        () => new Set(),
    );
    const [isRemoteLoading, setIsRemoteLoading] = useState(false);
    const [isRemoteRefreshing, setIsRemoteRefreshing] = useState(false);
    const remoteRequestIdRef = useRef(0);
    const remoteAbortControllerRef = useRef<AbortController | undefined>(undefined);
    const remoteDebounceKeyRef = useRef<string | undefined>(undefined);
    const remoteGroupGenerationRef = useRef(0);
    const remoteGroupControllersRef = useRef<Map<string, AbortController>>(
        new Map(),
    );
    const expandRemoteGroupsRef = useRef(viewSettings.expandGroups);
    expandRemoteGroupsRef.current = viewSettings.expandGroups;

    const columnFilters = controlledColumnFilters ?? internalColumnFilters;
    const pagination = controlledPagination ?? internalPagination;
    const sorting = controlledSorting ?? internalSorting;
    const rowSelection = controlledRowSelection ?? internalRowSelection;
    const resolvedRemoteOperations = useMemo(
        () => resolveRemoteOperations(remoteOperations),
        [remoteOperations],
    );
    const hasDataSource = Boolean(dataSource);
    const isRemoteFiltering = hasDataSource
        && (resolvedRemoteOperations.filtering || resolvedRemoteOperations.searching);
    const isRemoteSorting = hasDataSource && resolvedRemoteOperations.sorting;
    const isRemotePaging = hasDataSource && resolvedRemoteOperations.paging;
    const isRemoteGrouping = hasDataSource && resolvedRemoteOperations.grouping;
    const remoteGroupView = useMemo(
        () => flattenRemoteGroups(
            remoteGroups,
            grouping,
        ),
        [remoteGroups, grouping],
    );
    const effectiveData = hasDataSource
        ? (isRemoteGrouping && remoteGroups.length > 0
            ? remoteGroupView.rows
            : remoteRows)
        : (importedData ?? data ?? EMPTY_DATA);
    const effectiveTotalRowCount = hasDataSource ? remoteTotalCount : totalRowCount;
    const effectivePageRowCount = isRemoteGrouping
        && grouping.length > 0
        && resolvedRemoteOperations.groupPaging
        ? remoteGroupCount
        : effectiveTotalRowCount;
    const isManualPagination = isRemotePaging
        || (type === "server"
            && controlledPagination !== undefined
            && typeof totalRowCount === "number");
    const isManualFiltering = isRemoteFiltering
        || (type === "server" && controlledColumnFilters !== undefined);
    const isManualSorting = manualSorting || isRemoteSorting;
    const effectiveIsLoading = isLoading || isRemoteLoading;
    const effectiveIsRefreshing = isRefreshing || isRemoteRefreshing;
    const dataSourceRowId = useMemo(
        () => createDataSourceRowId(dataSource?.key),
        [dataSource?.key],
    );
    const effectiveGetRowId = useCallback((
        originalRow: T,
        index: number,
        parent?: Row<T>,
    ): string => {
        const placeholderPath = getRemoteGroupPlaceholderPath(originalRow);
        if (placeholderPath) {
            return `remote-group-placeholder:${remoteGroupPathKey(placeholderPath)}`;
        }

        if (getRowId) {
            return getRowId(originalRow, index, parent);
        }

        return dataSourceRowId?.(originalRow) ?? String(index);
    }, [dataSourceRowId, getRowId]);

    const handleSortingChange: OnChangeFn<SortingState> = (updaterOrValue) => {
        const nextSorting = typeof updaterOrValue === "function"
            ? updaterOrValue(sorting)
            : updaterOrValue;

        setInternalSorting(nextSorting);
        onSortingChange?.(nextSorting);
    };

    const handleRowSelectionChange: OnChangeFn<RowSelectionState> = (updaterOrValue) => {
        const nextSelection = typeof updaterOrValue === "function"
            ? updaterOrValue(rowSelection)
            : updaterOrValue;

        setInternalRowSelection(nextSelection);
        onRowSelectionChange?.(nextSelection);
    };

    const handleColumnFiltersChange: OnChangeFn<ColumnFiltersState> = (updaterOrValue) => {
        const nextColumnFilters = typeof updaterOrValue === 'function'
            ? updaterOrValue(columnFilters)
            : updaterOrValue;

        setInternalColumnFilters(nextColumnFilters);
        onColumnFiltersChange?.(nextColumnFilters);
    };

    const handleGlobalFilterChange: OnChangeFn<string> = (updaterOrValue) => {
        setGlobalFilter((current) => {
            const nextGlobalFilter = typeof updaterOrValue === "function"
                ? updaterOrValue(current)
                : updaterOrValue;
            return normalizeDataTableGlobalFilter(nextGlobalFilter);
        });
    };

    const handlePaginationChange: OnChangeFn<PaginationState> = (updaterOrValue) => {
        const nextPagination = typeof updaterOrValue === 'function'
            ? updaterOrValue(pagination)
            : updaterOrValue;

        setInternalPagination(nextPagination);
        onPaginationChange?.(nextPagination);
    };

    const handleColumnSizingChange: OnChangeFn<ColumnSizingState> = (updaterOrValue) => {
        setColumnSizingCustomized(true);
        setColumnSizing((prev) => (
            typeof updaterOrValue === "function"
                ? updaterOrValue(prev)
                : updaterOrValue
        ));
    };

    const deferredGlobalFilter = useDeferredValue(globalFilter);
    const onSelectionChangeRef = useRef(onSelectionChange);
    const pageResetKey = JSON.stringify({
        columnFilters,
        globalFilter,
        grouping,
        sorting,
    });
    const pageResetKeyRef = useRef(pageResetKey);
    onSelectionChangeRef.current = onSelectionChange;

    useEffect(() => {
        if (pageResetKeyRef.current === pageResetKey) {
            return;
        }

        pageResetKeyRef.current = pageResetKey;
        if (pagination.pageIndex !== 0) {
            handlePaginationChange({
                ...pagination,
                pageIndex: 0,
            });
        }
    }, [pageResetKey, pagination]);

    // Veri degistiginde secimi sifirla
    useEffect(() => {
        if (controlledRowSelection === undefined) {
            setInternalRowSelection({});
        }
    }, [controlledRowSelection, effectiveData]);

    // Ilk render'da bu senkronizasyonu atla: initial state zaten ayni enable* prop'lardan
    // (ve varsa localStorage'dan) hesaplaniyor; aksi halde geri yuklenen ayarlari eziyordu.
    const isFirstViewSettingsSyncRef = useRef(true);
    useEffect(() => {
        if (isFirstViewSettingsSyncRef.current) {
            isFirstViewSettingsSyncRef.current = false;
            return;
        }

        setViewSettings((current) => ({
            ...current,
            rowSelection: enableRowSelection,
            sorting: enableSorting,
            columnFilter: enableColumnFilter,
            columnHeaderFilter: enableColumnHeaderFilter,
            columnPicker: enableColumnPicker,
            grouping: enableGrouping,
            excelExport: enableExcelExport,
            jsonExport: enableJsonExport,
            search: enableSearch,
            fitColumns,
        }));
        if (!enableGrouping) {
            setGrouping(EMPTY_GROUPING);
        }
        if (!enableRowSelection) {
            handleRowSelectionChange({});
        }
    }, [
        enableRowSelection,
        enableSorting,
        enableColumnFilter,
        enableColumnHeaderFilter,
        enableColumnPicker,
        enableGrouping,
        enableExcelExport,
        enableJsonExport,
        enableSearch,
        fitColumns,
    ]);

    // Gorunum ayarlarini kalici hale getir (stateStorageKey verildiyse).
    useEffect(() => {
        savePersistedViewSettings(stateStorageKey, viewSettings);
    }, [stateStorageKey, viewSettings]);

    useEffect(() => {
        if (!viewSettings.fullScreen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [viewSettings.fullScreen]);

    const handleViewSettingsChange = (patch: Partial<TableViewSettings>) => {
        const next = { ...viewSettings, ...patch };
        setViewSettings(next);
        // Yapilandirma JSON / onSettingsChange ile paylasilsin
        if (settingsActive) {
            updateTableSettings({ ...tableSettingsRef.current, view: { ...next } });
        }

        if (patch.grouping === false) {
            setGrouping(EMPTY_GROUPING);
            setExpanded(EMPTY_EXPANDED);
            return;
        }

        if (patch.sorting === false) {
            handleSortingChange(defaultSorting);
        }

        if (patch.columnFilter === false && !next.columnHeaderFilter) {
            setInternalColumnFilters([]);
            onColumnFiltersChange?.([]);
        }

        if (patch.columnHeaderFilter === false && !next.columnFilter) {
            setInternalColumnFilters([]);
            onColumnFiltersChange?.([]);
        }

        if (patch.search === false) {
            setGlobalFilter("");
        }

        if (patch.rowSelection === false) {
            handleRowSelectionChange({});
        }

        if (patch.columnResizing === false) {
            setColumnSizing({});
            setColumnSizingCustomized(false);
        }

        if (patch.fitColumns !== undefined) {
            setColumnSizing({});
            setColumnSizingCustomized(false);
        }

        if (patch.expandGroups === false) {
            setExpanded(EMPTY_EXPANDED);
            return;
        }

        if (next.grouping && next.expandGroups && (patch.grouping === true || patch.expandGroups === true)) {
            setExpanded(true);
        }
    };

    // Kontrollu settings.view veya JSON uygulamasi disaridan gelince switch'leri senkronla
    const controlledViewKey = JSON.stringify(tableSettings.view ?? null);
    const isFirstSettingsViewSyncRef = useRef(true);
    useEffect(() => {
        if (isFirstSettingsViewSyncRef.current) {
            isFirstSettingsViewSyncRef.current = false;
            return;
        }
        const view = pickTableViewSettings(tableSettings.view);
        if (!view) return;
        setViewSettings((current) => ({ ...current, ...view }));
        if (typeof view.expandGroups === "boolean") {
            setExpanded(view.expandGroups ? true : EMPTY_EXPANDED);
        }
    }, [controlledViewKey, tableSettings.view]);

    // Drag & Drop handlers for columns to grouping area
    const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const columnId = e.dataTransfer.getData('text/plain');
        if (columnId && !grouping.includes(columnId)) {
            setGrouping([...grouping, columnId]);
        }
    };

    const removeGrouping = (columnId: string) => {
        setGrouping(grouping.filter(g => g !== columnId));
    };

    // Grup chipinden siralama: yok -> artan -> azalan -> yok
    const toggleGroupingSort = (columnId: string) => {
        handleSortingChange((current) => {
            const otherSorting = current.filter((item) => item.id !== columnId);
            const columnSorting = current.find((item) => item.id === columnId);

            if (!columnSorting) {
                return [...otherSorting, { id: columnId, desc: false }];
            }
            if (!columnSorting.desc) {
                return [...otherSorting, { id: columnId, desc: true }];
            }
            return otherSorting;
        });
    };

    // Drag & Drop handlers for reordering groups
    const handleGroupDragStart = (e: DragEvent<HTMLDivElement>, index: number) => {
        setDraggedGroupIndex(index);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('groupIndex', index.toString());
    };

    const handleGroupDragOver = (e: DragEvent<HTMLDivElement>, index: number) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';

        if (draggedGroupIndex !== null && draggedGroupIndex !== index) {
            const newGrouping = [...grouping];
            const draggedItem = newGrouping[draggedGroupIndex];
            newGrouping.splice(draggedGroupIndex, 1);
            newGrouping.splice(index, 0, draggedItem);
            setGrouping(newGrouping);
            setDraggedGroupIndex(index);
        }
    };

    const handleGroupDragEnd = () => {
        setDraggedGroupIndex(null);
    };

    // Otomatik column generation - TÜM kolonları oluştur
    const generatedColumns = useMemo<ColumnDef<T>[]>(() => {
        const firstRow = effectiveData[0];

        // visibleColumns varsa, önce onları sırayla ekle, sonra geri kalanları
        // Bu sayede kolon sıralaması visibleColumns'a göre olur
        let keys: string[];
        if (visibleColumns && visibleColumns.length > 0) {
            // Önce visibleColumns'daki kolonlar (sırasıyla)
            const visibleKeys = visibleColumns
                .map(col => String(col))
                .filter(key => !excludeColumns.includes(key as keyof T));

            // Sonra diğer kolonlar (visibleColumns'da olmayanlar)
            const otherKeys = firstRow
                ? Object.keys(firstRow).filter(
                    (key) => !excludeColumns.includes(key as keyof T) && !visibleColumns.includes(key as keyof T)
                )
                : [];

            keys = [...visibleKeys, ...otherKeys];
        } else if (firstRow) {
            // visibleColumns yoksa, tüm kolonları al (excludeColumns hariç)
            keys = Object.keys(firstRow).filter(
                (key) => !excludeColumns.includes(key as keyof T)
            );
        } else if (columnLabels) {
            keys = Object.keys(columnLabels).filter(
                (key) => !excludeColumns.includes(key as keyof T)
            );
        } else {
            keys = [];
        }

        const dataColumns: ColumnDef<T>[] = keys.map((key) => {
            const sampleValue = firstRow?.[key];
            const isNumeric = isFiniteNumber(sampleValue);
            const columnValueMapper = valueMappers?.[key]; // Bu kolon için value mapper var mı?
            const templateKey = key as Extract<keyof T, string>;
            const customCellTemplate = cellTemplate?.[templateKey];
            const customGroupCellTemplate = grupCellTemplate?.[templateKey];
            const customHeaderTemplate = headerTemplate?.[templateKey];
            // Alan Secici (settings.columnAggregates) prop aggregate'in ustune yazar
            const columnAggregate = tableSettings.columnAggregates?.[key]
                ?? aggregate?.[templateKey];
            const resolvedAggregationFn = resolveAggregationFn(columnAggregate);
            // Tablo Ayarlari > Sayi Bicimi; ayar yoksa tablonun kendi bicimi kullanilir
            const numberFormat = isNumeric ? resolveColumnNumberFormat(tableSettings, key) : undefined;
            const alignClass = TEXT_ALIGN_CLASS[numberFormat?.textAlign ?? (isNumeric ? 'right' : 'left')];
            const formatNumber = (value: unknown) =>
                typeof value === 'number' || value === null || value === undefined
                    ? formatPivotNumber(toNumberOrNull(value), numberFormat)
                    : formatCellValue(value);

            return {
                accessorKey: key,
                id: key,
                header: customHeaderTemplate
                    ? (context) => customHeaderTemplate(context)
                    : tableSettings.columnLabels?.[key] || columnLabels?.[key] || formatColumnHeader(key),
                filterFn: columnFilter as FilterFn<T>,
                cell: customCellTemplate ?? (({ getValue }) => {
                    const value = getValue();
                    // Önce valueMapper'a bak, yoksa normal formatCellValue kullan
                    let displayValue: string;
                    const mappedValue = columnValueMapper && value !== null && value !== undefined
                        ? columnValueMapper[value as string | number]
                        : undefined;
                    if (mappedValue !== undefined) {
                        displayValue = mappedValue;
                    } else if (numberFormat) {
                        displayValue = formatNumber(value);
                    } else {
                        displayValue = formatCellValue(value);
                    }

                    return (
                        <div className={`${alignClass} text-sm`}>
                            {displayValue}
                        </div>
                    );
                }),
                ...(resolvedAggregationFn
                    ? {
                        aggregationFn: resolvedAggregationFn,
                        aggregatedCell: customGroupCellTemplate ?? (({ getValue }) => {
                            const value = getValue();
                            // null/undefined gosterme (min/max bos veya eski cache)
                            if (value === null || value === undefined) return null;
                            if (typeof value === "number") {
                                if (Number.isNaN(value)) return null;
                                const text = numberFormat
                                    ? formatNumber(value)
                                    : value.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
                                // Kolon hizasini kullan (string solda, sayi sagda)
                                return (
                                    <div className={alignClass}>
                                        <span className="font-semibold text-primary-600">{text}</span>
                                    </div>
                                );
                            }
                            return (
                                <div className={alignClass}>
                                    <span className="font-semibold text-primary-600">{String(value)}</span>
                                </div>
                            );
                        }),
                    }
                    : {
                        aggregationFn: emptyAggregationFn,
                        aggregatedCell: () => null,
                    }),
                enableGrouping: groupingEnabled,
                enableSorting: sortingEnabled,
                enableColumnFilter: columnFilterEnabled || columnHeaderFilterEnabled,
                enableResizing: columnResizingEnabled,
                meta: {
                    align: numberFormat?.textAlign ?? (isNumeric ? 'right' : 'left'),
                    isNumeric,
                }
            };
        });

        // Eger row selection aktifse, basa checkbox kolonu ekle
        if (rowSelectionEnabled) {
            const selectionColumn: ColumnDef<T> = {
                id: 'select',
                size: SELECT_COLUMN_WIDTH,
                minSize: SELECT_COLUMN_WIDTH,
                maxSize: SELECT_COLUMN_WIDTH,
                header: ({ table }) => {
                    const isAllSelected = table.getIsAllRowsSelected();
                    const isSomeSelected = table.getIsSomeRowsSelected();

                    return (
                        <IndeterminateCheckbox
                            checked={isAllSelected}
                            indeterminate={isSomeSelected}
                            onChange={table.getToggleAllRowsSelectedHandler()}
                        />
                    );
                },
                cell: ({ row }) => {
                    // Grup satirlari icin checkbox gosterme; alt satirlardan secim yapilir
                    if (row.getIsGrouped()) {
                        return null;
                    }

                    return (
                        <input
                            type="checkbox"
                            checked={row.getIsSelected()}
                            disabled={!row.getCanSelect()}
                            onChange={row.getToggleSelectedHandler()}
                            className="dtp-checkbox size-4 cursor-pointer"
                        />
                    );
                },
                enableSorting: false,
                enableGrouping: false,
                enableColumnFilter: false,
                enableResizing: false,
                meta: {
                    align: 'center',
                    isSelectColumn: true,
                },
            };
            return [selectionColumn, ...dataColumns];
        }

        return dataColumns;
    }, [effectiveData, excludeColumns, columnLabels, rowSelectionEnabled, visibleColumns, valueMappers, cellTemplate, grupCellTemplate, headerTemplate, aggregate, groupingEnabled, sortingEnabled, columnFilterEnabled, columnHeaderFilterEnabled, columnResizingEnabled, tableSettings.columnLabels, tableSettings.columnAggregates, tableSettings.numberFormat, tableSettings.columnNumberFormats]);

    // Tablo Ayarlari'ndaki kolon basliklari verilen TanStack kolonlarina da uygulanir
    const labeledProvidedColumns = useMemo(() => {
        const labels = tableSettings.columnLabels;
        if (!providedColumns || !labels || Object.keys(labels).length === 0) return providedColumns;
        return providedColumns.map((column) => {
            const id = column.id ?? (column as { accessorKey?: string }).accessorKey;
            return id && labels[id] ? { ...column, header: labels[id] } : column;
        });
    }, [providedColumns, tableSettings.columnLabels]);
    const columns = labeledProvidedColumns ?? generatedColumns;
    // Secim kolonu haric veri kolonlari (Tablo Ayarlari kolon sirasi ve gorunurluk icin)
    const dataColumnIds = useMemo(
        () => columns
            .map((column) => column.id ?? (column as { accessorKey?: string }).accessorKey)
            .filter((id): id is string => typeof id === "string" && !isSelectColumnId(id)),
        [columns],
    );
    const columnOrderState = useMemo(
        () => (tableSettings.columnOrder?.length
            ? ["select", ...resolveColumnOrder(tableSettings.columnOrder, dataColumnIds)]
            : []),
        [tableSettings.columnOrder, dataColumnIds],
    );

    // Initial column visibility state - visibleColumns varsa sadece onları göster
    const initialColumnVisibility = useMemo<VisibilityState>(() => {
        if (!visibleColumns || visibleColumns.length === 0) return {};

        // Tüm kolonları gizli yap
        const visibility: VisibilityState = {};
        if (effectiveData.length > 0) {
            const firstRow = effectiveData[0];
            Object.keys(firstRow).forEach(key => {
                if (!excludeColumns.includes(key as keyof T)) {
                    visibility[key] = false;
                }
            });
        }

        // Sadece visibleColumns'dakileri göster
        visibleColumns.forEach(col => {
            visibility[String(col)] = true;
        });

        return visibility;
    }, [effectiveData, visibleColumns, excludeColumns]);

    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(initialColumnVisibility);

    // ref ile initialColumnVisibility'nin ilk değerini saklayalım
    const lastInitialVisibilityRef = useRef<string>('');
    // Onceki grouping listesi: hangi kolonlarin gruplamadan cikarildigini tespit etmek icin
    const previousGroupingRef = useRef<string[]>(grouping);

    // Veri/visibleColumns/grouping değiştiğinde kolon görünürlüğünü senkronize et
    // ANCAK kullanıcı manuel değişiklik yaptıysa korumalıyız
    useEffect(() => {
        // initialColumnVisibility'nin serialize edilmiş halini kontrol et
        const currentInitialSerialized = JSON.stringify(initialColumnVisibility);

        // Eğer initialColumnVisibility gerçekten değiştiyse (yeni data geldi, visibleColumns değişti)
        // o zaman senkronize et, aksi halde kullanıcı değişikliklerini koru
        const shouldReset = lastInitialVisibilityRef.current !== currentInitialSerialized;

        if (shouldReset) {
            lastInitialVisibilityRef.current = currentInitialSerialized;

            setColumnVisibility(prev => {
                const newVisibility: VisibilityState = {};

                if (Object.keys(initialColumnVisibility).length > 0) {
                    Object.assign(newVisibility, initialColumnVisibility);
                } else if (effectiveData.length > 0) {
                    const firstRow = effectiveData[0];
                    Object.keys(firstRow).forEach((key) => {
                        if (!excludeColumns.includes(key as keyof T)) {
                            newVisibility[key] = true;
                        }
                    });
                }

                // Gruplanan kolonları gizle
                grouping.forEach(groupedColumn => {
                    newVisibility[groupedColumn] = false;
                });

                // Tablo Ayarlari'nda gizlenen kolonlar
                tableSettingsRef.current.hiddenColumns?.forEach((column) => {
                    if (column in newVisibility) newVisibility[column] = false;
                });

                // Sadece gerçekten değişiklik varsa güncelle
                const allKeys = new Set([...Object.keys(prev), ...Object.keys(newVisibility)]);
                const hasChanged = Array.from(allKeys).some((key) => newVisibility[key] !== prev[key]);
                return hasChanged ? newVisibility : prev;
            });
        } else {
            // Sadece grouping değişikliklerini uygula, diğer visibility ayarlarını koru
            const previousGrouping = previousGroupingRef.current;
            const newlyGrouped = grouping.filter((col) => !previousGrouping.includes(col));
            const newlyUngrouped = previousGrouping.filter((col) => !grouping.includes(col));

            if (newlyGrouped.length > 0 || newlyUngrouped.length > 0) {
                setColumnVisibility(prev => {
                    const newVisibility = { ...prev };

                    // Yeni gruplanan kolonları gizle
                    newlyGrouped.forEach(groupedColumn => {
                        newVisibility[groupedColumn] = false;
                    });

                    // Gruplamadan çıkarılan kolonları tekrar göster
                    newlyUngrouped.forEach(groupedColumn => {
                        newVisibility[groupedColumn] = true;
                    });

                    return newVisibility;
                });
            }
        }

        previousGroupingRef.current = grouping;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialColumnVisibility, grouping]);

    // Ayarlardaki gizli kolonlar disaridan (Alan Secici, Yapilandirma, kontrollu prop) degisince uygula
    const hiddenColumnsKey = JSON.stringify(tableSettings.hiddenColumns ?? []);
    const appliedHiddenColumnsKeyRef = useRef(hiddenColumnsKey);
    useEffect(() => {
        if (appliedHiddenColumnsKeyRef.current === hiddenColumnsKey) return;
        appliedHiddenColumnsKeyRef.current = hiddenColumnsKey;
        const hidden = new Set(tableSettings.hiddenColumns ?? []);
        setColumnVisibility((prev) => {
            const next = { ...prev };
            dataColumnIds.forEach((column) => {
                if (!grouping.includes(column)) next[column] = !hidden.has(column);
            });
            return next;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hiddenColumnsKey]);

    // Ayarlardaki gruplama disaridan (Yapilandirma, kontrollu prop) degisince tabloya uygula
    const settingsGroupingKey = JSON.stringify(tableSettings.grouping ?? []);
    const appliedGroupingKeyRef = useRef(settingsGroupingKey);
    useEffect(() => {
        if (appliedGroupingKeyRef.current === settingsGroupingKey) return;
        appliedGroupingKeyRef.current = settingsGroupingKey;
        if (!groupingEnabled) return;
        const known = new Set(dataColumnIds);
        // Kolonlar henuz bilinmiyorsa (uzak veri yukleniyor) filtrelenmez
        const next = (tableSettings.grouping ?? []).filter((column) => known.size === 0 || known.has(column));
        setGrouping((previous) => (JSON.stringify(previous) === JSON.stringify(next) ? previous : next));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [settingsGroupingKey]);

    // Toolbar'daki gruplama (surukle-birak, menu, kaldirma) ayarlara yazilir
    const isFirstGroupingSyncRef = useRef(true);
    useEffect(() => {
        if (isFirstGroupingSyncRef.current) {
            isFirstGroupingSyncRef.current = false;
            return;
        }
        if (!settingsActive) return;
        const key = JSON.stringify(grouping);
        if (key === appliedGroupingKeyRef.current) return;
        appliedGroupingKeyRef.current = key;
        const { grouping: _previous, ...rest } = tableSettingsRef.current;
        updateTableSettings(grouping.length > 0 ? { ...rest, grouping: [...grouping] } : rest);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [grouping]);

    // Toolbar kolon secicisi de ayni gorunurlugu kullanir; ayarlardaki gizli kolon listesi guncel tutulur
    const handleColumnVisibilityChange: OnChangeFn<VisibilityState> = (updaterOrValue) => {
        const next = typeof updaterOrValue === "function" ? updaterOrValue(columnVisibility) : updaterOrValue;
        setColumnVisibility(next);
        if (!settingsActive) return;
        const hiddenColumns = dataColumnIds.filter((column) => next[column] === false && !grouping.includes(column));
        const key = JSON.stringify(hiddenColumns);
        if (key === hiddenColumnsKey) return;
        appliedHiddenColumnsKeyRef.current = key;
        const { hiddenColumns: _previous, ...rest } = tableSettings;
        updateTableSettings(hiddenColumns.length > 0 ? { ...rest, hiddenColumns } : rest);
    };

    const discoveredSearchExpr = useMemo(
        () => columns
            .map(getColumnSelector)
            .filter((selector): selector is string => Boolean(selector) && selector !== "select"),
        [columns],
    );
    const searchExprRef = useRef<string[]>(discoveredSearchExpr);
    if (discoveredSearchExpr.length > 0) {
        searchExprRef.current = discoveredSearchExpr;
    }
    const searchExpr = discoveredSearchExpr.length > 0
        ? discoveredSearchExpr
        : searchExprRef.current;
    const loadOptions = useMemo<DataTableLoadOptions>(
        () => buildDataTableLoadOptions({
            columnFilters,
            sorting,
            pagination,
            globalFilter: deferredGlobalFilter,
            grouping,
            searchExpr,
            remoteOperations: resolvedRemoteOperations,
        }),
        [
            columnFilters,
            sorting,
            pagination,
            deferredGlobalFilter,
            grouping,
            searchExpr,
            resolvedRemoteOperations,
        ],
    );
    const loadOptionsKey = JSON.stringify(loadOptions);
    const remoteDebounceKey = JSON.stringify({
        filter: loadOptions.filter,
        searchExpr: loadOptions.searchExpr,
        searchOperation: loadOptions.searchOperation,
        searchValue: loadOptions.searchValue,
    });
    const remoteGroupCacheKey = isRemoteGrouping
        ? JSON.stringify({
            columnFilters,
            globalFilter: deferredGlobalFilter,
            grouping,
            sorting,
        })
        : "";

    const clearRemoteGroupCache = useCallback(() => {
        if (!isRemoteGrouping) {
            return;
        }

        remoteGroupGenerationRef.current += 1;
        remoteGroupControllersRef.current.forEach((controller) => controller.abort());
        remoteGroupControllersRef.current.clear();
        setRemoteGroups([]);
        setRemoteGroupLoadingKeys(new Set());
        setRemoteGroupLoadMetadata({});
        setExpanded(expandRemoteGroupsRef.current ? true : {});
    }, [isRemoteGrouping]);

    const executeRemoteLoad = useCallback(async (
        options: DataTableLoadOptions,
        refreshing = false,
    ): Promise<void> => {
        if (!dataSource) {
            return;
        }

        remoteAbortControllerRef.current?.abort();
        const controller = new AbortController();
        remoteAbortControllerRef.current = controller;
        const requestId = ++remoteRequestIdRef.current;
        clearRemoteGroupCache();
        setIsRemoteLoading(!refreshing);
        setIsRemoteRefreshing(refreshing);

        try {
            const result = await dataSource.load(options, {
                signal: controller.signal,
            });

            if (requestId !== remoteRequestIdRef.current || controller.signal.aborted) {
                return;
            }

            const containsGroupItems = result.data.some(isDataTableGroupItem);
            const expectsGroups = options.group !== undefined;
            if (containsGroupItems || (expectsGroups && result.data.length === 0)) {
                setRemoteGroups(result.data as DataTableGroupItem<T>[]);
                setRemoteRows([]);
            } else {
                setRemoteGroups([]);
                setRemoteRows(result.data as T[]);
            }
            setRemoteTotalCount(
                result.totalCount
                ?? (containsGroupItems ? undefined : result.data.length),
            );
            setRemoteGroupCount(
                result.groupCount
                ?? (containsGroupItems ? result.data.length : undefined),
            );
            setRemoteSummary(result.summary);
        } catch (error) {
            if (!isAbortError(error) && requestId === remoteRequestIdRef.current) {
                notify("error", "Veriler yüklenirken bir hata oluştu.", onNotify);
            }
        } finally {
            if (requestId === remoteRequestIdRef.current) {
                setIsRemoteLoading(false);
                setIsRemoteRefreshing(false);
            }
        }
    }, [clearRemoteGroupCache, dataSource, onNotify]);

    useEffect(() => {
        if (!dataSource) {
            remoteAbortControllerRef.current?.abort();
            remoteGroupGenerationRef.current += 1;
            remoteGroupControllersRef.current.forEach(
                (controller) => controller.abort(),
            );
            remoteGroupControllersRef.current.clear();
            setRemoteGroupLoadingKeys(new Set());
            setIsRemoteLoading(false);
            setIsRemoteRefreshing(false);
            return;
        }

        remoteAbortControllerRef.current?.abort();
        const previousDebounceKey = remoteDebounceKeyRef.current;
        remoteDebounceKeyRef.current = remoteDebounceKey;
        const shouldDebounce = previousDebounceKey !== undefined
            && previousDebounceKey !== remoteDebounceKey;
        const timeoutId = globalThis.setTimeout(
            () => void executeRemoteLoad(loadOptions),
            shouldDebounce ? Math.max(0, loadDebounceMs) : 0,
        );

        return () => {
            globalThis.clearTimeout(timeoutId);
            remoteAbortControllerRef.current?.abort();
        };
        // loadOptionsKey, yukleme seceneklerindeki yapisal degisiklikleri izler.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        dataSource,
        executeRemoteLoad,
        loadDebounceMs,
        loadOptionsKey,
        remoteDebounceKey,
        remoteGroupCacheKey,
    ]);

    const reloadRemoteData = useCallback(
        () => executeRemoteLoad(loadOptions, true),
        [executeRemoteLoad, loadOptions],
    );

    useImperativeHandle(ref, () => ({
        reload: reloadRemoteData,
    }), [reloadRemoteData]);

    const handleRefresh = useCallback(async () => {
        if (dataSource) {
            await reloadRemoteData();
        }
        onRefresh?.();
    }, [dataSource, onRefresh, reloadRemoteData]);

    const loadRemoteGroup = useCallback(async (path: unknown[]): Promise<void> => {
        if (!dataSource || !isRemoteGrouping) {
            return;
        }

        const pathKey = remoteGroupPathKey(path);
        const metadata = remoteGroupView.metadata.get(pathKey);
        if (metadata?.loaded || remoteGroupControllersRef.current.has(pathKey)) {
            return;
        }

        const controller = new AbortController();
        const generation = remoteGroupGenerationRef.current;
        remoteGroupControllersRef.current.set(pathKey, controller);
        setRemoteGroupLoadingKeys((current) => {
            const next = new Set(current);
            next.add(pathKey);
            return next;
        });

        try {
            let result = await dataSource.load({
                ...loadOptions,
                groupPath: path,
                skip: 0,
                take: pagination.pageSize,
                requireGroupCount: true,
            }, {
                signal: controller.signal,
            });

            if (
                controller.signal.aborted
                || generation !== remoteGroupGenerationRef.current
                || remoteGroupControllersRef.current.get(pathKey) !== controller
            ) {
                return;
            }

            const collectedItems = [...result.data];
            const containsNestedGroups = collectedItems.some(isDataTableGroupItem);
            const expectedItemCount = containsNestedGroups
                ? result.groupCount
                : result.totalCount;

            while (
                typeof expectedItemCount === "number"
                && collectedItems.length < expectedItemCount
            ) {
                const nextResult = await dataSource.load({
                    ...loadOptions,
                    groupPath: path,
                    skip: collectedItems.length,
                    take: pagination.pageSize,
                    requireGroupCount: true,
                }, {
                    signal: controller.signal,
                });

                if (
                    controller.signal.aborted
                    || generation !== remoteGroupGenerationRef.current
                    || remoteGroupControllersRef.current.get(pathKey) !== controller
                ) {
                    return;
                }
                if (nextResult.data.length === 0) {
                    break;
                }

                collectedItems.push(...nextResult.data);
                result = {
                    ...result,
                    ...nextResult,
                    data: containsNestedGroups
                        ? collectedItems as DataTableGroupItem<T>[]
                        : collectedItems as T[],
                };
            }

            setRemoteGroups((current) => replaceRemoteGroupItems(
                current,
                path,
                containsNestedGroups
                    ? collectedItems as DataTableGroupItem<T>[]
                    : collectedItems as T[],
                result.summary,
            ));
            setRemoteGroupLoadMetadata((current) => ({
                ...current,
                [pathKey]: {
                    totalCount: result.totalCount,
                    groupCount: result.groupCount,
                    summary: result.summary,
                    userData: result.userData,
                },
            }));
        } catch (error) {
            if (!isAbortError(error) && generation === remoteGroupGenerationRef.current) {
                notify("error", "Grup verileri yüklenirken bir hata oluştu.", onNotify);
            }
        } finally {
            if (remoteGroupControllersRef.current.get(pathKey) === controller) {
                remoteGroupControllersRef.current.delete(pathKey);
                setRemoteGroupLoadingKeys((current) => {
                    const next = new Set(current);
                    next.delete(pathKey);
                    return next;
                });
            }
        }
    }, [
        dataSource,
        isRemoteGrouping,
        loadOptions,
        onNotify,
        pagination.pageSize,
        remoteGroupView.metadata,
    ]);

    const memoizedData = effectiveData;
    const hasData = memoizedData.length > 0;

    const table = useReactTable({
        data: memoizedData,
        columns,
        state: {
            sorting,
            columnFilters,
            globalFilter: searchEnabled ? deferredGlobalFilter : "",
            columnVisibility,
            columnOrder: columnOrderState,
            grouping: groupingEnabled ? grouping : EMPTY_GROUPING,
            expanded,
            pagination,
            rowSelection,
            columnSizing,
        },
        filterFns: {
            fuzzy: fuzzyFilter,
        },
        aggregationFns: {
            sum: sumAggregationFn,
            avg: avgAggregationFn,
            count: countAggregationFn,
            min: minAggregationFn,
            max: maxAggregationFn,
        },
        onSortingChange: handleSortingChange,
        getSortedRowModel: isManualSorting ? undefined : getSortedRowModel(),
        onColumnFiltersChange: handleColumnFiltersChange,
        getFacetedRowModel: getFacetedRowModel(),
        getFacetedUniqueValues: getFacetedUniqueValues(),
        onGlobalFilterChange: handleGlobalFilterChange,
        getFilteredRowModel: isManualFiltering ? undefined : getFilteredRowModel(),
        globalFilterFn: fuzzyFilter,
        onColumnVisibilityChange: handleColumnVisibilityChange,
        onGroupingChange: groupingEnabled ? setGrouping : undefined,
        getGroupedRowModel: getGroupedRowModel(),
        onExpandedChange: setExpanded,
        getExpandedRowModel: getExpandedRowModel(),
        onPaginationChange: handlePaginationChange,
        getPaginationRowModel: isManualPagination ? undefined : getPaginationRowModel(),
        onRowSelectionChange: handleRowSelectionChange,
        enableRowSelection: rowSelectionEnabled
            ? (row) => !isRemoteGroupPlaceholder(row.original)
            : false,
        enableSorting: sortingEnabled,
        enableGrouping: groupingEnabled,
        enableGlobalFilter: searchEnabled,
        enableFilters: columnFilterEnabled || columnHeaderFilterEnabled,
        enableColumnResizing: columnResizingEnabled,
        columnResizeMode: "onChange",
        onColumnSizingChange: handleColumnSizingChange,
        defaultColumn: {
            minSize: MIN_COL_SIZE,
            maxSize: MAX_COL_SIZE,
        },
        manualFiltering: isManualFiltering,
        manualPagination: isManualPagination,
        manualSorting: isManualSorting,
        manualGrouping: false,
        autoResetPageIndex: false,
        rowCount: isManualPagination ? effectivePageRowCount : undefined,
        getRowId: effectiveGetRowId,
        getCoreRowModel: getCoreRowModel(),
        meta: {
            valueMappers,
        },
    });

    const getRemoteGroupPath = useCallback((row: Row<T>): unknown[] => {
        const path: unknown[] = [];
        let currentRow: Row<T> | undefined = row;

        while (currentRow) {
            if (
                currentRow.getIsGrouped()
                && !isRemoteGroupSentinel(currentRow.groupingValue)
            ) {
                path.unshift(currentRow.groupingValue);
            }
            currentRow = currentRow.parentId
                ? table.getRow(currentRow.parentId)
                : undefined;
        }

        return path;
    }, [table]);

    const handleGroupExpandedToggle = useCallback((row: Row<T>) => {
        const shouldExpand = !row.getIsExpanded();
        row.toggleExpanded(shouldExpand);

        if (!shouldExpand || !isRemoteGrouping || remoteGroups.length === 0) {
            return;
        }

        const path = getRemoteGroupPath(row);
        if (path.length > 0) {
            void loadRemoteGroup(path);
        }
    }, [
        getRemoteGroupPath,
        isRemoteGrouping,
        loadRemoteGroup,
        remoteGroups.length,
    ]);

    useEffect(() => {
        if (!isRemoteGrouping || remoteGroups.length === 0) {
            return;
        }

        const loadExpandedGroups = (rows: Row<T>[]) => {
            rows.forEach((row) => {
                if (!row.getIsGrouped() || !row.getIsExpanded()) {
                    return;
                }

                const path = getRemoteGroupPath(row);
                const pathKey = remoteGroupPathKey(path);
                const metadata = remoteGroupView.metadata.get(pathKey);
                if (path.length > 0 && metadata && !metadata.loaded) {
                    void loadRemoteGroup(path);
                }

                loadExpandedGroups(row.subRows);
            });
        };

        loadExpandedGroups(table.getRowModel().rows);
    }, [
        expanded,
        getRemoteGroupPath,
        isRemoteGrouping,
        loadRemoteGroup,
        remoteGroupView.metadata,
        remoteGroups,
        table,
    ]);

    const selectedRecordCount = useMemo(
        () => Object.values(rowSelection).filter(Boolean).length,
        [rowSelection]
    );
    const totalRecordCount = isManualPagination
        ? effectiveTotalRowCount ?? 0
        : table.getFilteredRowModel().flatRows.filter(
            (row) => !row.getIsGrouped()
                && !isRemoteGroupPlaceholder(row.original),
        ).length;

    // Grup kolonu pin: sadece gruplama varken yatay scrollda solda sabit kalsin
    const stickyEnabled = isGroupColumnSticky && grouping.length > 0;
    const visibleLeafColumns = reorderPinnedColumns(
        table.getVisibleLeafColumns(),
        (column) => column.id,
        pinnedLeftColumn,
        pinnedRightColumn,
    );
    const visibleLeafCount = visibleLeafColumns.length;
    const visibleLeafColumnKey = visibleLeafColumns.map((column) => column.id).join("|");
    /** Genel Toplam satiri: yalnizca footer ozetleri (grup ozetlerinden bagimsiz). */
    const hasFooterAggregateColumns = visibleLeafColumns.some(
        (column) => Boolean(tableSettings.columnFooterAggregates?.[column.id]),
    );
    const useSizedColumns = columnResizingEnabled || !fitColumnsEnabled;
    const getCellStickyKind = (columnIndex: number, columnId: string): StickyCellKind =>
        resolveStickyKind(
            columnIndex,
            columnId,
            rowSelectionEnabled,
            stickyEnabled,
            pinnedLeftColumn,
            pinnedRightColumn,
        );

    const closeHeaderContextMenu = useCallback(() => setHeaderContextMenu(null), []);

    const handleHeaderContextMenu = (event: ReactMouseEvent, columnId: string) => {
        if (isSelectColumnId(columnId)) {
            return;
        }
        event.preventDefault();
        setHeaderContextMenu({ columnId, x: event.clientX, y: event.clientY });
    };

    const handleHideColumnFromMenu = () => {
        if (headerContextMenu && columnPickerEnabled) {
            table.getColumn(headerContextMenu.columnId)?.toggleVisibility(false);
        }
        closeHeaderContextMenu();
    };

    const handleGroupColumnFromMenu = () => {
        if (headerContextMenu && groupingEnabled && !grouping.includes(headerContextMenu.columnId)) {
            setGrouping([...grouping, headerContextMenu.columnId]);
        }
        closeHeaderContextMenu();
    };

    const handlePinLeftFromMenu = () => {
        if (headerContextMenu) {
            const columnId = headerContextMenu.columnId;
            setPinnedLeftColumn((current) => (current === columnId ? null : columnId));
            setPinnedRightColumn((current) => (current === columnId ? null : current));
        }
        closeHeaderContextMenu();
    };

    const handlePinRightFromMenu = () => {
        if (headerContextMenu) {
            const columnId = headerContextMenu.columnId;
            setPinnedRightColumn((current) => (current === columnId ? null : columnId));
            setPinnedLeftColumn((current) => (current === columnId ? null : current));
        }
        closeHeaderContextMenu();
    };

    /** Kolon basligi sag tik: grup ozeti veya genel toplam ayri yazilir. */
    const patchColumnAggregateMap = (
        key: "columnAggregates" | "columnFooterAggregates",
        columnId: string,
        kind: DataTableColumnAggregate | null,
    ) => {
        const previous = tableSettingsRef.current[key] ?? {};
        const { [columnId]: _removed, ...rest } = previous;
        const nextMap = kind ? { ...rest, [columnId]: kind } : rest;
        const next: DataTableSettings = { ...tableSettingsRef.current };
        if (Object.keys(nextMap).length > 0) next[key] = nextMap;
        else delete next[key];
        updateTableSettings(next);
    };

    const handleGroupAggregateFromMenu = (kind: DataTableColumnAggregate | null) => {
        if (!headerContextMenu) return;
        patchColumnAggregateMap("columnAggregates", headerContextMenu.columnId, kind);
    };

    const handleFooterAggregateFromMenu = (kind: DataTableColumnAggregate | null) => {
        if (!headerContextMenu) return;
        patchColumnAggregateMap("columnFooterAggregates", headerContextMenu.columnId, kind);
    };

    const headerMenuColumnId = headerContextMenu?.columnId;
    const headerMenuGroupAggregate = headerMenuColumnId
        ? (tableSettings.columnAggregates?.[headerMenuColumnId]
            ?? (typeof aggregate?.[headerMenuColumnId as Extract<keyof T, string>] === "string"
                ? aggregate[headerMenuColumnId as Extract<keyof T, string>] as DataTableColumnAggregate
                : null)
            ?? null)
        : null;
    const headerMenuFooterAggregate = headerMenuColumnId
        ? (tableSettings.columnFooterAggregates?.[headerMenuColumnId] ?? null)
        : null;
    const headerMenuIsNumeric = headerMenuColumnId
        ? Boolean((table.getColumn(headerMenuColumnId)?.columnDef.meta as { isNumeric?: boolean } | undefined)?.isNumeric)
        : false;

    const closeRowMenu = useCallback(() => setRowMenu(null), []);

    const copyToClipboard = async (text: string, successMessage: string) => {
        try {
            await navigator.clipboard.writeText(text);
            notify("success", successMessage, onNotify);
        } catch {
            notify("error", "Panoya kopyalanamadı", onNotify);
        }
    };

    const handleRowContextMenu = (event: ReactMouseEvent<HTMLTableRowElement>, row: Row<T>) => {
        if (!rowContextMenu || isRemoteGroupPlaceholder(row.original)) {
            return;
        }
        const target = event.target as HTMLElement;
        // Etkilesimli ogelerde (input, link...) tarayicinin kendi menusu kalsin
        if (target.closest(ROW_INTERACTIVE_SELECTOR)) {
            return;
        }
        const cellColumnId = target.closest<HTMLElement>("[data-column-id]")?.dataset.columnId ?? null;
        const columnId = cellColumnId && !isSelectColumnId(cellColumnId) ? cellColumnId : null;
        const value = columnId ? row.getValue(columnId) : undefined;
        const displayValue = columnId ? getDisplayCellText(columnId, value) : "";
        const copyValue = (cellValue: unknown, id: string) =>
            cellValue === null || cellValue === undefined ? "" : getDisplayCellText(id, cellValue);
        const isSelected = row.getIsSelected();
        const canSelect = rowSelectionEnabled && row.getCanSelect();
        const selectedRows = rowSelectionEnabled
            ? table
                .getSelectedRowModel()
                .flatRows
                .filter((selectedRow) => !selectedRow.getIsGrouped()
                    && !isRemoteGroupPlaceholder(selectedRow.original))
                .map((selectedRow) => selectedRow.original)
            : [];

        const defaultItems: DataTableContextMenuItem[] = [
            {
                key: "copy-cell",
                label: "Hücreyi kopyala",
                icon: <ClipboardDocumentIcon />,
                disabled: !columnId,
                onSelect: () => {
                    if (columnId) void copyToClipboard(copyValue(value, columnId), "Hücre panoya kopyalandı");
                },
            },
            {
                key: "copy-row",
                label: "Satırı kopyala",
                icon: <DocumentDuplicateIcon />,
                onSelect: () => {
                    const text = reorderPinnedColumns(
                        row.getVisibleCells(),
                        (cell) => cell.column.id,
                        pinnedLeftColumn,
                        pinnedRightColumn,
                    )
                        .filter((cell) => !isSelectColumnId(cell.column.id))
                        .map((cell) => copyValue(cell.getValue(), cell.column.id))
                        .join("\t");
                    void copyToClipboard(text, "Satır panoya kopyalandı");
                },
            },
            ...(canSelect
                ? [
                    { type: "separator" as const, key: "selection-separator" },
                    {
                        key: "toggle-selection",
                        label: isSelected ? "Seçimi kaldır" : "Seç",
                        icon: <CheckCircleIcon />,
                        onSelect: () => row.toggleSelected(!isSelected),
                    },
                ]
                : []),
        ];

        const items = rowContextMenu === true
            ? defaultItems
            : rowContextMenu({
                row: row.original,
                index: row.index,
                columnId,
                value,
                displayValue,
                selectedRows,
                isSelected,
                defaultItems,
                event,
            });
        if (!items || items.length === 0) {
            return;
        }
        event.preventDefault();
        setRowMenu({ x: event.clientX, y: event.clientY, items });
    };
    const columnTemplate = (() => {
        if (useSizedColumns) {
            return visibleLeafColumns.map((column) => {
                if (isSelectColumnId(column.id)) {
                    return `${SELECT_COLUMN_WIDTH}px`;
                }
                if (fitColumnsEnabled && !columnSizingCustomized) {
                    // Olculer oran olarak kullanilir; grid tum genisligi bosluksuz doldurur
                    return `minmax(${MIN_COL_SIZE}px, ${column.getSize()}fr)`;
                }
                // Icerik olculeri en az genislik olarak korunur; tasan kisim yatay kaydirilir.
                // Kolonlar tablodan darsa kalan bosluk olculerle orantili dagitilir, sagda bos alan kalmaz.
                const size = column.getSize();
                return `minmax(${size}px, ${size}fr)`;
            }).join(" ");
        }
        const dataCount = rowSelectionEnabled
            ? Math.max(visibleLeafCount - 1, 1)
            : Math.max(visibleLeafCount, 1);
        const dataTracks = stickyEnabled
            ? `minmax(14rem, 1fr)${dataCount > 1 ? ` repeat(${dataCount - 1}, minmax(0, 1fr))` : ""}`
            : `repeat(${dataCount}, minmax(0, 1fr))`;
        return rowSelectionEnabled ? `48px ${dataTracks}` : dataTracks;
    })();
    const minimumRowWidth = visibleLeafColumns.reduce(
        (total, column) => total + (isSelectColumnId(column.id) ? SELECT_COLUMN_WIDTH : MIN_COL_SIZE),
        0,
    );
    const rowWidth = useSizedColumns
        ? fitColumnsEnabled && !columnSizingCustomized
            ? `max(100%, ${minimumRowWidth}px)`
            : `max(100%, ${table.getTotalSize()}px)`
        : "100%";
    const unifiedHorizontalScroll =
        useSizedColumns && !fitColumnsEnabled && viewSettings.stickyHeader;

    const handleTableBodyScroll = (event: UIEvent<HTMLTableSectionElement>) => {
        const scrollLeft = event.currentTarget.scrollLeft;
        const head = tableHeadRef.current;
        if (head) head.scrollLeft = scrollLeft;
        // Ayni tablodaki tfoot (yatay-birlesik mod degilse)
        const foot = tableFootRef.current;
        if (foot) foot.scrollLeft = scrollLeft;
    };

    /** Yatay-birlesik scroll: Genel Toplam seridini govde ile senkron kaydir */
    const handleHorizontalGridScroll = (event: UIEvent<HTMLDivElement>) => {
        const foot = tableFootRef.current;
        if (foot) foot.scrollLeft = event.currentTarget.scrollLeft;
    };

    // Frozen footer ile govde border hizasi: dikey scrollbar genisligini footer'a yaz
    useEffect(() => {
        const syncFooterGap = () => {
            const scroll = horizontalScrollRef.current;
            const foot = tableFootRef.current;
            if (!scroll || !foot) return;
            const gap = Math.max(0, scroll.offsetWidth - scroll.clientWidth);
            foot.style.setProperty("--dtp-footer-scrollbar-gap", `${gap}px`);
        };
        syncFooterGap();
        const scroll = horizontalScrollRef.current;
        if (!scroll || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(syncFooterGap);
        observer.observe(scroll);
        return () => observer.disconnect();
    }, [unifiedHorizontalScroll, hasFooterAggregateColumns, visibleLeafCount, hasData]);

    /** Genel Toplam satiri (tfoot veya frozen-footer icinde ortak). */
    const renderGrandTotalRow = () => {
        const totalRowFirstIndex = rowSelectionEnabled ? 1 : 0;
        const totalLeafRows = table
            .getFilteredRowModel()
            .flatRows
            .filter((row) => !row.getIsGrouped()
                && !isRemoteGroupPlaceholder(row.original));
        const totalCache = new Map<string, unknown>();
        const getColumnTotal = (columnId: string) => {
            if (totalCache.has(columnId)) return totalCache.get(columnId);
            const footerKind = tableSettings.columnFooterAggregates?.[columnId];
            const aggregationFn = resolveAggregationFn(footerKind);
            const total = footerKind
                && aggregationFn
                && !hideInGroupRow.includes(columnId)
                ? aggregationFn(columnId, totalLeafRows, [])
                : undefined;
            totalCache.set(columnId, total);
            return total;
        };
        const totalRowCondition = getSettingsRowStyle(getColumnTotal, "grandTotals");
        const totalRowLabelIndex =
            pinnedLeftColumn
            && visibleLeafColumns[totalRowFirstIndex]?.id === pinnedLeftColumn
                ? totalRowFirstIndex + 1
                : totalRowFirstIndex;

        return (
            <Tr className="dark:border-t-dark-400 border-t-2 border-gray-400 bg-primary-50 dark:bg-primary-900/20">
                {visibleLeafColumns.map((column, index) => {
                    const align = (column.columnDef.meta as { align?: string } | undefined)?.align || "left";
                    const isSelectColumn = isSelectColumnId(column.id);
                    const stickyKind = getCellStickyKind(index, column.id);
                    const stickyClassName = getStickyCellClassName(stickyKind, "total");
                    const columnTotal = isSelectColumn ? undefined : getColumnTotal(column.id);
                    const stickyStyle = {
                        ...getStickyCellStyle(
                            stickyKind,
                            rowSelectionEnabled,
                            isSelectColumn ? SELECT_COLUMN_STYLE : undefined,
                        ),
                        ...getSettingsCellStyle(column, "grandTotals", columnTotal ?? null, {
                            rowCondition: totalRowCondition,
                            conditions: columnTotal !== undefined && index !== totalRowLabelIndex,
                        }),
                    };

                    if (isSelectColumn) {
                        return (
                            <Td
                                key={column.id}
                                className={clsx(
                                    "border-r border-gray-300 dark:border-dark-500 last:border-r-0",
                                    SELECT_COLUMN_CELL_CLASS,
                                    stickyClassName,
                                )}
                                style={stickyStyle}
                            />
                        );
                    }

                    if (index === totalRowLabelIndex) {
                        return (
                            <Td
                                key={column.id}
                                className={clsx(
                                    "border-r border-gray-300 dark:border-dark-500 last:border-r-0",
                                    stickyClassName,
                                )}
                                style={stickyStyle}
                            >
                                <span className="font-bold text-primary-700 dark:text-primary-300">
                                    Genel Toplam
                                </span>
                            </Td>
                        );
                    }

                    if (hideInGroupRow.includes(column.id)) {
                        return (
                            <Td
                                key={column.id}
                                className={clsx(
                                    "border-r border-gray-300 dark:border-dark-500 last:border-r-0",
                                    stickyClassName,
                                )}
                                style={stickyStyle}
                            />
                        );
                    }

                    if (columnTotal !== undefined) {
                        const total = columnTotal;
                        const totalFormat = resolveColumnNumberFormat(tableSettings, column.id);
                        return (
                            <Td
                                key={column.id}
                                className={clsx(
                                    `border-r border-gray-300 dark:border-dark-500 last:border-r-0 ${align === "right" ? "text-right" : "text-left"}`,
                                    stickyClassName,
                                )}
                                style={stickyStyle}
                            >
                                <span className="font-bold text-primary-700 dark:text-primary-300">
                                    {typeof total === "number"
                                        ? totalFormat
                                            ? formatPivotNumber(total, totalFormat)
                                            : total.toLocaleString("tr-TR", { maximumFractionDigits: 2 })
                                        : String(total)}
                                </span>
                            </Td>
                        );
                    }

                    return (
                        <Td
                            key={column.id}
                            className={clsx(
                                "border-r border-gray-300 dark:border-dark-500 last:border-r-0",
                                stickyClassName,
                            )}
                            style={stickyStyle}
                        />
                    );
                })}
            </Tr>
        );
    };

    const getDisplayCellText = useCallback((columnId: string, value: unknown) => {
        const mapper = valueMappers?.[columnId];
        if (mapper && value !== null && value !== undefined) {
            const mapped = mapper[value as string | number];
            if (mapped != null) {
                return String(mapped);
            }
        }
        return formatCellValue(value);
    }, [valueMappers]);

    const buildAutoFitSizing = useCallback((): ColumnSizingState => {
        const leafRows = table
            .getFilteredRowModel()
            .flatRows
            .filter((row) => !row.getIsGrouped()
                && !isRemoteGroupPlaceholder(row.original))
            .slice(0, AUTOFIT_SAMPLE_LIMIT);
        const headerIconWidth =
            (sortingEnabled ? 24 : 0) +
            (columnHeaderFilterEnabled ? 28 : 0) +
            8;
        const filterMinWidth = columnFilterEnabled ? COLUMN_FILTER_MIN_WIDTH : 0;
        const next: ColumnSizingState = {};

        visibleLeafColumns.forEach((column) => {
            if (isSelectColumnId(column.id)) {
                next[column.id] = SELECT_COLUMN_WIDTH;
                return;
            }

            const headerLabel = typeof column.columnDef.header === "string"
                ? column.columnDef.header
                : column.id;
            const cellTexts = leafRows.map((row) =>
                getDisplayCellText(column.id, row.getValue(column.id)),
            );

            next[column.id] = measureColumnAutoFitWidth({
                headerLabel,
                cellTexts,
                minSize: MIN_COL_SIZE,
                maxSize: MAX_COL_SIZE,
                headerIconWidth,
                filterMinWidth,
            });
        });

        return next;
    }, [
        table,
        visibleLeafColumns,
        sortingEnabled,
        columnHeaderFilterEnabled,
        columnFilterEnabled,
        getDisplayCellText,
    ]);

    const handleAutoFitColumn = useCallback((columnId: string) => {
        if (isSelectColumnId(columnId)) {
            return;
        }
        const next = buildAutoFitSizing();
        setColumnSizingCustomized(true);
        setColumnSizing((current) => ({
            ...current,
            [columnId]: next[columnId] ?? MIN_COL_SIZE,
        }));
    }, [buildAutoFitSizing]);

    useEffect(() => {
        const needsMeasuredColumns = columnResizingEnabled || !fitColumnsEnabled;
        if (!needsMeasuredColumns) {
            setColumnSizing({});
            setColumnSizingCustomized(false);
            return;
        }
        if (columnSizingCustomized || !visibleLeafColumnKey) {
            return;
        }

        const applyAutoFit = () => {
            const next = buildAutoFitSizing();
            setColumnSizing((prev) => {
                const keys = Object.keys(next);
                if (
                    keys.length === Object.keys(prev).length &&
                    keys.every((key) => prev[key] === next[key])
                ) {
                    return prev;
                }
                return next;
            });
        };

        applyAutoFit();
        const frame = window.requestAnimationFrame(applyAutoFit);
        return () => window.cancelAnimationFrame(frame);
        // visibleLeafColumnKey kolon seti degisince yeniden olc
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        columnResizingEnabled,
        fitColumnsEnabled,
        columnSizingCustomized,
        visibleLeafColumnKey,
        effectiveData,
        deferredGlobalFilter,
        columnFilters,
        sortingEnabled,
        columnHeaderFilterEnabled,
        columnFilterEnabled,
    ]);

    const tableRows = table.getRowModel().rows.filter(
        (row) => !isRemoteGroupPlaceholder(row.original)
            && !(row.getIsGrouped() && isRemoteGroupSentinel(row.groupingValue)),
    );
    const virtualizationEnabled = viewSettings.virtualization && hasData;
    const estimatedRowHeight = viewSettings.rowDense ? DENSE_ROW_HEIGHT : DEFAULT_ROW_HEIGHT;
    const rowVirtualizer = useVirtualizer({
        count: virtualizationEnabled ? tableRows.length : 0,
        getScrollElement: () =>
            viewSettings.stickyHeader && !unifiedHorizontalScroll
                ? tableBodyRef.current
                : tableGridRef.current,
        estimateSize: () => estimatedRowHeight,
        overscan: VIRTUAL_OVERSCAN,
        getItemKey: (index) => tableRows[index]?.id ?? index,
    });
    const virtualItems = rowVirtualizer.getVirtualItems();
    // Tablo Ayarlari penceresindeki kolon listesi (guncel sirayla)
    const settingsColumns = useMemo(() => {
        if (!enableSettingsPanel) return [];
        const sample = effectiveData[0] as Record<string, unknown> | undefined;
        return resolveColumnOrder(tableSettings.columnOrder, dataColumnIds).map((id) => {
            const definition = (providedColumns ?? generatedColumns).find(
                (column) => (column.id ?? (column as { accessorKey?: string }).accessorKey) === id,
            );
            const header = definition?.header;
            const defaultLabel = providedColumns
                ? (typeof header === "string" ? header : columnLabels?.[id] || formatColumnHeader(id))
                : columnLabels?.[id] || formatColumnHeader(id);
            const meta = definition?.meta as { isNumeric?: boolean } | undefined;
            return {
                id,
                label: tableSettings.columnLabels?.[id] || defaultLabel,
                defaultLabel,
                isNumeric: meta?.isNumeric ?? isFiniteNumber(sample?.[id]),
                grouped: grouping.includes(id),
            };
        });
    }, [enableSettingsPanel, effectiveData, tableSettings.columnOrder, tableSettings.columnLabels, dataColumnIds, providedColumns, generatedColumns, columnLabels, grouping]);
    const hasTableSettings = Object.keys(tableSettings).length > 0;
    // Pencere guncel gruplamayi gosterir (defaultGrouping henuz ayarlara yazilmamis olabilir)
    const dialogSettings = useMemo(() => {
        if (JSON.stringify(tableSettings.grouping ?? []) === JSON.stringify(grouping)) return tableSettings;
        const { grouping: _previous, ...rest } = tableSettings;
        return grouping.length > 0 ? { ...rest, grouping: [...grouping] } : rest;
    }, [tableSettings, grouping]);
    const handleDataImport = (rows: Record<string, unknown>[]) => {
        setImportedData(rows as T[]);
        // Yeni veride olmayan kolonlara gore gruplama kalmasin
        const keys = new Set(Object.keys(rows[0] ?? {}));
        setGrouping((previous) => {
            const next = previous.filter((column) => keys.has(column));
            return next.length === previous.length ? previous : next;
        });
        onDataImport?.(rows);
    };

    // Tablo Ayarlari > Hucre Renkleri ve Kosullu Bicimlendirme
    const cellStylingActive = hasActiveTableConditions(tableSettings)
        || Boolean(tableSettings.cellStyles)
        || Boolean(tableSettings.columnCellStyles);
    // 2. renk icin veri satirlarinin sirasi; her grupta yeniden baslar
    const alternateRows = useMemo(() => {
        const parity = new Map<string, boolean>();
        if (!cellStylingActive) return parity;
        let position = 0;
        tableRows.forEach((row) => {
            if (row.getIsGrouped()) {
                position = 0;
                return;
            }
            parity.set(row.id, position % 2 === 1);
            position += 1;
        });
        return parity;
    }, [cellStylingActive, tableRows]);
    /** Hucre rengi < satir kosulu < hucre kosulu sirasiyla birlestirilir. */
    const getSettingsCellStyle = (
        column: { id: string; columnDef: { meta?: unknown } },
        kind: TableCellKind,
        value: unknown,
        options: { rowCondition?: CSSProperties; alternate?: boolean; conditions?: boolean } = {},
    ): CSSProperties | undefined => {
        if (!cellStylingActive) return undefined;
        if (isSelectColumnId(column.id)) return options.rowCondition;
        const isNumeric = (column.columnDef.meta as { isNumeric?: boolean } | undefined)?.isNumeric
            ?? typeof value === "number";
        const color = resolveTableCellColor(tableSettings, column.id, kind, options.alternate);
        const condition = options.conditions === false
            ? undefined
            : resolveTableConditionStyle(tableSettings.conditions, column.id, isNumeric, toNumberOrNull(value), kind);
        if (!color && !condition && !options.rowCondition) return undefined;
        return { ...color, ...options.rowCondition, ...condition };
    };
    const knownColumnIds = useMemo(() => new Set(dataColumnIds), [dataColumnIds]);
    // Tabloda olmayan kolona bagli kural (ör. yeni veri yuklendikten sonra) degersiz sayilir
    const getSettingsRowStyle = (getValue: (column: string) => unknown, kind: TableCellKind) =>
        cellStylingActive
            ? resolveTableRowConditionStyle(
                tableSettings.conditions,
                (column) => (knownColumnIds.has(column) ? getValue(column) : undefined),
                kind,
            )
            : undefined;

    const rowsToRender = virtualizationEnabled
        ? virtualItems
            .map((item) => tableRows[item.index])
            .filter((row): row is (typeof tableRows)[number] => Boolean(row))
        : tableRows;
    const virtualPadTop = virtualItems[0]?.start ?? 0;
    const lastVirtualItem = virtualItems[virtualItems.length - 1];
    const virtualPadBottom = lastVirtualItem
        ? Math.max(0, rowVirtualizer.getTotalSize() - lastVirtualItem.end)
        : 0;

    // Secilen satirlar degistiginde callback cagir (sadece veri satirlari)
    useEffect(() => {
        if (!rowSelectionEnabled || !onSelectionChangeRef.current) {
            return;
        }

        const selectedRows = table
            .getSelectedRowModel()
            .flatRows
            .filter((row) => !row.getIsGrouped()
                && !isRemoteGroupPlaceholder(row.original))
            .map((row) => row.original);

        onSelectionChangeRef.current(selectedRows);
    }, [rowSelection, rowSelectionEnabled, table]);

    const handleExport = useCallback(
        (format: "xlsx" | "json", scope: ExportScope, mode: ExportMode) => {
            if (scope === "selected" && selectedRecordCount === 0) {
                notify("error", "İndirmek için önce kayıt seçiniz", onNotify);
                return;
            }

            const exportRows = getExportableRows(table, scope);
            if (exportRows.length === 0) {
                notify("error", "İndirilecek veri bulunamadı", onNotify);
                return;
            }

            const options: ExportOptions = {
                scope,
                mode,
                valueMappers,
            };
            const modeSuffix = mode === "table" ? "tablo" : "ham";
            const filename = buildExportFilename(
                `${title ?? "tablo"}-${modeSuffix}`,
                format,
            );

            if (format === "xlsx") {
                exportTableToExcel(table, filename, options);
            } else {
                exportTableToJson(table, filename, options);
            }
        },
        [table, title, valueMappers, selectedRecordCount, onNotify],
    );

    const canShowQueryButton = type === "server" || Boolean(sqlQuery);

    const closeQueryTooltip = useCallback(() => {
        setQueryTooltip(null);
    }, []);

    useEffect(() => {
        if (!queryTooltip) {
            return;
        }

        const handlePointerDown = (event: MouseEvent) => {
            const target = event.target as Node;
            if (queryTooltipRef.current?.contains(target)) {
                return;
            }
            if (queryButtonRef.current?.contains(target)) {
                return;
            }
            closeQueryTooltip();
        };

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                closeQueryTooltip();
            }
        };

        const handleScroll = () => {
            closeQueryTooltip();
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleEscape);
        window.addEventListener("scroll", handleScroll, true);

        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleEscape);
            window.removeEventListener("scroll", handleScroll, true);
        };
    }, [closeQueryTooltip, queryTooltip]);

    const handleShowQuery = () => {
        if (queryTooltip) {
            closeQueryTooltip();
            return;
        }

        const rect = queryButtonRef.current?.getBoundingClientRect();
        const x = rect ? rect.right - 520 : window.innerWidth - 540;
        const y = rect ? rect.bottom + 8 : 100;
        setQueryTooltip({ x, y });
    };

    const handleCopyQuery = async () => {
        if (!sqlQuery?.trim()) {
            notify("warning", "Kopyalanacak sorgu bulunamadı", onNotify);
            return;
        }

        try {
            await navigator.clipboard.writeText(sqlQuery);
            notify("success", "Sorgu panoya kopyalandı", onNotify);
        } catch {
            notify("error", "Sorgu kopyalanamadı", onNotify);
        }
    };

    return (
        <div
            className={clsx(
                "dtp flex min-h-0 flex-1 flex-col",
                viewSettings.fullScreen
                    ? "fixed inset-0 z-[80] bg-white p-4 dark:bg-dark-900"
                    : "h-full",
                table.getState().columnSizingInfo.isResizingColumn && "dtp-resizing",
                className,
            )}
        >
            <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="flex flex-shrink-0 items-center gap-3 border-b border-gray-200 px-3 py-2 dark:border-dark-500">
                {title && viewSettings.showTitle ? (
                    <h3 className="dark:text-dark-100 truncate text-sm font-medium tracking-wide text-gray-700">
                        {title}
                    </h3>
                ) : null}

                {groupingEnabled ? (
                <div
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    className={clsx(
                        "flex-1 min-h-[40px] border-2 border-dashed rounded-lg p-2 transition-colors",
                        grouping.length > 0
                            ? "border-gray-300 dark:border-dark-500 bg-gray-50 dark:bg-dark-800"
                            : "border-gray-200 dark:border-dark-600 bg-gray-50 dark:bg-dark-800"
                    )}
                >
                    {grouping.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-xs text-gray-500 dark:text-gray-400">
                            Gruplamak için kolon başlıklarını buraya sürükleyin
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {grouping.map((columnId, index) => {
                                const column = table.getAllLeafColumns().find(c => c.id === columnId);
                                const headerText = column ? (typeof column.columnDef.header === 'string' ? column.columnDef.header : columnId) : columnId;
                                const isDragging = draggedGroupIndex === index;
                                const columnSorting = sorting.find((item) => item.id === columnId);
                                const sortDirection = columnSorting
                                    ? (columnSorting.desc ? "desc" : "asc")
                                    : null;
                                const SortIcon = sortDirection === "desc"
                                    ? BarsArrowDownIcon
                                    : sortDirection === "asc"
                                        ? BarsArrowUpIcon
                                        : Bars3Icon;
                                return (
                                    <div
                                        key={columnId}
                                        draggable
                                        onDragStart={(e) => handleGroupDragStart(e, index)}
                                        onDragOver={(e) => handleGroupDragOver(e, index)}
                                        onDragEnd={handleGroupDragEnd}
                                        className={clsx(
                                            "flex items-center gap-1.5 px-2 py-1 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-md text-sm font-medium cursor-move transition-all",
                                            isDragging && "opacity-50 scale-95"
                                        )}
                                        title="Grup sırasını değiştirmek için sürükle"
                                    >
                                        <span className="max-w-[12rem] truncate pl-1">{headerText}</span>
                                        {column && columnHeaderFilterEnabled ? (
                                            <span
                                                className="inline-flex"
                                                onMouseDown={(e) => e.stopPropagation()}
                                                onClick={(e) => e.stopPropagation()}
                                                draggable={false}
                                            >
                                                <FacetColumnFilter
                                                    column={column}
                                                    table={table}
                                                    valueMappers={valueMappers}
                                                />
                                            </span>
                                        ) : null}
                                        {sortingEnabled ? (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                toggleGroupingSort(columnId);
                                            }}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            className={clsx(
                                                "rounded p-0.5 transition-colors",
                                                sortDirection
                                                    ? "text-primary-700 dark:text-primary-200"
                                                    : "text-primary-500/70 hover:text-primary-900 dark:text-primary-400/70 dark:hover:text-primary-100"
                                            )}
                                            title={
                                                sortDirection === "desc"
                                                    ? "Azalan siralama"
                                                    : sortDirection === "asc"
                                                        ? "Artan siralama"
                                                        : "Sirala"
                                            }
                                            aria-label={`${headerText} sirala`}
                                        >
                                            <SortIcon className="size-4" />
                                        </button>
                                        ) : null}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeGrouping(columnId);
                                            }}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            className="hover:text-primary-900 dark:hover:text-primary-100 transition-colors p-0.5"
                                            title="Kaldır"
                                        >
                                            <XMarkIcon className="size-4" />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
                ) : (
                    <div className="flex-1" />
                )}

                <div className="flex gap-2">
                    {searchEnabled ? (
                    <CollapsibleSearch
                        placeholder="Ara..."
                        value={globalFilter ?? ""}
                        onChange={(e) => handleGlobalFilterChange(e.target.value)}
                    />
                    ) : null}
                    {columnPickerEnabled ? (
                    <TableColumnVisibility
                        table={table}
                        header="Kolonları Seç"
                        description="Tabloda görünecek kolonları seçin"
                    />
                    ) : null}
                    {groupingEnabled ? (
                    <Button
                        onClick={() => setIsGroupColumnSticky((prev) => !prev)}
                        variant="flat"
                        isIcon
                        className={clsx(
                            "size-8 rounded-full",
                            stickyEnabled && "bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300",
                        )}
                        title={
                            grouping.length === 0
                                ? "Grup kolonu sabitlemek için önce gruplama yapın"
                                : stickyEnabled
                                    ? "Grup kolonunu serbest bırak"
                                    : "Grup kolonunu sabitle"
                        }
                        disabled={grouping.length === 0}
                        aria-pressed={stickyEnabled}
                    >
                        <MapPinIcon className="size-4.5" />
                    </Button>
                    ) : null}
                    <Button
                        onClick={() => {
                            table.resetColumnFilters();
                            table.resetGlobalFilter();
                            handleSortingChange(defaultSorting);
                            setGrouping(defaultGrouping);
                            setExpanded({});
                            setIsGroupColumnSticky(true);
                        }}
                        variant="flat"
                        isIcon
                        className="size-8 rounded-full"
                        title="Filtreleri temizle"
                    >
                        <span className="relative block size-4.5" aria-hidden="true">
                            <FunnelIcon className="size-4.5" />
                            <XMarkIcon className="absolute -right-1 -top-1 size-2.5 rounded-full bg-white text-gray-700 ring-1 ring-white dark:bg-dark-700 dark:text-dark-100 dark:ring-dark-700" />
                        </span>
                    </Button>
                    {excelExportEnabled || jsonExportEnabled ? (
                        <ExportMenuButton
                            formats={[
                                ...(excelExportEnabled ? ["xlsx" as const] : []),
                                ...(jsonExportEnabled ? ["json" as const] : []),
                            ]}
                            titleText="İndir"
                            icon={<ArrowDownTrayIcon className="size-4.5" />}
                            hasData={hasData}
                            selectedRecordCount={selectedRecordCount}
                            onExport={(format, scope, mode) => handleExport(format, scope, mode)}
                        />
                    ) : null}
                    {canShowQueryButton ? (
                        <Button
                            ref={queryButtonRef}
                            onClick={handleShowQuery}
                            variant="flat"
                            isIcon
                            className="size-8 rounded-full"
                            title="Sorguyu göster"
                        >
                            <CommandLineIcon className="size-4.5" />
                        </Button>
                    ) : null}
                    {dataSource || onRefresh ? (
                        <Button
                            onClick={() => void handleRefresh()}
                            disabled={effectiveIsRefreshing || effectiveIsLoading}
                            variant="flat"
                            isIcon
                            className="size-8 rounded-full"
                            title="Yenile"
                            aria-label="Tabloyu yenile"
                        >
                            <ArrowPathIcon className={clsx("size-4.5", (effectiveIsRefreshing || effectiveIsLoading) && "animate-spin")} />
                        </Button>
                    ) : null}
                    {toolbarExtra}
                    {enableSettingsPanel ? (
                        <Button
                            onClick={() => setSettingsOpen(true)}
                            variant="flat"
                            isIcon
                            className="relative size-8 rounded-full"
                            title="Tablo ayarları"
                            aria-label="Tablo ayarları"
                        >
                            <AdjustmentsVerticalIcon className="size-4.5" />
                            {hasTableSettings ? (
                                <span className="bg-primary-600 absolute top-1 right-1 size-1.5 rounded-full" aria-hidden="true" />
                            ) : null}
                        </Button>
                    ) : null}
                    {enableTableViewMenu ? (
                    <TableViewMenu
                        settings={viewSettings}
                        onChange={handleViewSettingsChange}
                    />
                    ) : null}
                </div>
            </div>

                <div
                    ref={tableGridRef}
                    className={clsx(
                        "dtp-grid min-h-0 flex-1",
                        !viewSettings.stickyHeader && "dtp-grid-unfixed",
                        unifiedHorizontalScroll && "dtp-grid-horizontal",
                    )}
                    style={maxHeight && maxHeight !== "auto" ? { maxHeight } : undefined}
                >
                    <div
                        ref={unifiedHorizontalScroll ? horizontalScrollRef : undefined}
                        className={unifiedHorizontalScroll ? "dtp-grid-horizontal-scroll" : "contents"}
                        onScroll={unifiedHorizontalScroll ? handleHorizontalGridScroll : undefined}
                    >
                    <Table
                        hoverable
                        dense={viewSettings.rowDense}
                        bordered={viewSettings.columnBorders}
                        className={clsx(
                            "dtp-table-scroll w-full text-left rtl:text-right",
                            !viewSettings.stickyHeader && "dtp-table-unfixed",
                            useSizedColumns && "dtp-table-sized",
                        )}
                        style={{
                            "--dtp-col-template": columnTemplate,
                            "--dtp-row-width": rowWidth,
                        } as CSSProperties}
                    >
                        <THead ref={tableHeadRef}>
                            {table.getHeaderGroups().map((headerGroup) => (
                                <Tr key={headerGroup.id}>
                                    {reorderPinnedColumns(
                                        headerGroup.headers,
                                        (header) => header.column.id,
                                        pinnedLeftColumn,
                                        pinnedRightColumn,
                                    ).map((header, headerIndex) => {
                                        const align = (header.column.columnDef.meta as any)?.align || 'left';
                                        const isSelectColumn = isSelectColumnId(header.column.id);
                                        const stickyKind = getCellStickyKind(
                                            headerIndex,
                                            header.column.id,
                                        );
                                        return (
                                            <Th
                                                key={header.id}
                                                onContextMenu={(event) =>
                                                    handleHeaderContextMenu(event, header.column.id)
                                                }
                                                className={clsx(
                                                    "dark:bg-dark-800 dark:text-dark-100 bg-gray-200 font-normal text-gray-800 border-r border-gray-300 dark:border-dark-600 last:border-r-0",
                                                    isSelectColumn
                                                        ? "px-3 py-2.5 align-middle"
                                                        : "px-4 py-2.5 align-top",
                                                    align === 'right' ? 'text-right' : isSelectColumn ? 'text-center' : 'text-left',
                                                    isSelectColumn && SELECT_COLUMN_CELL_CLASS,
                                                    getStickyCellClassName(stickyKind, "header"),
                                                    columnResizingEnabled && "relative",
                                                )}
                                                style={getStickyCellStyle(
                                                    stickyKind,
                                                    rowSelectionEnabled,
                                                    {
                                                        ...(isSelectColumn ? SELECT_COLUMN_STYLE : {}),
                                                        ...(useSizedColumns && !viewSettings.stickyHeader
                                                            ? {
                                                                width: header.getSize(),
                                                                minWidth: header.getSize(),
                                                            }
                                                            : {}),
                                                    },
                                                )}
                                            >
                                                {isSelectColumn ? (
                                                    <div className="flex h-full min-h-7 items-center justify-center">
                                                        {header.isPlaceholder
                                                            ? null
                                                            : flexRender(
                                                                header.column.columnDef.header,
                                                                header.getContext(),
                                                            )}
                                                    </div>
                                                ) : (
                                                    <div className="flex min-w-0 w-full flex-col gap-0">
                                                        {sortingEnabled || groupingEnabled ? (
                                                            <HeaderSort
                                                                header={header}
                                                                table={table}
                                                                valueMappers={valueMappers}
                                                                enableSorting={sortingEnabled}
                                                                enableGrouping={groupingEnabled}
                                                                enableColumnHeaderFilter={columnHeaderFilterEnabled}
                                                            />
                                                        ) : header.isPlaceholder ? null : (
                                                            <div className="flex h-7 items-center gap-0.5">
                                                                <span className="min-w-0 flex-1 truncate text-sm">
                                                                    {flexRender(
                                                                        header.column.columnDef.header,
                                                                        header.getContext(),
                                                                    )}
                                                                </span>
                                                                {columnHeaderFilterEnabled ? (
                                                                    <FacetColumnFilter
                                                                        column={header.column}
                                                                        table={table}
                                                                        valueMappers={valueMappers}
                                                                    />
                                                                ) : null}
                                                            </div>
                                                        )}

                                                        {columnFilterEnabled ? (
                                                            <TextColumnFilter column={header.column} />
                                                        ) : null}
                                                    </div>
                                                )}
                                                {columnResizingEnabled ? (
                                                    <ColumnResizeHandle
                                                        header={header}
                                                        onAutoFit={handleAutoFitColumn}
                                                        onResizeStart={() => setColumnSizingCustomized(true)}
                                                    />
                                                ) : null}
                                            </Th>
                                        );
                                    })}
                                </Tr>
                            ))}
                        </THead>
                        <TBody
                            ref={tableBodyRef}
                            onScroll={
                                viewSettings.stickyHeader && !unifiedHorizontalScroll
                                    ? handleTableBodyScroll
                                    : undefined
                            }
                        >
                            {hasData ? (
                                <>
                                    {virtualizationEnabled ? <VirtualPad height={virtualPadTop} /> : null}
                                    {rowsToRender.map((row) => {
                                        const isGroupRow = row.getIsGrouped();
                                        if (
                                            isRemoteGroupPlaceholder(row.original)
                                            || (isGroupRow && isRemoteGroupSentinel(row.groupingValue))
                                        ) {
                                            return null;
                                        }
                                        const virtualRowStyle = virtualizationEnabled
                                            ? { height: estimatedRowHeight }
                                            : undefined;

                                        if (isGroupRow) {
                                            const groupingColumnId = row.groupingColumnId;
                                            const groupingValue = row.groupingValue;
                                            const remoteGroupPath = isRemoteGrouping
                                                ? getRemoteGroupPath(row)
                                                : [];
                                            const remoteGroupKey = remoteGroupPathKey(remoteGroupPath);
                                            const remoteMetadata: RemoteGroupMetadata | undefined =
                                                remoteGroupView.metadata.get(remoteGroupKey);
                                            const groupedLeafRowCount =
                                                remoteMetadata?.count ?? countDataRowsInGroup(row);
                                            const isRemoteGroupLoading =
                                                remoteGroupLoadingKeys.has(remoteGroupKey);
                                            const groupColumn = table.getAllLeafColumns().find(col => col.id === groupingColumnId);
                                            const groupColumnHeader = groupColumn ? (typeof groupColumn.columnDef.header === 'string' ? groupColumn.columnDef.header : groupingColumnId) : groupingColumnId;
                                            const groupDepth = row.depth;
                                            const paddingLeft = 15 + (groupDepth * 15);
                                            const groupRowCells = reorderPinnedColumns(
                                                row.getVisibleCells(),
                                                (cell) => cell.column.id,
                                                pinnedLeftColumn,
                                                pinnedRightColumn,
                                            );
                                            const groupRowCondition = getSettingsRowStyle((column) => row.getValue(column), "totals");
                                            const groupHeaderFirstIndex = rowSelectionEnabled ? 1 : 0;
                                            const groupHeaderIndex =
                                                pinnedLeftColumn
                                                && groupRowCells[groupHeaderFirstIndex]?.column.id === pinnedLeftColumn
                                                    ? groupHeaderFirstIndex + 1
                                                    : groupHeaderFirstIndex;

                                            return (
                                                <Tr
                                                    key={row.id}
                                                    className="dark:border-b-dark-500 border-y border-transparent border-b-gray-200 last:border-none bg-gray-50 dark:bg-dark-800"
                                                    style={virtualRowStyle}
                                                >
                                                    {groupRowCells.map((cell, index) => {
                                                        const isSelectColumn = cell.column.id === 'select';
                                                        const isGroupHeaderCell = index === groupHeaderIndex;
                                                        const stickyKind = getCellStickyKind(
                                                            index,
                                                            cell.column.id,
                                                        );
                                                        const stickyClassName = getStickyCellClassName(stickyKind, "group");
                                                        const isAggregatedCell = cell.getIsAggregated()
                                                            && !hideInGroupRow.includes(cell.column.id);
                                                        const settingsStyle = getSettingsCellStyle(
                                                            cell.column,
                                                            "totals",
                                                            isAggregatedCell ? cell.getValue() : null,
                                                            { rowCondition: groupRowCondition, conditions: isAggregatedCell },
                                                        );
                                                        const stickyStyle = {
                                                            ...getStickyCellStyle(
                                                                stickyKind,
                                                                rowSelectionEnabled,
                                                                isSelectColumn ? SELECT_COLUMN_STYLE : undefined,
                                                            ),
                                                            ...settingsStyle,
                                                        };

                                                        if (isSelectColumn) {
                                                            const leafRows = getSelectableLeafRows(row);
                                                            const selectedLeafCount = leafRows.filter((leaf) => leaf.getIsSelected()).length;
                                                            const isAllLeafSelected = leafRows.length > 0 && selectedLeafCount === leafRows.length;
                                                            const isSomeLeafSelected = selectedLeafCount > 0 && !isAllLeafSelected;

                                                            return (
                                                                <Td
                                                                    key={cell.id}
                                                                    className={clsx(
                                                                        "border-r border-gray-200 dark:border-dark-600 last:border-r-0 text-center",
                                                                        SELECT_COLUMN_CELL_CLASS,
                                                                        stickyClassName,
                                                                    )}
                                                                    style={stickyStyle}
                                                                >
                                                                    <IndeterminateCheckbox
                                                                        checked={isAllLeafSelected}
                                                                        indeterminate={isSomeLeafSelected}
                                                                        onClick={(e) => e.stopPropagation()}
                                                                        onChange={() => {
                                                                            const shouldSelect = !isAllLeafSelected;
                                                                            handleRowSelectionChange((prev) => {
                                                                                const next = { ...prev };
                                                                                leafRows.forEach((leaf) => {
                                                                                    if (shouldSelect) {
                                                                                        next[leaf.id] = true;
                                                                                    } else {
                                                                                        delete next[leaf.id];
                                                                                    }
                                                                                });
                                                                                return next;
                                                                            });
                                                                        }}
                                                                    />
                                                                </Td>
                                                            );
                                                        }

                                                        if (isGroupHeaderCell) {
                                                            const customGroupHeaderTemplate =
                                                                grupCellTemplate?.[
                                                                    cell.column.id as Extract<keyof T, string>
                                                                ];
                                                            return (
                                                                <Td
                                                                    key={cell.id}
                                                                    className={clsx(
                                                                        "border-r border-gray-200 dark:border-dark-600 last:border-r-0",
                                                                        stickyClassName,
                                                                    )}
                                                                    style={{
                                                                        ...getStickyCellStyle(
                                                                            stickyKind,
                                                                            rowSelectionEnabled,
                                                                            { paddingLeft: `${paddingLeft}px` },
                                                                        ),
                                                                        ...settingsStyle,
                                                                    }}
                                                                >
                                                                    {customGroupHeaderTemplate ? (
                                                                        <div className="flex items-center gap-2">
                                                                            {isRemoteGrouping ? (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleGroupExpandedToggle(row)}
                                                                                    className="hover:text-primary-600 transition-colors"
                                                                                    disabled={isRemoteGroupLoading}
                                                                                >
                                                                                    {isRemoteGroupLoading ? (
                                                                                        <ArrowPathIcon className="size-4 animate-spin" />
                                                                                    ) : row.getIsExpanded() ? (
                                                                                        <ChevronDownIcon className="size-4" />
                                                                                    ) : (
                                                                                        <ChevronRightIcon className="size-4" />
                                                                                    )}
                                                                                </button>
                                                                            ) : null}
                                                                            {customGroupHeaderTemplate(cell.getContext())}
                                                                            {isRemoteGroupLoading ? (
                                                                                <span className="text-sm text-gray-500">
                                                                                    Yükleniyor...
                                                                                </span>
                                                                            ) : null}
                                                                        </div>
                                                                    ) : (
                                                                        <div className="flex items-center gap-2">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleGroupExpandedToggle(row)}
                                                                                className="hover:text-primary-600 transition-colors"
                                                                                disabled={isRemoteGroupLoading}
                                                                            >
                                                                                {isRemoteGroupLoading ? (
                                                                                    <ArrowPathIcon className="size-4 animate-spin" />
                                                                                ) : row.getIsExpanded() ? (
                                                                                    <ChevronDownIcon className="size-4" />
                                                                                ) : (
                                                                                    <ChevronRightIcon className="size-4" />
                                                                                )}
                                                                            </button>
                                                                            <span className="font-semibold text-primary-600">
                                                                                <span className="text-gray-600 dark:text-gray-400 font-normal">{groupColumnHeader}:</span>{' '}
                                                                                {String(groupingValue)}{' '}
                                                                                <span className="text-gray-500 dark:text-gray-500">({groupedLeafRowCount})</span>
                                                                                {isRemoteGroupLoading ? (
                                                                                    <span className="ml-2 font-normal text-gray-500">
                                                                                        Yükleniyor...
                                                                                    </span>
                                                                                ) : null}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                </Td>
                                                            );
                                                        }

                                                        if (cell.getIsAggregated()) {
                                                            if (hideInGroupRow.includes(cell.column.id)) {
                                                                return (
                                                                    <Td
                                                                        key={cell.id}
                                                                        className={clsx(
                                                                            "border-r border-gray-200 dark:border-dark-600 last:border-r-0",
                                                                            stickyClassName,
                                                                        )}
                                                                        style={stickyStyle}
                                                                    />
                                                                );
                                                            }

                                                            // Grup ozeti ayri; yoksa bu hucrede ozet gosterme
                                                            const groupKind = tableSettings.columnAggregates?.[cell.column.id]
                                                                ?? (typeof aggregate?.[cell.column.id as Extract<keyof T, string>] === "string"
                                                                    ? aggregate[cell.column.id as Extract<keyof T, string>] as DataTableColumnAggregate
                                                                    : undefined);
                                                            if (!groupKind) {
                                                                return (
                                                                    <Td
                                                                        key={cell.id}
                                                                        className={clsx(
                                                                            "border-r border-gray-200 dark:border-dark-600 last:border-r-0",
                                                                            stickyClassName,
                                                                        )}
                                                                        style={stickyStyle}
                                                                    />
                                                                );
                                                            }

                                                            // Yaprak satirlardan elle hesapla (TanStack cache bazen undefined birakiyor)
                                                            const leafRows = row.getLeafRows().filter(
                                                                (leaf) => !leaf.getIsGrouped()
                                                                    && !isRemoteGroupPlaceholder(leaf.original),
                                                            );
                                                            const groupAggFn = resolveAggregationFn(groupKind);
                                                            const groupAggValue = groupAggFn
                                                                ? groupAggFn(cell.column.id, leafRows, row.subRows ?? [])
                                                                : null;
                                                            const groupNumberFormat = resolveColumnNumberFormat(
                                                                tableSettings,
                                                                cell.column.id,
                                                            );
                                                            const groupAlign =
                                                                (cell.column.columnDef.meta as { align?: string } | undefined)?.align
                                                                ?? "left";
                                                            const groupAlignClass = groupAlign === "right" ? "text-right" : "text-left";

                                                            return (
                                                                <Td
                                                                    key={cell.id}
                                                                    className={clsx(
                                                                        "border-r border-gray-200 dark:border-dark-600 last:border-r-0",
                                                                        stickyClassName,
                                                                    )}
                                                                    style={stickyStyle}
                                                                >
                                                                    {groupAggValue === null || groupAggValue === undefined ? null : (
                                                                        <div className={groupAlignClass}>
                                                                            <span className="font-semibold text-primary-600">
                                                                                {typeof groupAggValue === "number"
                                                                                    ? groupNumberFormat
                                                                                        ? formatPivotNumber(groupAggValue, groupNumberFormat)
                                                                                        : groupAggValue.toLocaleString("tr-TR", { maximumFractionDigits: 2 })
                                                                                    : String(groupAggValue)}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                </Td>
                                                            );
                                                        }

                                                        return (
                                                            <Td
                                                                key={cell.id}
                                                                className={clsx(
                                                                    "border-r border-gray-200 dark:border-dark-600 last:border-r-0",
                                                                    stickyClassName,
                                                                )}
                                                                style={stickyStyle}
                                                            />
                                                        );
                                                    })}
                                                </Tr>
                                            );
                                        }

                                        const customRowStyle = typeof rowStyle === "function"
                                            ? rowStyle(row.original, row.index)
                                            : rowStyle;
                                        const dataRowCondition = getSettingsRowStyle((column) => row.getValue(column), "cells");
                                        const alternateRow = alternateRows.get(row.id) ?? false;
                                        return (
                                            <Tr
                                                key={row.id}
                                                className={clsx(
                                                    "dark:border-b-dark-500 border-y border-transparent border-b-gray-200 last:border-none",
                                                    typeof rowClassName === "function"
                                                        ? rowClassName(row.original, row.index)
                                                        : rowClassName,
                                                )}
                                                style={customRowStyle ? { ...customRowStyle, ...virtualRowStyle } : virtualRowStyle}
                                                onDoubleClick={onRowDoubleClick
                                                    ? (event) => {
                                                        if ((event.target as HTMLElement).closest(ROW_INTERACTIVE_SELECTOR)) return;
                                                        onRowDoubleClick(row.original, event);
                                                    }
                                                    : undefined}
                                                onContextMenu={rowContextMenu
                                                    ? (event) => handleRowContextMenu(event, row)
                                                    : undefined}
                                            >
                                                {reorderPinnedColumns(
                                                    row.getVisibleCells(),
                                                    (cell) => cell.column.id,
                                                    pinnedLeftColumn,
                                                    pinnedRightColumn,
                                                ).map((cell, cellIndex) => {
                                                    const isSelectColumn = isSelectColumnId(cell.column.id);
                                                    const stickyKind = getCellStickyKind(
                                                        cellIndex,
                                                        cell.column.id,
                                                    );
                                                    return (
                                                        <Td
                                                            key={cell.id}
                                                            data-column-id={cell.column.id}
                                                            className={clsx(
                                                                "border-r border-gray-200 px-4 py-3 dark:border-dark-600 last:border-r-0",
                                                                isSelectColumn && SELECT_COLUMN_CELL_CLASS,
                                                                isSelectColumn && "px-3 text-center",
                                                                getStickyCellClassName(stickyKind, "body"),
                                                            )}
                                                            style={{
                                                                ...getStickyCellStyle(
                                                                    stickyKind,
                                                                    rowSelectionEnabled,
                                                                    isSelectColumn ? SELECT_COLUMN_STYLE : undefined,
                                                                ),
                                                                ...getSettingsCellStyle(cell.column, "cells", cell.getValue(), {
                                                                    rowCondition: dataRowCondition,
                                                                    alternate: alternateRow,
                                                                }),
                                                            }}
                                                        >
                                                            {cell.getIsGrouped() ? null : cell.getIsAggregated() ? (
                                                                flexRender(
                                                                    cell.column.columnDef.aggregatedCell ?? cell.column.columnDef.cell,
                                                                    cell.getContext(),
                                                                )
                                                            ) : cell.getIsPlaceholder() ? null : (
                                                                flexRender(
                                                                    cell.column.columnDef.cell,
                                                                    cell.getContext(),
                                                                )
                                                            )}
                                                        </Td>
                                                    );
                                                })}
                                            </Tr>
                                        );
                                    })}
                                    {virtualizationEnabled ? <VirtualPad height={virtualPadBottom} /> : null}
                                </>
                            ) : (
                                <Tr>
                                    <Td
                                        colSpan={Math.max(table.getVisibleLeafColumns().length, 1)}
                                        className="dtp-empty-cell h-full px-4 py-10 text-center text-gray-500 dark:text-gray-400"
                                    >
                                        {effectiveIsLoading ? loadingText : emptyMessage}
                                    </Td>
                                </Tr>
                            )}
                        </TBody>
                        {/* Klasik mod: tfoot tablonun flex cocugu, tbody scroll disinda altta */}
                        {!unifiedHorizontalScroll && hasData && hasFooterAggregateColumns ? (
                            <TFoot ref={tableFootRef}>{renderGrandTotalRow()}</TFoot>
                        ) : null}
                    </Table>
                    </div>
                    {/* Yatay-birlesik scroll: Genel Toplam scroll disinda sabit serit */}
                    {unifiedHorizontalScroll && hasData && hasFooterAggregateColumns ? (
                        <div className="dtp-frozen-footer" ref={tableFootRef}>
                            <Table
                                hoverable={false}
                                dense={viewSettings.rowDense}
                                bordered={viewSettings.columnBorders}
                                className={clsx(
                                    "dtp-table-scroll w-full text-left rtl:text-right",
                                    useSizedColumns && "dtp-table-sized",
                                )}
                                style={{
                                    "--dtp-col-template": columnTemplate,
                                    "--dtp-row-width": rowWidth,
                                } as CSSProperties}
                            >
                                <TFoot>{renderGrandTotalRow()}</TFoot>
                            </Table>
                        </div>
                    ) : null}
                </div>

                {((hasData && !isManualPagination) || isManualPagination) && (
                    <div className="relative flex-shrink-0">
                        {rowSelectionEnabled && selectedRecordCount > 0 && (
                            <div className="absolute inset-0 z-10 flex items-center justify-between gap-3 px-4 bg-primary-600/95 text-white backdrop-blur-[1px]">
                                <span className="text-sm font-medium">
                                    {totalRecordCount} {itemLabel} içinden {selectedRecordCount} kayıt seçildi
                                </span>
                                <div className="flex items-center gap-2">
                                    {onTransferSelected && (
                                        <PopoverButton
                                            title={title ?? "Seçileni aktar"}
                                            description={transferSelectedPopoverDescription ?? `${selectedRecordCount} seçili kayıt aktarılacak. Onaylıyor musunuz?`}
                                            disabled={isTransferSelectedDisabled}
                                            buttons={({ close }) => (
                                                <>
                                                    <Button
                                                        onClick={async () => {
                                                            await onTransferSelected();
                                                            close();
                                                        }}
                                                        color="primary"
                                                        className="px-3 py-1.5 text-sm"
                                                    >
                                                        Tamam
                                                    </Button>
                                                    <Button
                                                        onClick={() => close()}
                                                        variant="outlined"
                                                        color="error"
                                                        className="px-3 py-1.5 text-sm"
                                                    >
                                                        Vazgeç
                                                    </Button>
                                                </>
                                            )}
                                            className="px-3 py-1 text-xs font-semibold !text-white !bg-indigo-600 hover:!bg-indigo-700 disabled:!bg-white/20 rounded transition-colors flex items-center gap-1"
                                        >
                                            <ArrowUpTrayIcon className="size-4" />
                                            Seçileni aktar
                                        </PopoverButton>
                                    )}
                                    {onDeleteSelected && (
                                        <PopoverButton
                                            title={title ?? "Seçileni sil"}
                                            description={deleteSelectedPopoverDescription ?? `${selectedRecordCount} seçili kayıt silinecek. Onaylıyor musunuz?`}
                                            disabled={isDeleteSelectedDisabled}
                                            buttons={({ close }) => (
                                                <>
                                                    <Button
                                                        onClick={async () => {
                                                            await onDeleteSelected();
                                                            close();
                                                        }}
                                                        color="error"
                                                        className="px-3 py-1.5 text-sm"
                                                    >
                                                        Tamam
                                                    </Button>
                                                    <Button
                                                        onClick={() => close()}
                                                        variant="outlined"
                                                        className="px-3 py-1.5 text-sm"
                                                    >
                                                        Vazgeç
                                                    </Button>
                                                </>
                                            )}
                                            className="px-3 py-1 text-xs font-semibold !text-white !bg-rose-600 hover:!bg-rose-700 disabled:!bg-white/20 rounded transition-colors flex items-center gap-1"
                                        >
                                            <TrashIcon className="size-4" />
                                            Seçileni sil
                                        </PopoverButton>
                                    )}
                                    {Array.isArray(selectionActions)
                                        ? selectionActions.map((action) => (
                                            <SelectionActionButton key={action.label} action={action} />
                                        ))
                                        : selectionActions}
                                    <Button
                                        onClick={() => handleRowSelectionChange({})}
                                        variant="outlined"
                                        className="px-3 py-1 text-xs font-semibold !border-white !text-white hover:!bg-white/10"
                                    >
                                        İptal
                                    </Button>
                                </div>
                            </div>
                        )}
                        {(() => {
                            const totalCount = isManualPagination
                                ? effectivePageRowCount ?? 0
                                : table.getFilteredRowModel().rows.length;
                            const { pageIndex, pageSize } = table.getState().pagination;
                            const rangeStart = totalCount === 0 ? 0 : pageIndex * pageSize + 1;
                            const rangeEnd = Math.min((pageIndex + 1) * pageSize, totalCount);
                            const pageCount = Math.max(table.getPageCount(), 1);
                            const navButtonClass = "size-9 shrink-0 rounded-full @xl:size-8";
                            return (
                                // Dar tablolarda (konteyner < 36rem) iki satir: ustte sayfa gezintisi, altta sayfa boyutu ve ozet
                                <div className="@container border-t border-gray-200 px-4 py-3 dark:border-dark-500">
                                    <div className="flex flex-col gap-3 @xl:flex-row @xl:items-center @xl:justify-between">
                                        <div className="flex min-w-0 items-center justify-between gap-3 text-sm text-gray-700 dark:text-gray-300 @xl:justify-start">
                                            <label className="flex shrink-0 items-center gap-2">
                                                <span className="hidden @xl:inline">Sayfa başına:</span>
                                                <span className="@xl:hidden">Göster</span>
                                                <select
                                                    value={pageSize}
                                                    onChange={(e) => {
                                                        table.setPageSize(Number(e.target.value));
                                                    }}
                                                    aria-label="Sayfa başına kayıt"
                                                    className="rounded-md border border-gray-300 dark:border-dark-500 bg-white dark:bg-dark-700 px-2 py-1 text-sm text-gray-700 dark:text-gray-300"
                                                >
                                                    {pageSizeOptions.map((option) => (
                                                        <option key={option} value={option}>
                                                            {option}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <span className="min-w-0 truncate text-right tabular-nums @xl:text-left">
                                                <span className="hidden @xl:inline">
                                                    {totalCount} {itemLabel} içinden {rangeStart}-{rangeEnd} arası gösteriliyor
                                                </span>
                                                <span className="@xl:hidden">
                                                    {rangeStart}–{rangeEnd} / {totalCount} {itemLabel}
                                                </span>
                                            </span>
                                        </div>

                                        <div className="order-first flex items-center justify-between gap-1 @xl:order-none @xl:justify-end">
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    onClick={() => table.setPageIndex(0)}
                                                    disabled={!table.getCanPreviousPage()}
                                                    variant="flat"
                                                    isIcon
                                                    className={navButtonClass}
                                                    title="İlk sayfa"
                                                    aria-label="İlk sayfa"
                                                >
                                                    <ChevronDoubleLeftIcon className="size-4" />
                                                </Button>
                                                <Button
                                                    onClick={() => table.previousPage()}
                                                    disabled={!table.getCanPreviousPage()}
                                                    variant="flat"
                                                    isIcon
                                                    className={navButtonClass}
                                                    title="Önceki sayfa"
                                                    aria-label="Önceki sayfa"
                                                >
                                                    <ChevronLeftIcon className="size-4" />
                                                </Button>
                                            </div>

                                            <span className="flex items-center gap-1 whitespace-nowrap px-2 text-sm text-gray-700 dark:text-gray-300 @xl:px-3">
                                                <span>Sayfa</span>
                                                <strong className="tabular-nums">
                                                    {pageIndex + 1} / {pageCount}
                                                </strong>
                                            </span>

                                            <div className="flex items-center gap-1">
                                                <Button
                                                    onClick={() => table.nextPage()}
                                                    disabled={!table.getCanNextPage()}
                                                    variant="flat"
                                                    isIcon
                                                    className={navButtonClass}
                                                    title="Sonraki sayfa"
                                                    aria-label="Sonraki sayfa"
                                                >
                                                    <ChevronRightIcon className="size-4" />
                                                </Button>
                                                <Button
                                                    onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                                                    disabled={!table.getCanNextPage()}
                                                    variant="flat"
                                                    isIcon
                                                    className={navButtonClass}
                                                    title="Son sayfa"
                                                    aria-label="Son sayfa"
                                                >
                                                    <ChevronDoubleRightIcon className="size-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                )}
            </Card>

            {headerContextMenu ? (
                <ColumnHeaderContextMenu
                    position={{ x: headerContextMenu.x, y: headerContextMenu.y }}
                    isPinnedLeft={pinnedLeftColumn === headerContextMenu.columnId}
                    isPinnedRight={pinnedRightColumn === headerContextMenu.columnId}
                    isHideDisabled={!columnPickerEnabled}
                    isGroupDisabled={!groupingEnabled || grouping.includes(headerContextMenu.columnId)}
                    groupAggregate={headerMenuGroupAggregate}
                    footerAggregate={headerMenuFooterAggregate}
                    isNumeric={headerMenuIsNumeric}
                    onHide={handleHideColumnFromMenu}
                    onGroup={handleGroupColumnFromMenu}
                    onPinLeft={handlePinLeftFromMenu}
                    onPinRight={handlePinRightFromMenu}
                    onGroupAggregateChange={handleGroupAggregateFromMenu}
                    onFooterAggregateChange={handleFooterAggregateFromMenu}
                    onClose={closeHeaderContextMenu}
                />
            ) : null}

            {rowMenu ? (
                <ContextMenu
                    x={rowMenu.x}
                    y={rowMenu.y}
                    items={rowMenu.items}
                    onClose={closeRowMenu}
                    ariaLabel="Satır menüsü"
                />
            ) : null}

            {enableSettingsPanel ? (
                <TableSettingsDialog
                    open={settingsOpen}
                    onClose={() => setSettingsOpen(false)}
                    tab={settingsTab}
                    onTabChange={setSettingsTab}
                    tabs={settingsTabs}
                    columns={settingsColumns}
                    naturalOrder={dataColumnIds}
                    settings={dialogSettings}
                    onSettingsChange={updateTableSettings}
                    viewSettings={viewSettings}
                    onViewSettingsChange={handleViewSettingsChange}
                    currentData={effectiveData as readonly Record<string, unknown>[]}
                    onDataImport={enableDataImport && !hasDataSource ? handleDataImport : undefined}
                    onNotify={(type, message) => notify(type, message, onNotify)}
                />
            ) : null}

            {queryTooltip && createPortal(
                <div
                    ref={queryTooltipRef}
                    className="fixed z-[9999] w-[min(520px,calc(100vw-24px))] rounded-lg border border-gray-200 dark:border-dark-500 bg-white dark:bg-dark-800 shadow-xl"
                    style={{
                        left: Math.min(Math.max(8, queryTooltip.x), window.innerWidth - 540),
                        top: Math.min(queryTooltip.y, window.innerHeight - 220),
                    }}
                >
                    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-200 dark:border-dark-500">
                        <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                            SQL Sorgusu
                        </span>
                        <div className="flex items-center gap-1">
                            <Button
                                onClick={() => void handleCopyQuery()}
                                disabled={!sqlQuery?.trim()}
                                isIcon
                                variant="flat"
                                className="size-8 rounded-full"
                                title="Kopyala"
                            >
                                <ClipboardDocumentIcon className="size-4" />
                            </Button>
                            <Button
                                onClick={closeQueryTooltip}
                                isIcon
                                variant="flat"
                                className="size-8 rounded-full"
                                title="Kapat"
                            >
                                <XMarkOutlineIcon className="size-4" />
                            </Button>
                        </div>
                    </div>
                    <div className="p-3">
                        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-gray-50 dark:bg-dark-900 px-3 py-2 text-xs font-mono text-gray-800 dark:text-gray-100">
                            {sqlQuery?.trim() || "Henuz calistirilmis bir sorgu yok. Once Getir ile veriyi cekin."}
                        </pre>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}

const DataTableBase = forwardRef(DataTableInner) as <
    T extends Record<string, any>,
>(
    props: DataTableProps<T> & RefAttributes<DataTableHandle>,
) => ReactElement;

function DataTableRoot<T extends Record<string, any>>(
    props: DataTableProps<T>,
    ref: ForwardedRef<DataTableHandle>,
) {
    const {
        pivot,
        onPivotChange: _onPivotChange,
        enablePivotPanel: _enablePivotPanel,
        defaultPivotFieldPanel: _defaultPivotFieldPanel,
        enablePivotDataImport: _enablePivotDataImport,
        onPivotDataImport: _onPivotDataImport,
        defaultPivotToolbar: _defaultPivotToolbar,
        ...tableProps
    } = props;
    if (pivot && !props.dataSource) {
        return <PivotDataTable {...props} pivot={pivot} />;
    }
    return <DataTableBase {...tableProps} ref={ref} />;
}

export const DataTable = forwardRef(DataTableRoot) as <
    T extends Record<string, any>,
>(
    props: DataTableProps<T> & RefAttributes<DataTableHandle>,
) => ReactElement;

