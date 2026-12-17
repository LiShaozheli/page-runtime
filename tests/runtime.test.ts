import { describe, expect, it, vi } from 'vitest';
import { createPageRuntime, extractRows, extractTotalCount } from '../src/runtime/store';
import type { ActionRequestContext, RequestResult } from '../src/runtime/types';

describe('createPageRuntime', () => {
  it('owns typed page state and resets data while keeping tab/page size', () => {
    const runtime = createPageRuntime({
      activeTabKey: '1',
      dataSource: [{ id: 1 }],
      totalCount: 1,
      pagination: { page: 2, pageSize: 50 },
      formData: { keyword: 'a' },
      selectedRowsByTable: { main: [{ id: 1 }] },
    });
    expect(runtime.store.getState()).toMatchObject({
      activeTabKey: '1',
      dataSource: [{ id: 1 }],
      totalCount: 1,
      pagination: { page: 2, pageSize: 50 },
      formData: { keyword: 'a' },
      selectedRowsByTable: { main: [{ id: 1 }] },
    });

    runtime.actions.setError('failed');
    runtime.actions.resetPageData();
    expect(runtime.store.getState()).toMatchObject({
      activeTabKey: '1',
      loading: false,
      dataSource: undefined,
      listData: [],
      totalCount: 0,
      pagination: { page: 0, pageSize: 50 },
      formData: {},
      selectedRowsByTable: {},
      error: null,
    });
  });

  it('keeps separate runtimes isolated (page-scoped state)', () => {
    const left = createPageRuntime({ formData: { keyword: 'left' } });
    const right = createPageRuntime({ formData: { keyword: 'right' } });
    left.actions.setDataSource([{ id: 'L' }]);
    left.actions.setSelectedRows('main', [{ id: 'L' }]);
    expect(right.store.getState().dataSource).toBeUndefined();
    expect(right.store.getState().selectedRowsByTable).toEqual({});
    expect(right.store.getState().formData).toEqual({ keyword: 'right' });
  });

  it('runs page request, pagination, search and list requests through commands', async () => {
    const seen: ActionRequestContext[] = [];
    const runtime = createPageRuntime();
    runtime.configure({
      defaultPageSize: 10,
      request: async (ctx) => {
        seen.push(ctx);
        const arg = ctx.arg as { page: number; pageSize: number; keyword?: string };
        return {
          ok: true,
          data: {
            rows: [{ id: arg.page * arg.pageSize + 1, keyword: arg.keyword }],
            totalCount: 42,
          },
        };
      },
      requestList: [async () => ['字典A'], async () => ['字典B']],
    });

    await runtime.refresh({ reloadList: true });
    expect(seen[0].arg).toEqual({ page: 0, pageSize: 10 });
    expect(runtime.store.getState()).toMatchObject({
      loading: false,
      totalCount: 42,
      listData: [['字典A'], ['字典B']],
      dataSource: { rows: [{ id: 1, keyword: undefined }], totalCount: 42 },
    });

    await runtime.search({ keyword: '远山' });
    expect(seen.at(-1)?.arg).toEqual({ page: 0, pageSize: 10, keyword: '远山' });
    expect(runtime.store.getState().formData).toEqual({ keyword: '远山' });

    await runtime.changePage(2, 50);
    expect(seen.at(-1)?.arg).toEqual({ page: 2, pageSize: 50, keyword: '远山' });
    expect(runtime.store.getState().pagination).toEqual({ page: 2, pageSize: 50 });
  });

  it('records request failure and keeps previous data', async () => {
    const runtime = createPageRuntime({ dataSource: [{ id: 'old' }] });
    runtime.configure({
      request: async () => ({ ok: false, error: new Error('boom'), message: '服务不可用' }),
    });
    const result: RequestResult = await runtime.refresh().then(() => ({
      ok: true,
      data: runtime.store.getState().error,
    }));
    expect(result.ok).toBe(true);
    expect(runtime.store.getState()).toMatchObject({
      loading: false,
      error: '服务不可用',
      dataSource: [{ id: 'old' }],
    });
  });

  it('reads page data rows and totalCount canonically', () => {
    expect(extractRows([{ id: 1 }, null, { id: 2 }])).toEqual([{ id: 1 }, { id: 2 }]);
    expect(extractRows({ rows: [{ id: 1 }], totalCount: 1 })).toEqual([{ id: 1 }]);
    expect(extractRows({ dataKey: { rows: [{ id: 3 }] } }, 'dataKey')).toEqual([{ id: 3 }]);
    expect(extractTotalCount({ rows: [{ id: 1 }], totalCount: 9 })).toBe(9);
    expect(extractTotalCount([{ id: 1 }, { id: 2 }])).toBe(2);
  });

  it('refresh resetPage option resets pagination before fetching', async () => {
    const runtime = createPageRuntime();
    const request = vi.fn(async (ctx: ActionRequestContext) => {
      const arg = ctx.arg as { page: number };
      return { ok: true as const, data: { rows: [], totalCount: 100, page: arg.page } };
    });
    runtime.actions.setPagination({ page: 3, pageSize: 20 });
    runtime.configure({ request });
    await runtime.refresh();
    expect(request.mock.calls[0][0].arg).toMatchObject({ page: 3, pageSize: 20 });
    await runtime.refresh({ resetPage: true });
    expect(request.mock.calls[1][0].arg).toMatchObject({ page: 0, pageSize: 20 });
  });

  it('keys selection and grid APIs by tableKey, and resolves the primary table for toolbar actions', () => {
    const runtime = createPageRuntime();
    const apiA = { id: 'api-a' };
    const apiB = { id: 'api-b' };
    runtime.handles.registerTableApi('left', apiA as never);
    runtime.handles.registerTableApi('right', apiB as never);
    runtime.actions.setSelectedRows('left', [{ id: 'L' }]);
    runtime.actions.setSelectedRows('right', [{ id: 'R' }]);
    expect(runtime.handles.getSelectedRows('left')).toEqual([{ id: 'L' }]);
    expect(runtime.handles.getSelectedRows('right')).toEqual([{ id: 'R' }]);
    expect(runtime.handles.getSelectedRows()).toEqual([{ id: 'L' }]);
    expect(runtime.handles.getGridApi()).toBe(apiA);
    expect(runtime.handles.getGridApi('right')).toBe(apiB);
    runtime.handles.registerTableApi('left', null);
    expect(runtime.handles.getGridApi()).toBe(apiB);
    expect(runtime.handles.getSelectedRows()).toEqual([{ id: 'R' }]);
  });

  it('aborts the previous page request and ignores its stale result', async () => {
    const runtime = createPageRuntime();
    let firstSignal: AbortSignal | undefined;
    const request = vi.fn(async (ctx: ActionRequestContext) => {
      const page = (ctx.arg as { page: number }).page;
      if (page === 0) {
        firstSignal = ctx.signal;
        return await new Promise<RequestResult>((resolve) => {
          ctx.signal?.addEventListener('abort', () =>
            resolve({ ok: false, error: null, message: '已取消' }),
          );
        });
      }
      return { ok: true as const, data: { rows: [{ id: 'page-2' }], totalCount: 1 } };
    });
    runtime.configure({ request });
    const first = runtime.refresh();
    const second = runtime.changePage(1, 20);
    await second;
    await first;
    expect(request.mock.calls[0][0].signal?.aborted).toBe(true);
    expect(firstSignal?.aborted).toBe(true);
    expect(runtime.store.getState().dataSource).toEqual({
      rows: [{ id: 'page-2' }],
      totalCount: 1,
    });
  });

  it('drops stale requestList results when a newer list request wins', async () => {
    const runtime = createPageRuntime();
    const pending: Array<{ resolve: (value: { ok: true; data: string[] }) => void }> = [];
    runtime.configure({
      requestList: [
        async () =>
          await new Promise<{ ok: true; data: string[] }>((resolve) => {
            pending.push({ resolve });
          }),
      ],
    });
    const first = runtime.refresh({ reloadList: true });
    await Promise.resolve();
    const second = runtime.refresh({ reloadList: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(pending.length).toBeGreaterThanOrEqual(2);
    pending[0].resolve({ ok: true, data: ['stale'] });
    pending[1].resolve({ ok: true, data: ['fresh'] });
    await Promise.all([first, second]);
    expect(runtime.store.getState().listData).toEqual([['fresh']]);
  });
});
