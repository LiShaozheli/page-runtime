import type { CSSProperties, ReactNode } from 'react';
import type {
  ActionConfig,
} from '../components/actions/types';
import type {
  ActionRequest,
  ActionRequestContext,
  PollingConfig,
  RequestTransport,
} from './types';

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

export type ColumnConfig<Row = Record<string, unknown>> = {
  dataIndex: string;
  title: ReactNode;
  width?: number;
  align?: 'left' | 'center' | 'right';
  /** Code escape hatch for custom cell rendering. */
  render?: (
    value: unknown,
    ctx: { record: Row; rowIndex: number },
  ) => ReactNode;
  /** In-cell actions rendered through the single ActionRenderer. */
  actions?: ActionConfig[];
};

export type SearchFormConfig = {
  columns: FormFieldConfig[];
  submitText?: string;
  resetText?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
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

export type DescriptionsConfig = {
  title?: ReactNode;
  dataKey?: string;
  fields: {
    label: ReactNode;
    value: (ctx: {
      dataSource: unknown;
      formData: Record<string, unknown>;
    }) => ReactNode;
  }[];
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
};
