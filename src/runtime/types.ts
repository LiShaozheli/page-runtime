import type { FormInstance } from 'antd';
import type { GridApi } from 'ag-grid-community';
import type { MutableRefObject } from 'react';
import type { StoreApi } from 'zustand/vanilla';

export type RequestResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: unknown; message?: string };

export type RequestOptions = {
  method?: string;
  headers?: Record<string, string>;
  query?: Record<string, unknown>;
  body?: unknown;
  responseType?: 'json' | 'blob' | 'text';
  signal?: AbortSignal;
};

export type RequestTransport = (
  url: string,
  options: RequestOptions,
) => Promise<Response>;

export type RequestFunction<T = unknown> = (
  ctx: ActionRequestContext,
) => Promise<RequestResult<T> | T>;

export type RequestDescriptor = {
  /** Target URL, or a function building it from the action context. */
  url: string | ((ctx: ActionRequestContext) => string);
  method?: string;
  headers?:
    | Record<string, string>
    | ((ctx: ActionRequestContext) => Record<string, string>);
  /** Query string values appended to the URL. */
  query?:
    | Record<string, unknown>
    | ((ctx: ActionRequestContext) => Record<string, unknown>);
  /** Request payload for non-GET methods. Functions receive the same context. */
  body?: unknown | ((ctx: ActionRequestContext) => unknown);
  responseType?: 'json' | 'blob' | 'text';
  /** Optional conversion applied to the parsed body before returning ok. */
  transform?: (data: unknown, ctx: ActionRequestContext) => unknown;
};

export type ActionRequest<T = unknown> =
  | RequestDescriptor
  | RequestFunction<T>;

export type RefreshOptions = {
  /** Reset pagination.page to 0 before fetching. */
  resetPage?: boolean;
  /** Also re-run requestList. */
  reloadList?: boolean;
};

export type PollingHandle = {
  data?: unknown;
  running: boolean;
  run: () => void;
  cancel: () => void;
};

export type PollingConfig = {
  request: ActionRequest;
  intervalMs?: number;
  enabled?: boolean;
  onData?: (data: unknown, ctx: ActionRequestContext) => void;
};

export type ActionRequestContext = {
  /** Action-specific primary argument: row record / form values / selected rows. */
  arg?: unknown;
  /** Page query conditions only. */
  formData: Record<string, unknown>;
  /** Page data only (usually the page request result). */
  dataSource: unknown;
  /** Current row for actions rendered inside a table cell. */
  record?: unknown;
  selectedRows: unknown[];
  tableKey?: string;
  gridApi?: GridApi;
  formRef?: FormInstance;
  polling?: PollingHandle;
  refresh: (options?: RefreshOptions) => Promise<void>;
  runtime: PageRuntime;
};

export type PageState = {
  activeTabKey: string;
  loading: boolean;
  dataSource: unknown;
  listData: unknown[];
  totalCount: number;
  pagination: { page: number; pageSize: number };
  formData: Record<string, unknown>;
  selectedRows: unknown[];
  error: string | null;
};

export type PageStatePatch =
  | Partial<PageState>
  | ((state: PageState) => Partial<PageState>);

export type PageActions = {
  setState: (patch: PageStatePatch) => void;
  setActiveTabKey: (key: string) => void;
  setLoading: (loading: boolean) => void;
  setDataSource: (dataSource: unknown) => void;
  setListData: (listData: unknown[]) => void;
  setTotalCount: (totalCount: number) => void;
  setPagination: (
    next:
      | { page: number; pageSize: number }
      | ((previous: { page: number; pageSize: number }) => {
          page: number;
          pageSize: number;
        }),
  ) => void;
  setFormData: (formData: Record<string, unknown>) => void;
  setSelectedRows: (rows: unknown[]) => void;
  setError: (error: string | null) => void;
  resetPageData: (patch?: Partial<PageState>) => void;
};

export type PageRuntimeHandles = {
  searchFormRef: MutableRefObject<FormInstance | undefined>;
  registerTableApi: (key: string, api: GridApi | null) => void;
  getGridApi: (key?: string) => GridApi | undefined;
  polling?: PollingHandle;
  setPollingHandle: (handle: PollingHandle | undefined) => void;
};

export type PageController = {
  request?: ActionRequest;
  requestList?: ActionRequest[];
  polling?: PollingConfig;
  defaultPageSize?: number;
  usePagination?: boolean;
};

export type PageRuntime = {
  store: StoreApi<PageState>;
  actions: PageActions;
  handles: PageRuntimeHandles;
  configure: (controller: PageController | null) => void;
  refresh: (options?: RefreshOptions) => Promise<void>;
  search: (values?: Record<string, unknown>) => Promise<void>;
  changePage: (page: number, pageSize: number) => Promise<void>;
  resetSearch: () => Promise<void>;
};

export type PageStateSelector<T> = (state: PageState) => T;
