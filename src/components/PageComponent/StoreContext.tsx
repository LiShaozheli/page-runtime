import type { ProFormInstance } from '@ant-design/pro-components';
import type { GridApi } from 'ag-grid-community';
import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

export type PagePagination = {
  page: number;
  pageSize: number;
};

export type PagePollingState = {
  data: any;
  run: (...args: any[]) => any;
  cancel: () => void;
  [key: string]: any;
};

/**
 * State shared by every node inside one page (ReportPage / Modal / nested page).
 * Serializable business data lives in the well-known fields; host/runtime handles
 * are kept on the same object so selectors can read a consistent snapshot.
 */
export type PageStoreState = {
  activeTabKey: string;
  loading: boolean;
  dataSource: any;
  datas: any[] | undefined;
  totalCount: number;
  paginationParams?: PagePagination;
  searchFormData: Record<string, any>;
  gridApi?: GridApi;
  formRef?: ProFormInstance;
  polling?: PagePollingState;
  [key: string]: any;
};

export type PageStorePatch =
  | Partial<PageStoreState>
  | ((state: PageStoreState) => Partial<PageStoreState>);

export type PageStoreActions = {
  /** Merge a partial state patch (also accepts an updater function). */
  setState: (patch: PageStorePatch) => void;
  /** Replace the whole state (mainly used by hosts/tests). */
  replaceState: (next: PageStoreState) => void;
  /** Clear page request data when switching tabs/pages; runtime handles are cleared too. */
  resetPageData: (patch?: Partial<PageStoreState>) => void;
  setActiveTabKey: (key: string) => void;
  setLoading: (loading: boolean) => void;
  setDataSource: (dataSource: any) => void;
  setDatas: (datas: any[] | undefined) => void;
  setTotalCount: (totalCount: number) => void;
  setPagination: (
    next: PagePagination | ((previous: PagePagination | undefined) => PagePagination),
  ) => void;
  setSearchFormData: (data: Record<string, any>) => void;
  setGridApi: (gridApi: GridApi | undefined) => void;
  setFormRef: (formRef: ProFormInstance | undefined) => void;
  setPolling: (polling: PagePollingState | undefined) => void;
};

export type PageStoreListener = () => void;

export type PageStore = {
  getState: () => PageStoreState;
  subscribe: (listener: PageStoreListener) => () => void;
  actions: PageStoreActions;
};

export const createInitialPageStoreState = (): PageStoreState => ({
  activeTabKey: '0',
  loading: false,
  dataSource: undefined,
  datas: undefined,
  totalCount: 0,
  paginationParams: undefined,
  searchFormData: {},
  gridApi: undefined,
  formRef: undefined,
  polling: undefined,
});

/**
 * Minimal external store built on plain JS + subscribe. It intentionally has no
 * dependency on React so it can be tested or driven from host code directly.
 */
export function createPageStore(
  initialState?: Partial<PageStoreState>,
): PageStore {
  let state: PageStoreState = {
    ...createInitialPageStoreState(),
    ...(initialState || {}),
  };
  const listeners = new Set<PageStoreListener>();

  const getState = () => state;

  const subscribe = (listener: PageStoreListener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const setState = (patchOrUpdater: PageStorePatch) => {
    const patch =
      typeof patchOrUpdater === 'function'
        ? patchOrUpdater(state)
        : patchOrUpdater;
    if (!patch) return;
    const next = { ...state, ...patch };
    state = next;
    listeners.forEach((listener) => listener());
  };

  const actions: PageStoreActions = {
    setState,
    replaceState(next) {
      state = { ...next };
      listeners.forEach((listener) => listener());
    },
    resetPageData(patch) {
      setState({
        activeTabKey: state.activeTabKey,
        loading: false,
        dataSource: undefined,
        datas: undefined,
        totalCount: 0,
        paginationParams: undefined,
        searchFormData: {},
        gridApi: undefined,
        formRef: undefined,
        polling: undefined,
        ...(patch || {}),
      });
    },
    setActiveTabKey(key) {
      setState({ activeTabKey: key });
    },
    setLoading(loading) {
      setState({ loading });
    },
    setDataSource(dataSource) {
      setState({ dataSource });
    },
    setDatas(datas) {
      setState({ datas });
    },
    setTotalCount(totalCount) {
      setState({ totalCount });
    },
    setPagination(next) {
      setState((previous) => ({
        paginationParams:
          typeof next === 'function'
            ? next(previous.paginationParams)
            : next,
      }));
    },
    setSearchFormData(searchFormData) {
      setState({ searchFormData });
    },
    setGridApi(gridApi) {
      setState({ gridApi });
    },
    setFormRef(formRef) {
      setState({ formRef });
    },
    setPolling(polling) {
      setState({ polling });
    },
  };

  return { getState, subscribe, actions };
}

const PageStoreContext = createContext<PageStore | null>(null);

export function PageStoreProvider({
  store,
  initialState,
  children,
}: {
  store?: PageStore;
  initialState?: Partial<PageStoreState>;
  children: React.ReactNode;
}) {
  const [fallbackStore] = useState(() => createPageStore(initialState));
  return (
    <PageStoreContext.Provider value={store || fallbackStore}>
      {children}
    </PageStoreContext.Provider>
  );
}

/** Optional store lookup for components that can also be used standalone. */
export function useOptionalPageStore(): PageStore | null {
  return useContext(PageStoreContext);
}

function useStoreSnapshot<T>(
  store: PageStore | null,
  selector: (state: PageStoreState) => T,
  fallback: T,
): T {
  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const cacheRef = useRef<{ state: PageStoreState | null; value: T }>({
    state: null,
    value: fallback,
  });

  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      store ? store.subscribe(onStoreChange) : () => undefined,
    [store],
  );

  const getSnapshot = useCallback(() => {
    if (!store) return fallback;
    const state = store.getState();
    const cached = cacheRef.current;
    if (cached.state === state) return cached.value;
    const value = selectorRef.current(state);
    cacheRef.current = { state, value };
    return value;
  }, [store, fallback]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Subscribe to a slice of the nearest page store.
 * Selectors should return a primitive or a stable slice; the hook caches by
 * state identity so a selector returning an object does not loop while state
 * is unchanged.
 */
export function usePageStore<T = PageStoreState>(
  selector: (state: PageStoreState) => T = (state) => state as unknown as T,
): T {
  const store = useOptionalPageStore();
  const value = useStoreSnapshot(store, selector, undefined as T);
  if (!store) {
    throw new Error(
      'usePageStore must be used inside <ReportPage> or <PageStoreProvider>',
    );
  }
  return value;
}

/** Selector that returns undefined when the component is rendered outside a page store. */
export function useOptionalPageStoreSelector<T>(
  selector: (state: PageStoreState) => T,
): T | undefined {
  return useStoreSnapshot(useOptionalPageStore(), selector, undefined);
}

/** Stable action creators for the nearest page store. */
export function usePageStoreActions(): PageStoreActions {
  const store = useOptionalPageStore();
  if (!store) {
    throw new Error(
      'usePageStoreActions must be used inside <ReportPage> or <PageStoreProvider>',
    );
  }
  return store.actions;
}

/** Access the store instance itself (getState/subscribe/actions). */
export function usePageStoreApi(): PageStore {
  const store = useOptionalPageStore();
  if (!store) {
    throw new Error(
      'usePageStoreApi must be used inside <ReportPage> or <PageStoreProvider>',
    );
  }
  return store;
}

// ---------------------------------------------------------------------------
// Backwards-compatible exports from the early StoreContext prototype.
// ---------------------------------------------------------------------------

/** @deprecated Use PageStoreProvider / ReportPage instead. */
export function StoreProvider({
  children,
  initialState,
}: {
  children: React.ReactNode;
  initialState?: Record<string, any>;
}) {
  return (
    <PageStoreProvider initialState={initialState as Partial<PageStoreState>}>
      {children}
    </PageStoreProvider>
  );
}

/** @deprecated Use usePageStore(selector). */
export function useStore(): Record<string, any> {
  return useOptionalPageStoreSelector((state) => state) || {};
}

/** @deprecated Use usePageStoreActions(). */
export function useStoreDispatch() {
  const actions = useOptionalPageStore()?.actions;
  return (action: { type: string; key?: string; value?: any }) => {
    if (!actions) return;
    switch (action.type) {
      case 'added':
      case 'updated':
        if (action.key) actions.setState({ [action.key]: action.value });
        break;
      case 'removed':
        if (action.key) actions.setState({ [action.key]: undefined });
        break;
      case 'reset':
        actions.resetPageData();
        break;
      default:
        break;
    }
  };
}
