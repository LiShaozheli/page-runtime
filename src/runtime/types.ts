import type { FormInstance } from 'antd';
import type { GridApi } from 'ag-grid-community';
import type { RefObject } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import type { PageDataPool } from './dataPool';

/**
 * PageRuntime 公共类型合同。
 *
 * 分层：RequestResult（统一结果）→ PageState（页面状态）→ PageActions（写状态）
 * → PageHandles（表单 / 表格 / 轮询句柄）→ PageRuntime（单页运行时实例）。
 * 动作组件只通过 ActionRequestContext 取数，不再层层传 props。
 */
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

export type ExecuteRequestOptions = {
  signal?: AbortSignal;
  /** 页面级 transport：嵌套页面自动继承；缺省时回退全局 transport。 */
  transport?: RequestTransport;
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

/** 动作执行上下文：统一提供页面状态、当前行、勾选行、句柄与刷新能力。 */
export type ActionRequestContext = {
  /** Action-specific primary argument: row record / form values / selected rows. */
  arg?: unknown;
  /** Page query conditions only. */
  formData: Record<string, unknown>;
  /** Page data only (usually the page request result). */
  dataSource: unknown;
  /** Data returned by page.requestList, in declaration order. */
  listData: unknown[];
  /** Current row for actions rendered inside a table cell. */
  record?: unknown;
  /** Selected rows for the current ActionScope (or the primary table). */
  selectedRows: unknown[];
  tableKey?: string;
  gridApi?: GridApi;
  formRef?: FormInstance;
  polling?: PollingHandle;
  /** Cancellation signal for page/list/polling requests when available. */
  signal?: AbortSignal;
  refresh: (options?: RefreshOptions) => Promise<void>;
  runtime: PageRuntime;
  /** 整棵树共享的数据池：任意层级可按路径读写任意节点的 state / values。 */
  dataPool: PageDataPool;
  /** 当前动作所属页面的数据池路径（ctx.dataPool.getState().nodes[ctx.path] 即本页节点）。 */
  path: string;
};

export type PageState = {
  activeTabKey: string;
  loading: boolean;
  dataSource: unknown;
  listData: unknown[];
  totalCount: number;
  pagination: { page: number; pageSize: number };
  formData: Record<string, unknown>;
  /** Selected rows keyed by tableKey; resolved through the current ActionScope. */
  selectedRowsByTable: Record<string, unknown[]>;
  /** Latest value delivered by the page polling request (observable state). */
  pollingData: unknown;
  pollingRunning: boolean;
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
  setSelectedRows: (tableKey: string, rows: unknown[]) => void;
  setPollingState: (patch: { data?: unknown; running?: boolean }) => void;
  setError: (error: string | null) => void;
  resetPageData: (patch?: Partial<PageState>) => void;
};

export type PageRuntimeHandles = {
  searchFormRef: RefObject<FormInstance | undefined>;
  registerTableApi: (key: string, api: GridApi | null) => void;
  getGridApi: (key?: string) => GridApi | undefined;
  getSelectedRows: (key?: string) => unknown[];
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
  /** Optional per-page transport; nested pages inherit it from the parent. */
  transport?: RequestTransport;
  /** 整棵树共享的数据池；根 ReportPage 创建，嵌套 ReportPage 继承同一实例。 */
  dataPool: PageDataPool;
  /** 当前页面在数据池树里的节点路径（也作为节点 id）。 */
  path: string;
  configure: (controller: PageController | null) => void;
  /** Release a controller only if it is still the active one (cleanup-safe). */
  releaseController: (controller: PageController) => void;
  refresh: (options?: RefreshOptions) => Promise<void>;
  search: (values?: Record<string, unknown>) => Promise<void>;
  changePage: (page: number, pageSize: number) => Promise<void>;
  resetSearch: () => Promise<void>;
};

export type PageStateSelector<T> = (state: PageState) => T;
