import { createContext, useContext, useMemo } from 'react';
import type { FC, ReactNode } from 'react';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import { executeRequest } from './request';
import {
  attachPageRuntime,
  createPageDataPool,
  registerPageNode,
} from './dataPool';
import type { PageDataNodeKind, PageDataPool } from './dataPool';
import type {
  ActionRequestContext,
  PageActions,
  PageController,
  PageRuntime,
  PageState,
  PageStatePatch,
  PageStateSelector,
  RefreshOptions,
  RequestResult,
  RequestTransport,
} from './types';

/**
 * 页面级 Zustand 运行时（每个 ReportPage 独立一份）。
 *
 * 关键约定：
 * 1. 页面请求、requestList、轮询都有序列号 + AbortController，旧响应不会覆盖新状态；
 * 2. 表格勾选按 tableKey 分桶，工具栏无 scope 时取首个注册的主表；
 * 3. 页面切换用 controller 身份释放，避免旧 Report 的延迟清理误伤新页面；
 * 4. 嵌套页面不共享父子 store，只通过显式 dataSource / 回调协作。
 */
const DEFAULT_PAGE_SIZE = 20;

function createInitialState(initial?: Partial<PageState>): PageState {
  const defaults: PageState = {
    activeTabKey: '0',
    loading: false,
    dataSource: undefined,
    listData: [],
    totalCount: 0,
    pagination: { page: 0, pageSize: DEFAULT_PAGE_SIZE },
    formData: {},
    selectedRowsByTable: {},
    pollingData: undefined,
    pollingRunning: false,
    error: null,
  };
  const merged = { ...defaults, ...initial };
  return {
    ...merged,
    pagination: {
      page: initial?.pagination?.page ?? 0,
      pageSize: initial?.pagination?.pageSize ?? DEFAULT_PAGE_SIZE,
    },
    formData: { ...(initial?.formData ?? {}) },
    selectedRowsByTable: Object.fromEntries(
      Object.entries(initial?.selectedRowsByTable ?? {}).map(([key, rows]) => [
        key,
        [...rows],
      ]),
    ),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Extract table rows from page dataSource, optionally slicing by dataKey. */
export function extractRows(
  dataSource: unknown,
  dataKey?: string,
): Record<string, unknown>[] {
  let candidate = dataSource;
  if (dataKey) {
    candidate = isRecord(dataSource) ? dataSource[dataKey] : undefined;
  }
  if (isRecord(candidate)) {
    candidate =
      candidate.rows ?? candidate.items ?? candidate.list ?? candidate.data;
  }
  if (!Array.isArray(candidate)) return [];
  return candidate.filter(isRecord);
}

/** Canonical totalCount inference for page request payloads. */
export function extractTotalCount(data: unknown, dataKey?: string): number {
  if (Array.isArray(data)) return data.length;
  if (isRecord(data)) {
    for (const key of ['totalCount', 'total', 'totalElements']) {
      if (typeof data[key] === 'number') return data[key] as number;
    }
    return extractRows(data, dataKey).length;
  }
  return 0;
}

/** Slice page dataSource by dataKey for explicit nested-page inputs. */
export function sliceDataSource(dataSource: unknown, dataKey?: string): unknown {
  if (!dataKey) return dataSource;
  return isRecord(dataSource) ? dataSource[dataKey] : undefined;
}

const RuntimeContext = createContext<PageRuntime | null>(null);

type ActionScope = {
  record?: unknown;
  tableKey?: string;
  arg?: unknown;
};

const ActionScopeContext = createContext<ActionScope | null>(null);

export const PageRuntimeProvider: FC<{
  runtime: PageRuntime;
  children: ReactNode;
}> = ({ runtime, children }) => (
  <RuntimeContext.Provider value={runtime}>{children}</RuntimeContext.Provider>
);

export const ActionScopeProvider: FC<{
  record?: unknown;
  tableKey?: string;
  arg?: unknown;
  children: ReactNode;
}> = ({ record, tableKey, arg, children }) => (
  <ActionScopeContext.Provider value={{ record, tableKey, arg }}>
    {children}
  </ActionScopeContext.Provider>
);

export function useOptionalPageRuntime(): PageRuntime | null {
  return useContext(RuntimeContext);
}

export function usePageRuntime(): PageRuntime {
  const runtime = useOptionalPageRuntime();
  if (!runtime) {
    throw new Error(
      'usePageRuntime must be used inside <ReportPage> or <PageRuntimeProvider>',
    );
  }
  return runtime;
}

export function usePageState<T>(selector: PageStateSelector<T>): T {
  const runtime = usePageRuntime();
  return useStore(runtime.store, selector);
}

export function usePageActions(): PageActions {
  return usePageRuntime().actions;
}

/**
 * Single data-access hook for action components. State slices are subscribed
 * from the store; command handles are resolved lazily through getters so a
 * click always sees the latest grid API / form instance.
 */
export function useActionContext(): ActionRequestContext {
  // 订阅页面状态切片；gridApi / formRef / polling 用 getter 惰性读取最新句柄。
  const runtime = usePageRuntime();
  const scope = useContext(ActionScopeContext);
  const formData = usePageState((state) => state.formData);
  const dataSource = usePageState((state) => state.dataSource);
  const listData = usePageState((state) => state.listData);
  const selectedRowsByTable = usePageState((state) => state.selectedRowsByTable);
  const record = scope?.record;
  const tableKey = scope?.tableKey;
  const selectedRows = useMemo(
    () => runtime.handles.getSelectedRows(tableKey),
    [runtime, tableKey, selectedRowsByTable],
  );

  return useMemo(
    () => ({
      arg: scope?.arg,
      formData,
      dataSource,
      listData,
      record,
      selectedRows,
      tableKey,
      get gridApi() {
        return runtime.handles.getGridApi(tableKey);
      },
      get formRef() {
        return runtime.handles.searchFormRef.current;
      },
      get polling() {
        return runtime.handles.polling;
      },
      refresh: runtime.refresh,
      runtime,
      dataPool: runtime.dataPool,
      path: runtime.path,
    }),
    [runtime, scope?.arg, tableKey, record, formData, dataSource, listData, selectedRows],
  );
}

type ContextOverrides = {
  arg?: unknown;
  record?: unknown;
  tableKey?: string;
};

export function createActionContext(
  runtime: PageRuntime,
  overrides: ContextOverrides = {},
): ActionRequestContext {
  // 给非 React 场景（轮询、单元格请求等）构造同一份上下文合同。
  const state = runtime.store.getState();
  return {
    arg: overrides.arg,
    formData: state.formData,
    dataSource: state.dataSource,
    listData: state.listData,
    record: overrides.record,
    selectedRows: runtime.handles.getSelectedRows(overrides.tableKey),
    tableKey: overrides.tableKey,
    get gridApi() {
      return runtime.handles.getGridApi(overrides.tableKey);
    },
    get formRef() {
      return runtime.handles.searchFormRef.current;
    },
    get polling() {
      return runtime.handles.polling;
    },
    refresh: runtime.refresh,
    runtime,
    dataPool: runtime.dataPool,
    path: runtime.path,
  };
}

function errorText(result: Extract<RequestResult, { ok: false }>): string {
  return result.message || '请求失败';
}

export function createPageRuntime(
  initial?: Partial<PageState>,
  options?: {
    transport?: RequestTransport;
    dataPool?: PageDataPool;
    /** 数据池节点路径（也是节点 id）；不传默认 root。 */
    path?: string;
    /** 父级页面路径；根页面为 null。 */
    parentPath?: string | null;
    kind?: PageDataNodeKind;
    title?: string;
    pageName?: string;
    /** 节点业务扩展区 values 的初始值。 */
    values?: Record<string, unknown>;
    /** 是否在创建运行时立即注册节点；ReportPage 会关闭它并改在 layout effect 注册，避免渲染期间更新数据池。 */
    autoRegister?: boolean;
  },
): PageRuntime {
  // 闭包内保存 controller、请求序列号、abort 句柄与表格 API 注册表。
  const initialPageState = createInitialState(initial);
  const dataPool = options?.dataPool ?? createPageDataPool();
  const path = options?.path ?? 'root';
  // 页面状态不再另存一份本地 store：注册进数据池节点，运行时 store 只是该节点的读写适配器。
  const autoRegister = options?.autoRegister !== false;
  if (autoRegister) {
    registerPageNode(dataPool, {
      path,
      parentPath: options?.parentPath ?? null,
      kind: options?.kind ?? 'root',
      title: options?.title,
      pageName: options?.pageName,
      state: initialPageState,
      values: options?.values,
    });
  }
  const store = {
    getState: () =>
      dataPool.getState().nodes[path]?.state ?? initialPageState,
    getInitialState: () => initialPageState,
    setState: (
      partial: PageStatePatch | ((state: PageState) => PageState | Partial<PageState>),
      replace?: boolean,
    ) => {
      // 页面运行时写入也统一走 Immer draft，不再维护第二套 set/patch 逻辑。
      dataPool.update((draft) => {
        const node = draft.nodes[path];
        if (!node) return;
        if (typeof partial === 'function') {
          const result = partial(node.state as PageState);
          if (replace) {
            node.state = result as typeof node.state;
          } else {
            Object.assign(node.state, result);
          }
        } else if (replace) {
          node.state = partial as typeof node.state;
        } else {
          Object.assign(node.state, partial);
        }
      });
    },
    subscribe: (listener: (state: PageState, previous: PageState) => void) =>
      dataPool.subscribe((state, previous) => {
        const nextNode = state.nodes[path];
        const previousNode = previous.nodes[path];
        if (nextNode && nextNode.state !== previousNode?.state) {
          listener(nextNode.state, previousNode?.state as PageState);
        }
      }),
  } as unknown as StoreApi<PageState>;
  let controller: PageController | null = null;
  let fetchSequence = 0;
  let listSequence = 0;
  let pageAbort: AbortController | null = null;
  let listAbort: AbortController | null = null;
  let primaryTableKey: string | undefined;

  const tableApis = new Map<string, NonNullable<ReturnType<PageRuntime['handles']['getGridApi']>>>();

  const actions: PageActions = {
    setState(patch) {
      const next = typeof patch === 'function' ? patch(store.getState()) : patch;
      store.setState(next);
    },
    setActiveTabKey(activeTabKey) {
      store.setState({ activeTabKey });
    },
    setLoading(loading) {
      store.setState({ loading });
    },
    setDataSource(dataSource) {
      store.setState({ dataSource });
    },
    setListData(listData) {
      store.setState({ listData });
    },
    setTotalCount(totalCount) {
      store.setState({ totalCount });
    },
    setPagination(next) {
      const current = store.getState().pagination;
      store.setState({
        pagination: typeof next === 'function' ? next(current) : next,
      });
    },
    setFormData(formData) {
      store.setState({ formData });
    },
    setSelectedRows(tableKey, rows) {
      store.setState((state) => ({
        selectedRowsByTable: { ...state.selectedRowsByTable, [tableKey]: rows },
      }));
    },
    setPollingState(patch) {
      store.setState((state) => ({
        pollingData: 'data' in patch ? patch.data : state.pollingData,
        pollingRunning:
          patch.running === undefined ? state.pollingRunning : patch.running,
      }));
    },
    setError(error) {
      store.setState({ error });
    },
    resetPageData(patch) {
      const current = store.getState();
      store.setState({
        activeTabKey: current.activeTabKey,
        loading: false,
        dataSource: undefined,
        listData: [],
        totalCount: 0,
        pagination: { page: 0, pageSize: current.pagination.pageSize },
        formData: {},
        selectedRowsByTable: {},
        pollingData: undefined,
        pollingRunning: false,
        error: null,
        ...(patch || {}),
      });
    },
  };

  const fetchPage = async (): Promise<void> => {
    // 先用新的 AbortController abort 上一个在途请求，再校验序列号丢弃过期响应。
    const activeController = controller;
    if (!activeController?.request) {
      actions.setLoading(false);
      return;
    }

    const sequence = ++fetchSequence;
    pageAbort?.abort();
    const abort = new AbortController();
    pageAbort = abort;
    actions.setLoading(true);
    actions.setError(null);

    const formValues = (runtime.handles.searchFormRef.current?.getFieldsValue?.() ??
      store.getState().formData) as Record<string, unknown>;
    actions.setFormData(formValues);

    const state = store.getState();
    const requestArg =
      activeController.usePagination === false
        ? { ...formValues }
        : {
            ...formValues,
            page: state.pagination.page,
            pageSize: state.pagination.pageSize,
          };

    const result = await executeRequest(
      activeController.request,
      createActionContext(runtime, { arg: requestArg }),
      { signal: abort.signal, transport: runtime.transport },
    );
    if (sequence !== fetchSequence || abort.signal.aborted) return;
    if (pageAbort === abort) pageAbort = null;

    if (!result.ok) {
      if (result.message === '已取消') return;
      actions.setLoading(false);
      actions.setError(errorText(result));
      return;
    }

    actions.setDataSource(result.data);
    actions.setTotalCount(extractTotalCount(result.data));
    actions.setError(null);
    actions.setLoading(false);
  };

  const fetchList = async (): Promise<void> => {
    // requestList 与页面请求解耦：独立 abort / 序列保护，过期结果直接丢弃。
    const sequence = ++listSequence;
    listAbort?.abort();
    const activeController = controller;
    if (!activeController?.requestList?.length) {
      listAbort = null;
      actions.setListData([]);
      return;
    }

    const abort = new AbortController();
    listAbort = abort;
    const resultList = await Promise.all(
      activeController.requestList.map((request) =>
        executeRequest(
          request,
          createActionContext(runtime, { arg: store.getState().formData }),
          { signal: abort.signal, transport: runtime.transport },
        ),
      ),
    );
    if (sequence !== listSequence || abort.signal.aborted) return;
    if (listAbort === abort) listAbort = null;
    actions.setListData(
      resultList.map((result) => (result.ok ? result.data : undefined)),
    );
    const firstError = resultList.find((result) => !result.ok);
    if (firstError && !firstError.ok && firstError.message !== '已取消') {
      actions.setError(errorText(firstError));
    }
  };

  const refresh = async (options: RefreshOptions = {}): Promise<void> => {
    if (options.resetPage) {
      actions.setPagination((previous) => ({ ...previous, page: 0 }));
    }
    await fetchPage();
    if (options.reloadList) await fetchList();
  };

  const search = async (
    values?: Record<string, unknown>,
  ): Promise<void> => {
    const nextValues =
      values ??
      ((runtime.handles.searchFormRef.current?.getFieldsValue?.() ??
        {}) as Record<string, unknown>);
    actions.setFormData({ ...nextValues });
    actions.setPagination((previous) => ({ ...previous, page: 0 }));
    await fetchPage();
  };

  const resetSearch = async (): Promise<void> => {
    runtime.handles.searchFormRef.current?.resetFields();
    actions.setFormData({});
    actions.setPagination((previous) => ({ ...previous, page: 0 }));
    await fetchPage();
  };

  const changePage = async (
    page: number,
    pageSize: number,
  ): Promise<void> => {
    actions.setPagination({
      page: Math.max(0, page),
      pageSize: Math.max(1, pageSize),
    });
    await fetchPage();
  };

  const configure = (next: PageController | null): void => {
    // 切换 Tabs / 页面或卸载时清理在途请求，避免旧页面回写新状态。
    controller = next;
    if (!next) {
      fetchSequence++;
      listSequence++;
      pageAbort?.abort();
      listAbort?.abort();
      pageAbort = null;
      listAbort = null;
    }
    const defaultPageSize = next?.defaultPageSize;
    if (defaultPageSize && defaultPageSize !== store.getState().pagination.pageSize) {
      actions.setPagination(() => ({
        page: 0,
        pageSize: defaultPageSize,
      }));
    }
  };

  const releaseController = (expected: PageController): void => {
    // 只释放“当前仍是自己的” controller；旧组件的 passive cleanup 不能清空新页面。
    if (controller === expected) configure(null);
  };

  const runtime: PageRuntime = {
    store,
    actions,
    transport: options?.transport,
    dataPool,
    path,
    handles: {
      searchFormRef: { current: undefined },
    registerTableApi(key, api) {
      // 首个注册的表格作为主表，供没有 ActionScope 的工具栏动作解析 gridApi / selectedRows。
        if (api) {
          tableApis.set(key, api);
          if (!primaryTableKey) primaryTableKey = key;
        } else {
          tableApis.delete(key);
          if (primaryTableKey === key) {
            primaryTableKey = tableApis.keys().next().value;
          }
        }
      },
    getGridApi(key) {
      // 寻址顺序：显式 key → 主表 → 默认 key → 唯一表。
        const resolved =
          key ??
          primaryTableKey ??
          (tableApis.size === 1 ? tableApis.keys().next().value : undefined);
        return resolved ? tableApis.get(resolved) : undefined;
      },
    getSelectedRows(key) {
      // 与 getGridApi 同样的寻址规则，读取对应表的勾选行。
        const resolved =
          key ??
          primaryTableKey ??
          (tableApis.size === 1 ? tableApis.keys().next().value : undefined);
        return resolved ? store.getState().selectedRowsByTable[resolved] ?? [] : [];
      },
      setPollingHandle(handle) {
        runtime.handles.polling = handle;
      },
    },
    configure,
    releaseController,
    refresh,
    search,
    changePage,
    resetSearch,
  };

  if (autoRegister) attachPageRuntime(dataPool, path, runtime);
  return runtime;
}

/** 当前自定义节点所在页面的数据池路径。 */
export function usePageNodePath(): string {
  return usePageRuntime().path;
}
