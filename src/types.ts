import type {
  AggregationFn,
  CellContext,
  ColumnDef,
  ColumnFiltersState,
  HeaderContext,
  OnChangeFn,
  PaginationState,
  Row,
  RowSelectionState,
  SortingState,
} from "@tanstack/react-table";
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode } from "react";

import type { NotifyFn } from "./utils/notify";

declare module "@tanstack/react-table" {
  interface TableMeta<TData> {
    valueMappers?: Record<string, Record<string | number, string>>;
  }

  interface ColumnMeta<TData, TValue> {
    align?: "left" | "right" | "center";
    isSelectColumn?: boolean;
  }
}

export type DataTableType = "server" | "portal" | null;

export type DataTableFilterOperator =
  | "="
  | "<>"
  | ">"
  | ">="
  | "<"
  | "<="
  | "contains"
  | "notcontains"
  | "startswith"
  | "endswith"
  | "isblank"
  | "isnotblank";

export type DataTableLogicalOperator = "and" | "or";

export type DataTableBinaryFilterExpression = readonly [
  field: string,
  operator: DataTableFilterOperator,
  value?: unknown,
];

export type DataTableUnaryFilterExpression = readonly [
  operator: "!",
  expression: DataTableFilterExpression,
];

export interface DataTableComplexFilterExpression
  extends ReadonlyArray<DataTableLogicalOperator | DataTableFilterExpression> {
  readonly 0: DataTableFilterExpression;
  readonly 1: DataTableLogicalOperator;
  readonly 2: DataTableFilterExpression;
}

export type DataTableFilterExpression =
  | DataTableBinaryFilterExpression
  | DataTableUnaryFilterExpression
  | DataTableComplexFilterExpression;

export type DataTableSortDescriptor = {
  selector: string;
  desc?: boolean;
};

export type DataTableGroupDescriptor = DataTableSortDescriptor & {
  isExpanded?: boolean;
  groupInterval?: string | number;
};

export type DataTableSummaryType = "sum" | "min" | "max" | "avg" | "count" | "custom";

export type DataTableSummaryDescriptor = {
  selector?: string;
  summaryType: DataTableSummaryType;
};

export type DataTableLoadOptions = {
  skip?: number;
  take?: number;
  sort?: DataTableSortDescriptor | DataTableSortDescriptor[];
  filter?: DataTableFilterExpression;
  searchExpr?: string | string[];
  searchOperation?: DataTableFilterOperator;
  searchValue?: unknown;
  group?: DataTableGroupDescriptor | DataTableGroupDescriptor[];
  groupPath?: unknown[];
  requireTotalCount?: boolean;
  requireGroupCount?: boolean;
  totalSummary?: DataTableSummaryDescriptor | DataTableSummaryDescriptor[];
  groupSummary?: DataTableSummaryDescriptor | DataTableSummaryDescriptor[];
  select?: string | string[];
  userData?: unknown;
};

export type DataTableGroupItem<T> = {
  key: unknown;
  items?: T[] | DataTableGroupItem<T>[] | null;
  count?: number;
  summary?: unknown[];
};

export type DataTableLoadResult<T> = {
  data: T[] | DataTableGroupItem<T>[];
  totalCount?: number;
  groupCount?: number;
  summary?: unknown[];
  userData?: unknown;
};

export type DataTableDataSourceKey<T> =
  | Extract<keyof T, string>
  | readonly Extract<keyof T, string>[];

export type DataTableLoadContext = {
  signal: AbortSignal;
};

export type DataTableDataSource<T> = {
  key?: DataTableDataSourceKey<T>;
  load(
    options: DataTableLoadOptions,
    context: DataTableLoadContext,
  ): DataTableLoadResult<T> | Promise<DataTableLoadResult<T>>;
};

export type DataTableRemoteOperationSettings = {
  filtering?: boolean;
  sorting?: boolean;
  paging?: boolean;
  grouping?: boolean;
  groupPaging?: boolean;
  summary?: boolean;
  searching?: boolean;
};

export type DataTableRemoteOperations = boolean | DataTableRemoteOperationSettings;

export type DataTableHandle = {
  reload(): Promise<void>;
};

export type DataTableCellTemplate<T> = (context: CellContext<T, unknown>) => ReactNode;
export type DataTableGroupCellTemplate<T> = (context: CellContext<T, unknown>) => ReactNode;
export type DataTableHeaderTemplate<T> = (context: HeaderContext<T, unknown>) => ReactNode;
/** Grup / genel toplam icin kolon ozet turu (prop ve Alan Secici ortak). */
export type DataTableColumnAggregate = "sum" | "avg" | "count" | "min" | "max";

export type DataTableAggregate<T> = DataTableColumnAggregate | AggregationFn<T>;
export type DataTableTemplateMap<T, TTemplate> = Partial<
  Record<Extract<keyof T, string>, TTemplate>
>;

export type DataTablePivotAggregate = "sum" | "avg" | "count" | "min" | "max";

/** Pivot arac cubugundaki, Tablo Gorunumu'nden gizlenip gosterilebilen dugmeler. */
export type DataTablePivotToolbarButton =
  | "view"
  | "data"
  | "configuration"
  | "fieldChooser"
  | "cellStyles"
  | "numberFormat"
  | "conditions";

/** Dugme -> baslangicta gorunur mu. Verilmeyenler gorunur. */
export type DataTablePivotToolbar = Partial<Record<DataTablePivotToolbarButton, boolean>>;

/** Pivot veri hucreleri icin sayi bicimi (WebDataRocks "Format cells" benzeri). */
export type DataTablePivotNumberFormat = {
  /** Hucre hizalamasi. Varsayilan: "right". */
  textAlign?: "left" | "center" | "right";
  /** Binlik ayirici. Varsayilan: "." ("" ayirici yok). */
  thousandsSeparator?: "." | "," | " " | "'" | "";
  /** Ondalik ayirici. Varsayilan: ",". */
  decimalSeparator?: "," | ".";
  /** Sabit ondalik basamak (0-10). Verilmezse en fazla 2 basamak, sondaki sifirlar atilir. */
  decimalPlaces?: number;
  /** Para birimi simgesi, ornegin "₺", "$", "TL". */
  currencySymbol?: string;
  /** Simgenin konumu. Varsayilan: "right" ("1.234,50 ₺"). */
  currencyAlign?: "left" | "right";
  /** Bos (degeri olmayan) hucrede gosterilecek metin. Varsayilan: bos. */
  nullValue?: string;
  /** Degeri 100 ile carpip "%" ekler (0,256 -> %25,6). */
  isPercent?: boolean;
};

/** Arka plan ve yazi rengi (onaltilik, ornegin "#dcfce7"). */
export type DataTablePivotColorStyle = {
  backgroundColor?: string;
  /** Verilmezse arka plana gore okunur renk secilir. */
  color?: string;
};

/** Pivot veri hucresi renkleri; hucre turune gore ayri ayri. */
export type DataTablePivotCellStyles = {
  /** Normal veri hucreleri (1. renk). */
  cells?: DataTablePivotColorStyle;
  /**
   * Veri hucreleri 2. renk: verilirse gorunen veri sutunlari sirayla 1. ve 2. renkle boyanir
   * (toplam sutunlari sirayi etkilemez). Burada verilmeyen ayar 1. renkten gelir.
   */
  alternateCells?: DataTablePivotColorStyle;
  /** Ara toplam hucreleri (acilan gruplarin toplam satir/sutunlari). */
  totals?: DataTablePivotColorStyle;
  /** Genel toplam satir/sutunundaki hucreler. */
  grandTotals?: DataTablePivotColorStyle;
};

export type DataTablePivotValue = {
  field: string;
  aggregate: DataTablePivotAggregate;
  /** Sutun basliginda gorunecek ad. Varsayilan: "Miktar (Toplam)" gibi. */
  label?: string;
  /** Bu veri alanina ozel hucre renkleri; `DataTablePivotConfig.cellStyles` uzerine yazilir. */
  cellStyles?: DataTablePivotCellStyles;
  /** Bu veri alanina ozel sayi bicimi; `DataTablePivotConfig.numberFormat` uzerine yazilir. */
  numberFormat?: DataTablePivotNumberFormat;
  /** Ozel bicimlendirici fonksiyon; verilirse numberFormat yerine kullanilir (yapilandirmaya yazilmaz). */
  format?: (value: number) => string;
};

export type DataTablePivotFilterValue = string | number | boolean | null;

export type DataTablePivotConditionOperator =
  | "lt"
  | "lte"
  | "gt"
  | "gte"
  | "eq"
  | "neq"
  | "between"
  | "notBetween"
  | "empty"
  | "notEmpty";

export type DataTablePivotConditionFormat = {
  backgroundColor?: string;
  color?: string;
  fontWeight?: "normal" | "bold";
  fontStyle?: "normal" | "italic";
};

/** Pivot hucreleri icin kosullu bicimlendirme kurali (WebDataRocks "conditions" benzeri). */
export type DataTablePivotCondition = {
  id: string;
  /** Kuralin uygulandigi veri alani; verilmezse tum veri alanlari. */
  measure?: { field: string; aggregate: DataTablePivotAggregate };
  operator: DataTablePivotConditionOperator;
  /** Karsilastirma degeri (between/notBetween icin alt sinir). */
  value?: number;
  /** between/notBetween icin ust sinir. */
  value2?: number;
  /** "all": tum hucreler, "cells": yalnizca normal hucreler, "totals": yalnizca ara/genel toplamlar. */
  applyTo?: "all" | "cells" | "totals";
  format: DataTablePivotConditionFormat;
  /** false ise kural saklanir ama uygulanmaz. */
  enabled?: boolean;
};

/** Tarih alanlari icin kirilim; alan kimligi `createdAt::year` bicimindedir. */
export type DataTablePivotDateInterval = "year" | "quarter" | "month" | "day" | "hour";

/** Tablo Ayarlari penceresindeki sekmeler (pivot ile ayni kimlikler). */
export type DataTableSettingsTab = DataTablePivotToolbarButton;

/** Normal tablo icin kosullu bicimlendirme kurali. */
export type DataTableCondition = {
  id: string;
  /** Kosulun kontrol edildigi kolon; verilmezse tum sayisal kolonlar (yalnizca "cell" hedefinde). */
  column?: string;
  operator: DataTablePivotConditionOperator;
  /** Karsilastirma degeri (between/notBetween icin alt sinir). */
  value?: number;
  /** between/notBetween icin ust sinir. */
  value2?: number;
  /** "all": tum satirlar, "cells": veri satirlari, "totals": grup ve genel toplam satirlari. */
  applyTo?: "all" | "cells" | "totals";
  /** "cell": yalnizca kosulun kontrol edildigi hucre, "row": satirin tamami (kolon secilmelidir). Varsayilan: "cell". */
  target?: "cell" | "row";
  format: DataTablePivotConditionFormat;
  /** false ise kural saklanir ama uygulanmaz. */
  enabled?: boolean;
};

/**
 * Tablo Gorunumu menusundeki switch'ler.
 * Yapilandirma JSON'undaki `view` alani da bu tiptedir.
 */
export type TableViewSettings = {
  fullScreen: boolean;
  rowDense: boolean;
  columnBorders: boolean;
  stickyHeader: boolean;
  rowSelection: boolean;
  sorting: boolean;
  columnFilter: boolean;
  columnHeaderFilter: boolean;
  columnPicker: boolean;
  grouping: boolean;
  expandGroups: boolean;
  excelExport: boolean;
  jsonExport: boolean;
  search: boolean;
  showTitle: boolean;
  virtualization: boolean;
  columnResizing: boolean;
  fitColumns: boolean;
};

/** Yapilandirma JSON / DataTableSettings.view icin bilinen gorunum anahtarlari. */
export const TABLE_VIEW_SETTING_KEYS = [
  "fullScreen",
  "rowDense",
  "columnBorders",
  "stickyHeader",
  "rowSelection",
  "sorting",
  "columnFilter",
  "columnHeaderFilter",
  "columnPicker",
  "grouping",
  "expandGroups",
  "excelExport",
  "jsonExport",
  "search",
  "showTitle",
  "virtualization",
  "columnResizing",
  "fitColumns",
] as const satisfies readonly (keyof TableViewSettings)[];

/**
 * Tablo Ayarlari penceresinde duzenlenen ve Yapilandirma sekmesinde JSON olarak paylasilan ayarlar.
 * Kolon kimlikleri veri alan adlaridir.
 */
export type DataTableSettings = {
  /** Kolonlarin gosterim sirasi; listede olmayan kolonlar sona eklenir. */
  columnOrder?: string[];
  /** Gizlenen kolonlar (toolbar'daki kolon secici ile ortak). */
  hiddenColumns?: string[];
  /** Gruplanan kolonlar (sirasiyla); toolbar'daki gruplama alani ile ortak. */
  grouping?: string[];
  /** Kolon basliklari; columnLabels prop'unun ustune yazilir. */
  columnLabels?: Record<string, string>;
  /**
   * Grup satiri ozetleri (Alan Secici Σ / baslik sag tik "Grup ozeti").
   * Prop `aggregate` ile cakisirsa buradaki deger kazanir.
   */
  columnAggregates?: Record<string, DataTableColumnAggregate>;
  /**
   * En alttaki Genel Toplam satiri ozetleri (baslik sag tik "Genel toplam").
   * Grup ozetlerinden bagimsizdir.
   */
  columnFooterAggregates?: Record<string, DataTableColumnAggregate>;
  /** Tum sayisal kolonlarin varsayilan sayi bicimi. */
  numberFormat?: DataTablePivotNumberFormat;
  /** Kolona ozel sayi bicimi; verilmeyen ayarlar numberFormat'tan gelir. */
  columnNumberFormats?: Record<string, DataTablePivotNumberFormat>;
  /**
   * Varsayilan hucre renkleri: cells (veri satirlari), alternateCells (satirlar sirayla 2. renk),
   * totals (grup satirlari), grandTotals (genel toplam satiri).
   */
  cellStyles?: DataTablePivotCellStyles;
  /** Kolona ozel hucre renkleri; verilmeyen renkler cellStyles'tan gelir. */
  columnCellStyles?: Record<string, DataTablePivotCellStyles>;
  /** Kosullu bicimlendirme kurallari; listedeki sirayla uygulanir. */
  conditions?: DataTableCondition[];
  /**
   * Tablo Gorunumu / Ozellikler. Toolbar menusuyle ortak;
   * Yapilandirma ozet/JSON'una dahil edilir.
   */
  view?: Partial<TableViewSettings>;
};

export type DataTablePivotConfig<T = Record<string, unknown>> = {
  /**
   * Satir boyutlari (hiyerarsi sirasiyla). Tarih alanlari kirilimla verilebilir:
   * `"createdAt::year"`, `"createdAt::month"`, `"createdAt::day"`, `"createdAt::hour"`.
   */
  rows: (Extract<keyof T, string> | string)[];
  /** Sutun boyutlari (hiyerarsi sirasiyla); satirlarla ayni kurallar. */
  columns: (Extract<keyof T, string> | string)[];
  /** Hesaplanacak deger alanlari. */
  values: DataTablePivotValue[];
  /** Filtre alani: yalnizca filtrelemek icin kullanilan (satir/sutun olmayan) boyutlar. */
  filters?: (Extract<keyof T, string> | string)[];
  /**
   * Alan bazli dahil edilecek degerler. Anahtar yoksa alan filtrelenmez.
   * Bos degerler icin `null` kullanin.
   */
  filterValues?: Partial<Record<Extract<keyof T, string> | string, DataTablePivotFilterValue[]>>;
  /** Acilan satir gruplarinin altinda ara toplam satiri. Varsayilan: true. */
  showRowTotals?: boolean;
  /** Acilan sutun gruplarinin sagindaki ara toplam sutunu. Varsayilan: true. */
  showColumnTotals?: boolean;
  /** En altta genel toplam satiri. Varsayilan: true. */
  showRowGrandTotals?: boolean;
  /** En sagda genel toplam sutunu. Varsayilan: true. */
  showColumnGrandTotals?: boolean;
  /** Acik satir dugumleri (yol anahtarlari). Verilmezse tumu kapali baslar. */
  expandedRows?: string[];
  /** Acik sutun dugumleri (yol anahtarlari). */
  expandedColumns?: string[];
  /** Tum veri alanlari icin varsayilan hucre renkleri (kosullu bicimlendirme bunlarin ustune uygulanir). */
  cellStyles?: DataTablePivotCellStyles;
  /** Tum veri alanlari icin varsayilan sayi bicimi. */
  numberFormat?: DataTablePivotNumberFormat;
  /** Kosullu bicimlendirme kurallari; sirayla uygulanir, sonraki kural oncekini ezer. */
  conditions?: DataTablePivotCondition[];
  /**
   * Satir/sutun/filtre alanlarinin gorunen adlari (alan kimligi -> ad), ornegin
   * `{ "department": "Departman" }`. Veri alanlari icin `values[].label` kullanilir.
   */
  fieldLabels?: Partial<Record<Extract<keyof T, string> | string, string>>;
  /**
   * Satir/sutun/filtre alanlarinin deger sirasi (alan kimligi -> siralama), ornegin
   * `{ "branchName": { "sortBy": "displayOrder" } }`: subeler kayittaki `displayOrder` degerine gore dizilir.
   * `sortBy` verilmezse alanin kendi degeri kullanilir; esit degerler alanin kendi degerine gore dizilir.
   */
  fieldSort?: Partial<Record<Extract<keyof T, string> | string, DataTablePivotFieldSort>>;
};

export type DataTablePivotFieldSort = {
  /** Siralama icin kullanilacak kaynak alan (ayni kayittan okunur). Verilmezse alanin kendi degeri. */
  sortBy?: string;
  /** Varsayilan: "asc". */
  order?: "asc" | "desc";
};

export type DataTableProps<T> = {
  /**
   * Verilirse tablo pivot modunda calisir: `data` satir/sutun boyutlarina gore ozetlenir.
   * Yalnizca istemci tarafi `data` ile calisir (`dataSource` ile desteklenmez).
   */
  pivot?: DataTablePivotConfig<T>;
  /** Pivot ayarlari arac cubugundaki "Pivot" panelinden degistirildiginde cagrilir. */
  onPivotChange?: (pivot: DataTablePivotConfig<T>) => void;
  /** Toolbar'da "Pivot" alan secici penceresi. Varsayilan: pivot verildiyse true. */
  enablePivotPanel?: boolean;
  /** Tablonun ustundeki pivot alan paneli baslangicta acik mi. Tablo Gorunumu'nden degistirilebilir. Varsayilan: false. */
  defaultPivotFieldPanel?: boolean;
  /**
   * Pivot arac cubugunda "Veri" dugmesi: kullanici JSON listesi yapistirir, pivot bu veriyle
   * yeniden olusturulur ve Alan Secici acilir. Varsayilan: false.
   */
  enablePivotDataImport?: boolean;
  /**
   * Pivot Ayarlari penceresindeki sekmelerin baslangic gorunurlugu, ornegin `{ configuration: false }`.
   * Kullanici Tablo Gorunumu menusunden degistirebilir. Verilmeyen sekmeler gorunur.
   */
  defaultPivotToolbar?: DataTablePivotToolbar;
  /** "Veri" dugmesiyle yeni veri yuklendiginde cagrilir. */
  onPivotDataImport?: (rows: Record<string, unknown>[]) => void;
  data?: T[];
  dataSource?: DataTableDataSource<T>;
  remoteOperations?: DataTableRemoteOperations;
  loadDebounceMs?: number;
  /** Otomatik kolon uretimi yerine kullanilacak TanStack kolon tanimlari. */
  columns?: ColumnDef<T, any>[];
  title?: string;
  /** Sunucu sayfalamasi ve kontrollu filtre icin. */
  type?: DataTableType;
  excludeColumns?: (keyof T)[];
  /** Sadece bu kolonlari goster (excludeColumns'dan oncelikli). */
  visibleColumns?: (keyof T)[];
  columnLabels?: Record<string, string>;
  valueMappers?: Record<string, Record<string | number, string>>;
  /** Normal veri hucreleri icin kolon bazli renderer. */
  cellTemplate?: DataTableTemplateMap<T, DataTableCellTemplate<T>>;
  /** Grup ve aggregate hucreleri icin kolon bazli renderer. */
  grupCellTemplate?: DataTableTemplateMap<T, DataTableGroupCellTemplate<T>>;
  /** Kolon basliklari icin kolon bazli renderer. */
  headerTemplate?: DataTableTemplateMap<T, DataTableHeaderTemplate<T>>;
  /** Yalnizca acikca tanimlanan kolonlarda aggregate hesaplar. */
  aggregate?: DataTableTemplateMap<T, DataTableAggregate<T>>;
  defaultGrouping?: string[];
  defaultSorting?: SortingState;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  manualSorting?: boolean;
  hideInGroupRow?: string[];
  emptyMessage?: string;
  enableRowSelection?: boolean;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  getRowId?: (originalRow: T, index: number, parent?: Row<T>) => string;
  onSelectionChange?: (selectedRows: T[]) => void;
  maxHeight?: string;
  className?: string;
  isLoading?: boolean;
  loadingText?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  pageSizeOptions?: number[];
  itemLabel?: string;
  /** Kolon basligina tiklayarak siralama. */
  enableSorting?: boolean;
  /** Kolon basligi altindaki metin filtresi. */
  enableColumnFilter?: boolean;
  /** Kolon basligindaki deger (facet) filtresi. */
  enableColumnHeaderFilter?: boolean;
  /** Toolbar kolon gorunurluk secici. */
  enableColumnPicker?: boolean;
  /** Kolon basligindan surukleyerek genislik ayari. */
  enableColumnResizing?: boolean;
  /** true: kolonlari tablo genisligine orantili sigdirir; false: icerik genisliginde yatay kaydirir. */
  fitColumns?: boolean;
  /** Surukle-birak gruplama alani. */
  enableGrouping?: boolean;
  /** Excel indirme menusu. */
  enableExcelExport?: boolean;
  /** JSON indirme menusu. */
  enableJsonExport?: boolean;
  /** Toolbar global arama. */
  enableSearch?: boolean;
  /** Toolbar tablo gorunumu menusu. */
  enableTableViewMenu?: boolean;
  /** Gorunen satirlar icin sanal kaydirma (DOM'a yalnizca viewport). */
  enableVirtualization?: boolean;
  /** Tablo gorunumu baslangic degerleri. */
  defaultViewSettings?: {
    fullScreen?: boolean;
    rowDense?: boolean;
    columnBorders?: boolean;
    expandGroups?: boolean;
    stickyHeader?: boolean;
    showTitle?: boolean;
    virtualization?: boolean;
    columnResizing?: boolean;
    fitColumns?: boolean;
  };
  /** Verilirse Tablo Gorunumu ayarlari (yogunluk, sabit baslik, kolon sigdirma vb.) localStorage'da bu anahtar altinda saklanir ve sayfa yenilenince geri yuklenir. */
  stateStorageKey?: string;
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: (filters: ColumnFiltersState) => void;
  pagination?: PaginationState;
  onPaginationChange?: (pagination: PaginationState) => void;
  initialPageSize?: number;
  totalRowCount?: number;
  sqlQuery?: string;
  onDeleteSelected?: () => void | Promise<void>;
  deleteSelectedPopoverDescription?: ReactNode;
  isDeleteSelectedDisabled?: boolean;
  onTransferSelected?: () => void | Promise<void>;
  transferSelectedPopoverDescription?: ReactNode;
  isTransferSelectedDisabled?: boolean;
  /** Secim barinda sil/aktar disinda ozel aksiyonlar. Serbest icerik icin ReactNode da verilebilir. */
  selectionActions?: ReactNode | SelectionAction[];
  /**
   * Veri satirina cift tiklaninca cagrilir (grup ve toplam satirlarinda calismaz).
   * Satirdaki dugme, link, input gibi etkilesimli ogelerden gelen cift tiklamalar yok sayilir.
   */
  onRowDoubleClick?: (row: T, event: ReactMouseEvent<HTMLTableRowElement>) => void;
  /**
   * Veri satirinda sag tik menusu (grup ve toplam satirlarinda calismaz). Varsayilan: kapali.
   * - `true`: varsayilan ogeler (Hucreyi kopyala, Satiri kopyala, secim acikken Sec / Secimi kaldir).
   * - Fonksiyon: gosterilecek ogeleri dondurur. `context.defaultItems` ile varsayilanlar korunabilir,
   *   yeniden siralanabilir veya tamamen degistirilebilir. `false`, `null` ya da bos dizi donerse
   *   o satirda tarayicinin kendi menusu acilir.
   * Satirdaki dugme, link, input gibi etkilesimli ogelerde tarayici menusu korunur.
   */
  rowContextMenu?:
    | boolean
    | ((context: DataTableRowContextMenuContext<T>) => DataTableContextMenuItem[] | false | null | undefined);
  /** Veri satirinin `<tr>` sinifi. Fonksiyon verilirse satir verisi ve kaynak dizideki sirasi ile cagrilir. */
  rowClassName?: string | ((row: T, index: number) => string | undefined);
  /** Veri satirinin `<tr>` stili. Fonksiyon verilirse satir verisi ve kaynak dizideki sirasi ile cagrilir. */
  rowStyle?: CSSProperties | ((row: T, index: number) => CSSProperties | undefined);
  /**
   * Toolbar'da "Tablo ayarlari" penceresi: Alan Secici, Kosullu Bicimlendirme, Sayi Bicimi,
   * Hucre Renkleri, Yapilandirma ve Veri sekmeleri. Pivot modunda kullanilmaz. Varsayilan: false.
   */
  enableSettingsPanel?: boolean;
  /** Kontrollu tablo ayarlari. Verilmezse tablo kendi durumunu tutar (stateStorageKey varsa saklar). */
  settings?: DataTableSettings;
  /** Kontrolsuz kullanimda baslangic ayarlari. */
  defaultSettings?: DataTableSettings;
  /** Tablo ayarlari degistiginde cagrilir. */
  onSettingsChange?: (settings: DataTableSettings) => void;
  /** Ayarlar penceresinde gosterilecek sekmeler, ornegin `{ data: false }`. Verilmeyen sekmeler gorunur. */
  settingsTabs?: Partial<Record<DataTableSettingsTab, boolean>>;
  /**
   * Ayarlar penceresinde "Veri" sekmesi: kullanici JSON listesi yapistirir, tablo bu veriyle yeniden
   * olusturulur. `dataSource` ile kullanilmaz. Varsayilan: false.
   */
  enableDataImport?: boolean;
  /** "Veri" sekmesinden yeni veri yuklendiginde cagrilir. */
  onDataImport?: (rows: Record<string, unknown>[]) => void;
  onNotify?: NotifyFn;
  toolbarExtra?: ReactNode;
};

/** Baglam menusu ogesi. `type: "separator"` ayirici cizgi cizer. */
export type DataTableContextMenuItem =
  | {
      type?: "item";
      /** React anahtari; verilmezse label kullanilir. */
      key?: string;
      label: string;
      icon?: ReactNode;
      /** Sagda soluk gosterilen kisayol metni, ornegin "Ctrl+C". Sadece gorsel. */
      shortcut?: string;
      /** Secili secenek isareti. */
      checked?: boolean;
      disabled?: boolean;
      /** Kirmizi (tehlikeli islem) gorunumu. */
      danger?: boolean;
      /** Verilirse oge alt menu acar. */
      items?: DataTableContextMenuItem[];
      onSelect?: () => void;
    }
  | { type: "separator"; key?: string };

/** `rowContextMenu` fonksiyonuna verilen bilgiler. */
export type DataTableRowContextMenuContext<T> = {
  /** Sag tiklanan satirin verisi. */
  row: T;
  /** Satirin kaynak dizideki sirasi. */
  index: number;
  /** Sag tiklanan hucrenin kolon kimligi; secim kolonunda null. */
  columnId: string | null;
  /** Sag tiklanan hucrenin ham degeri. */
  value: unknown;
  /** Hucrenin ekranda gorunen metni (valueMappers ve bicimlendirme uygulanmis). */
  displayValue: string;
  /** Su an secili satirlar (secim kapaliysa bos). */
  selectedRows: T[];
  /** Satir secili mi. */
  isSelected: boolean;
  /** Tablonun varsayilan menu ogeleri. */
  defaultItems: DataTableContextMenuItem[];
  event: ReactMouseEvent<HTMLTableRowElement>;
};

export type SelectionActionVariant = "primary" | "danger" | "neutral";

export type SelectionActionConfirm = {
  title?: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
};

export type SelectionAction = {
  label: string;
  onClick: () => void | Promise<void>;
  /** @default "primary" */
  variant?: SelectionActionVariant;
  icon?: ReactNode;
  disabled?: boolean;
  /** true ise varsayilan metinlerle, obje ise ozellestirilmis baslik/aciklama ile onay istenir. */
  confirm?: boolean | SelectionActionConfirm;
};

export type TextFilterOperator =
  | "contains"
  | "notContains"
  | "startsWith"
  | "endsWith"
  | "equals"
  | "notEquals";

export type ColumnFilterValue = {
  facetValues?: string[] | null;
  textFilter?: {
    operator: TextFilterOperator;
    value: string;
  } | null;
};

export type ExportScope = "selected" | "all";
export type ExportMode = "table" | "raw";

export type ExportOptions = {
  scope: ExportScope;
  mode: ExportMode;
  valueMappers?: Record<string, Record<string | number, string>>;
};

