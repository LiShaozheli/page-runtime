import type { CSSProperties, RefObject, ReactNode } from 'react';
import type {
  ProDescriptionsColumn,
  ProDescriptionsProps,
  ProFormColumnsType,
  ProFormInstance,
} from '@ant-design/pro-components';
import type {
  ActionConfig,
} from '../components/actions/types';
import type {
  ActionRequest,
  ActionRequestContext,
  PollingConfig,
  RequestTransport,
} from './types';
import type { PageDataPool } from './dataPool';
/**
 * 页面配置协议：所有页面内容都用可序列化 PageConfig 描述。
 * 表单列兼容 0.3 简写 FormFieldConfig 和完整 ProFormColumnsType；
 * 函数回调属于运行时逃生口，不能进入纯 JSON 配置。
 */
export type ProFormCellContext<Row = Record<string, unknown>> = {
  data: Row;
  record: Row;
  /** Refresh the current page after a successful cell edit. */
  onFinish: () => void;
  refresh: () => Promise<void>;
  datas: unknown[];
  ctx: ActionRequestContext;
  context: { onFinish: () => void };
  gridApi: ReturnType<
    import('./types').PageRuntimeHandles['getGridApi']
  >;
};

export type FormFieldOption = {
  label: ReactNode;
  value: string | number | boolean;
};

export type FormFieldConfig = {
  name: string;
  label: ReactNode;
  valueType?: 'text' | 'select' | 'number';
  /** Static options or a runtime resolver (serializable configs use arrays). */
  options?:
    | FormFieldOption[]
    | ((ctx: ActionRequestContext) => FormFieldOption[] | Promise<FormFieldOption[]>);
  placeholder?: string;
  required?: boolean;
  initialValue?: unknown;
};

/** Full ProForm schema column (runtime-only functions allowed, e.g. fieldProps(form)). */
export type ProFormColumnConfig = ProFormColumnsType<any, any>;
export type FormColumnConfig = FormFieldConfig | ProFormColumnConfig;
/** 表单实例 ref：传给 SearchForm / ModalForm 的 onValuesChange 回调，用于 setFieldsValue 等联动。 */
export type PageFormRef = RefObject<ProFormInstance | undefined | null>;
export type SearchValuesChangeHandler = (
  changedValues: Record<string, unknown>,
  allValues: Record<string, unknown>,
  formRef: PageFormRef,
  ctx: ActionRequestContext,
) => void | Promise<void>;
export type ModalValuesChangeHandler = (
  changedValues: Record<string, unknown>,
  allValues: Record<string, unknown>,
  formRef: PageFormRef,
  datas: unknown[],
  ctx: ActionRequestContext,
) => void | Promise<void>;

export type ColumnConfig<Row = Record<string, unknown>> = {
  dataIndex: string;
  title: ReactNode;
  width?: number;
  align?: 'left' | 'center' | 'right';
  /** Old AgTable: enum labels for display/filter/select editor (object, Map or options array). */
  valueEnum?: unknown;
  /** Old AgTable format: date / time / dateTime / N / N2 / N4 / N6 / N2% / N%100 / NK2CNY ... */
  format?: string;
  /** Async enum/options loader for display and select editing. */
  request?: ActionRequest;
  optionRequest?: ActionRequest;
  /** Editable cell (old AgTable feature). */
  editable?:
    | boolean
    | ((ctx: { data: Row; value: unknown }) => boolean);
  valueType?: 'text' | 'select' | 'number' | 'date';
  required?: boolean;
  fieldProps?: Record<string, unknown>;
  /** Code escape hatch for custom cell rendering. */
  render?: (
    value: unknown,
    ctx: {
      record: Row;
      rowIndex: number;
      /** Old AgTable compat fields. */
      data: Row;
      formatValue: string;
      datas: unknown[];
      onFinish: () => void;
    },
  ) => ReactNode;
  /** In-cell actions rendered through the single ActionRenderer. */
  actions?: ActionConfig[];
  /** Old AgTable compatibility: render a ProForm/BetaSchemaForm as this cell. */
  cellRenderer?: 'BetaSchemaForm';
  cellRendererParams?: (
    ctx: ProFormCellContext<Row>,
  ) => Record<string, unknown>;
};

export type SearchFormConfig = {
  columns: FormColumnConfig[];
  submitText?: string;
  resetText?: string;
  /** Force/enable the expand/collapse link (legacy ProForm shows it for >4 columns). */
  collapsible?: boolean;
  /** Legacy alias: false means start collapsed (old default for >4 columns). */
  defaultCollapsed?: boolean;
  /** Old SearchForm prop: whether fields are extended initially. */
  defaultExtend?: boolean;
  /** Live field linkage callback; receives the active ProForm instance ref. */
  onValuesChange?: SearchValuesChangeHandler;
  /** Extra BetaSchemaForm props (layout, labelCol, form props, etc.). */
  formProps?: Record<string, unknown>;
  style?: CSSProperties;
};

export type AgTableConfig = {
  /** Runtime handle key used by actions to reach this table's gridApi. */
  tableKey?: string;
  /** Optional key used to slice rows from page dataSource. */
  dataKey?: string;
  columns: ColumnConfig[];
  rowKey?: string;
  title?: ReactNode;
  pagination?: boolean;
  defaultPageSize?: number;
  selectable?: boolean;
  height?: number;
  className?: string;
  /** Old AgTable: called when an editable cell commits a new value. */
  onCellChangeRequest?: ActionRequest;
};

export type RowComponentsConfig = {
  left?: ActionConfig[];
  right?: ActionConfig[];
  style?: CSSProperties;
};

export type GridColumnConfig = {
  span?: number;
  dataKey?: string;
  page: PageConfig;
};

export type GridLayoutConfig = {
  gutter?: number;
  columns: GridColumnConfig[];
};

export type CollapsePanelConfig = {
  key?: string;
  title: string;
  defaultOpen?: boolean;
  dataKey?: string;
  page: PageConfig | PageConfig[];
};

export type NewCollapseConfig = {
  dataKey?: string;
  panels: CollapsePanelConfig[];
};

export type DescriptionsConfig = Omit<
  ProDescriptionsProps<Record<string, unknown>, any>,
  'columns' | 'dataSource'
> & {
  dataKey?: string;
  /** Simplified description fields with runtime value functions. */
  fields?: {
    label: ReactNode;
    value: (ctx: {
      dataSource: unknown;
      formData: Record<string, unknown>;
    }) => ReactNode;
  }[];
  /** Native ProDescriptions columns. */
  columns?: ProDescriptionsColumn<Record<string, unknown>, any>[];
};

export type ContentConfig =
  | ({ type: 'form' } & SearchFormConfig)
  | ({ type: 'table' } & AgTableConfig)
  | ({ type: 'rowComponents' } & RowComponentsConfig)
  | ({ type: 'gridLayout' } & GridLayoutConfig)
  | ({ type: 'newCollapse' } & NewCollapseConfig)
  | ({ type: 'descriptions' } & DescriptionsConfig)
  | { type: 'divider' }
  | {
      type: 'node';
      /** Runtime-only custom content; not allowed in serializable configs. */
      render: (ctx: {
        dataSource: unknown;
        formData: Record<string, unknown>;
      }) => ReactNode;
    };

export type PageConfig = {
  name?: string;
  /** Used as the tab label when this page is inside a tabs array. */
  title?: string;
  request?: ActionRequest;
  requestList?: ActionRequest[];
  polling?: PollingConfig;
  content: ContentConfig[];
};

export type ReportPageProps = {
  title?: string[];
  page: PageConfig | PageConfig[];
  /** Explicit external data entry; nested pages never read a parent store. */
  dataSource?: unknown;
  /** Slice external/page dataSource by this key for the whole page. */
  dataKey?: string;
  tabProps?: Record<string, unknown>;
  pageStyle?: CSSProperties;
  /** Optional per-page transport override; nested pages inherit it. */
  transport?: RequestTransport;
  /** 根页面数据池节点的扩展业务数据初始值（写入 root 节点的 values；嵌套页面自动继承同一数据池）。 */
  initialValues?: Record<string, unknown>;
  /** 显式传入数据池（多个根页面可共用同一棵数据树；嵌套页面默认继承父级数据池）。 */
  dataPool?: PageDataPool;
  /** 显式指定根节点路径（多个根页面共用同一数据池时必须唯一；默认 root）。 */
  nodeKey?: string;
};
