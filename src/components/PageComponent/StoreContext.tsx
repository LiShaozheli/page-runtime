import type { ProFormInstance } from '@ant-design/pro-components';
import type { GridApi } from 'ag-grid-community';
import React, { createContext, useContext, useState } from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { createStore } from 'zustand/vanilla';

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

export type PageStoreListener = (
  state: PageStoreState,
  previousState: PageStoreState,
) => void;

export type PageStore = {
  getState: () => PageStoreState;
  getInitialState: () => PageStoreState;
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
 * Create one page-level store with Zustand's vanilla store.
 *
 * The core API stays framework-agnostic (`getState` / `subscribe` / `actions`),
 * so hosts and unit tests can drive it without React; components subscribe via
 * `usePageStore` below, which binds Zustand's React adapter to the store chosen
 * by the nearest PageStoreProvider.
 */
export function createPageStore(
  initialState?: Partial<PageStoreState>,
): PageStore {
  const initial: PageStoreState = {
    ...createInitialPageStoreState(),
    ...(initialState || {}),
  };
  const api = createStore<PageStoreState>()(() => initial);

  const setState = (patchOrUpdater: PageStorePatch) => {
    const patch =
      typeof patchOrUpdater === 'function'
        ? patchOrUpdater(api.getState())
        : patchOrUpdater;
    if (!patch) return;
    api.setState(patch);
  };

  const actions: PageStoreActions = {
    setState,
    replaceState(next) {
      api.setState({ ...next }, true);
    },
    resetPageData(patch) {
      setState({
        activeTabKey: api.getState().activeTabKey,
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

  return {
    getState: api.getState,
    getInitialState: api.getInitialState,
    subscribe: api.subscribe,
    actions,
  };
}

const PageStoreContext = createContext<PageStore | null>(null);

// Keeps hook calls unconditional when usePageStore is accidentally called
// outside a provider; the hook still throws a clear error in that case.
const EMPTY_STORE = createPageStore();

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

/**
 * Subscribe to a slice of the nearest page store through Zustand.
 * Selectors may return objects; useShallow keeps shallow-equal results stable so
 * derived object selectors do not trigger unnecessary re-renders or loops.
 */
export function usePageStore<T = PageStoreState>(
  selector: (state: PageStoreState) => T = (state) => state as unknown as T,
): T {
  const store = useOptionalPageStore();
  const shallowSelector = useShallow(selector);
  const value = useStore(store || EMPTY_STORE, shallowSelector);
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
  const store = useOptionalPageStore();
  const shallowSelector = useShallow((state: PageStoreState) =>
    store ? selector(state) : undefined,
  );
  return useStore(store || EMPTY_STORE, shallowSelector);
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
