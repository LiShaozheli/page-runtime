import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PageStoreProvider,
  createInitialPageStoreState,
  createPageStore,
  useOptionalPageStoreSelector,
  usePageStore,
  usePageStoreActions,
} from '../src/components/PageComponent/StoreContext';

afterEach(() => cleanup());

describe('createPageStore', () => {
  it('creates the initial page state and merges patches immutably', () => {
    const store = createPageStore({ activeTabKey: 'ledger' });
    expect(store.getState()).toMatchObject({
      ...createInitialPageStoreState(),
      activeTabKey: 'ledger',
    });
    const before = store.getState();
    store.actions.setDataSource({ page: [{ id: 'L001' }], totalCount: 1 });
    expect(before.dataSource).toBeUndefined();
    expect(store.getState().dataSource).toEqual({
      page: [{ id: 'L001' }],
      totalCount: 1,
    });
    store.actions.setState((state) => ({ loading: !state.loading }));
    expect(store.getState().loading).toBe(true);
  });

  it('notifies subscribers until they unsubscribe', () => {
    const store = createPageStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.actions.setLoading(true);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.actions.setLoading(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('supports pagination values and updater functions', () => {
    const store = createPageStore();
    store.actions.setPagination({ page: 0, pageSize: 10 });
    store.actions.setPagination((previous) => ({
      ...(previous || { page: 0, pageSize: 10 }),
      page: (previous?.page || 0) + 1,
    }));
    expect(store.getState().paginationParams).toEqual({ page: 1, pageSize: 10 });
  });

  it('resetPageData clears request data and runtime handles but keeps the active tab', () => {
    const store = createPageStore({ activeTabKey: 'overview' });
    store.actions.setState({
      loading: true,
      dataSource: { page: [] },
      datas: [{ id: 1 }],
      totalCount: 3,
      paginationParams: { page: 2, pageSize: 20 },
      searchFormData: { keyword: '远山' },
      polling: { data: 1, run: () => undefined, cancel: () => undefined },
    });
    store.actions.resetPageData();
    expect(store.getState()).toMatchObject({
      activeTabKey: 'overview',
      loading: false,
      dataSource: undefined,
      datas: undefined,
      totalCount: 0,
      paginationParams: undefined,
      searchFormData: {},
      polling: undefined,
    });
  });
});

function Status() {
  const loading = usePageStore((state) => state.loading);
  const keyword = usePageStore((state) => state.searchFormData.keyword);
  const total = usePageStore((state) => state.totalCount);
  return (
    <div data-testid="status">
      {loading ? 'loading' : 'idle'}|{keyword || 'all'}|{total}
    </div>
  );
}

function Controls() {
  const actions = usePageStoreActions();
  return (
    <button
      type="button"
      onClick={() =>
        actions.setState({
          loading: false,
          totalCount: 5,
          searchFormData: { keyword: '远山' },
        })
      }
    >
      search
    </button>
  );
}

describe('page store React hooks', () => {
  it('lets sibling nodes share state through selectors and actions without props', () => {
    render(
      <PageStoreProvider initialState={{ searchFormData: {}, totalCount: 26 }}>
        <Status />
        <Controls />
      </PageStoreProvider>,
    );
    expect(screen.getByTestId('status').textContent).toBe('idle|all|26');
    fireEvent.click(screen.getByRole('button', { name: 'search' }));
    expect(screen.getByTestId('status').textContent).toBe('idle|远山|5');
  });

  it('returns undefined from the optional selector outside a provider', () => {
    function Outside() {
      const value = useOptionalPageStoreSelector((state) => state.activeTabKey);
      return <span data-testid="outside">{value === undefined ? 'none' : value}</span>;
    }
    render(<Outside />);
    expect(screen.getByTestId('outside').textContent).toBe('none');
  });

  it('scopes nested providers so inner selectors read the nearest page store', () => {
    function TabReader({ id }: { id: string }) {
      const activeTab = usePageStore((state) => state.activeTabKey);
      return <span data-testid={id}>{activeTab}</span>;
    }
    render(
      <PageStoreProvider initialState={{ activeTabKey: 'outer' }}>
        <TabReader id="outer" />
        <PageStoreProvider initialState={{ activeTabKey: 'inner' }}>
          <TabReader id="inner" />
        </PageStoreProvider>
      </PageStoreProvider>,
    );
    expect(screen.getByTestId('outer').textContent).toBe('outer');
    expect(screen.getByTestId('inner').textContent).toBe('inner');
  });

  it('keeps derived object selectors stable when an unrelated state field changes', () => {
    let renders = 0;
    function Derived() {
      const values = usePageStore((state) => ({
        loading: state.loading,
        total: state.totalCount,
      }));
      renders += 1;
      return (
        <span data-testid="derived">
          {values.loading ? 'loading' : 'idle'}|{values.total}
        </span>
      );
    }
    function UnrelatedUpdate() {
      const actions = usePageStoreActions();
      return (
        <button
          type="button"
          onClick={() => actions.setDataSource({ page: [] })}
        >
          update unrelated field
        </button>
      );
    }
    render(
      <PageStoreProvider initialState={{ loading: false, totalCount: 3 }}>
        <Derived />
        <UnrelatedUpdate />
      </PageStoreProvider>,
    );
    const before = renders;
    fireEvent.click(screen.getByRole('button', { name: 'update unrelated field' }));
    expect(screen.getByTestId('derived').textContent).toBe('idle|3');
    expect(renders).toBe(before);
  });
});
