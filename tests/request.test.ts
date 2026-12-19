import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  executeRequest,
  getRequestTransport,
  setRequestTransport,
} from '../src/runtime/request';
import { createActionContext, createPageRuntime } from '../src/runtime/store';
import type { ActionRequestContext, RequestOptions } from '../src/runtime/types';

const defaultTransport = getRequestTransport();

function response(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: { get: () => 'application/json' },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  } as unknown as Response;
}

afterEach(() => {
  setRequestTransport(defaultTransport);
});

describe('executeRequest unified contract', () => {
  it('runs a descriptor request with query built from the same context', async () => {
    const calls: { url: string; options: RequestOptions }[] = [];
    setRequestTransport(async (url, options) => {
      calls.push({ url, options });
      return response([{ id: 1 }]);
    });
    const runtime = createPageRuntime({
      formData: { keyword: '示例', status: 'active' },
    });
    runtime.actions.setDataSource([{ id: 9 }]);
    const ctx = createActionContext(runtime, { arg: { page: 0, pageSize: 10 } });
    const result = await executeRequest(
      {
        url: '/api/items',
        method: 'GET',
        query: (requestCtx) => ({
          keyword: requestCtx.formData.keyword,
          status: requestCtx.formData.status,
          page: (requestCtx.arg as { page: number }).page,
        }),
      },
      ctx,
    );
    expect(result).toEqual({ ok: true, data: [{ id: 1 }] });
    expect(calls[0].url).toBe('/api/items?keyword=%E7%A4%BA%E4%BE%8B&status=active&page=0');
    expect(calls[0].options.method).toBe('GET');
  });

  it('serializes a descriptor POST body from context', async () => {
    const calls: { url: string; options: RequestOptions }[] = [];
    setRequestTransport(async (url, options) => {
      calls.push({ url, options });
      return response({ id: 10 });
    });
    const runtime = createPageRuntime({ formData: { keyword: 'abc' } });
    const ctx = createActionContext(runtime, { arg: { name: '新台账' } });
    const result = await executeRequest(
      {
        url: '/api/items',
        method: 'POST',
        body: (requestCtx: ActionRequestContext) => ({ ...(requestCtx.arg as object) }),
      },
      ctx,
    );
    expect(result.ok).toBe(true);
    expect(calls[0].url).toBe('/api/items');
    expect(calls[0].options.method).toBe('POST');
    expect(calls[0].options.body).toBe(JSON.stringify({ name: '新台账' }));
    expect(calls[0].options.headers?.['Content-Type']).toBe('application/json');
  });

  it('passes the complete context to function requests (arg included)', async () => {
    const runtime = createPageRuntime({
      formData: { keyword: 'abc' },
      selectedRowsByTable: { grid: [{ id: 1 }] },
    });
    runtime.actions.setDataSource([{ id: 2 }]);
    const fakeApi = { id: 'api' };
    runtime.handles.registerTableApi('grid', fakeApi as never);
    const ctx = createActionContext(runtime, {
      arg: { id: 7 },
      record: { id: 7 },
      tableKey: 'grid',
    });
    const fn = vi.fn(async (requestCtx: import('../src/runtime/types').ActionRequestContext) => ({
      ok: true as const,
      data: { seen: requestCtx.formData.keyword },
    }));
    const result = await executeRequest(fn, ctx);
    expect(result).toEqual({ ok: true, data: { seen: 'abc' } });
    const received = fn.mock.calls[0][0];
    expect(received.arg).toEqual({ id: 7 });
    expect(received.record).toEqual({ id: 7 });
    expect(received.formData).toEqual({ keyword: 'abc' });
    expect(received.dataSource).toEqual([{ id: 2 }]);
    expect(received.selectedRows).toEqual([{ id: 1 }]);
    expect(received.tableKey).toBe('grid');
    expect(received.gridApi).toBe(fakeApi);
  });

  it('wraps a raw function return and keeps explicit error results', async () => {
    const runtime = createPageRuntime();
    const ctx = createActionContext(runtime);
    expect(await executeRequest(async () => ({ a: 1 }), ctx)).toEqual({
      ok: true,
      data: { a: 1 },
    });
    expect(
      await executeRequest(async () => ({ ok: false, error: 'x', message: '失败' }), ctx),
    ).toEqual({ ok: false, error: 'x', message: '失败' });
  });

  it('normalizes thrown errors and HTTP failures without throwing', async () => {
    const runtime = createPageRuntime();
    const ctx = createActionContext(runtime);
    const thrown = await executeRequest(async () => {
      throw new Error('网络异常');
    }, ctx);
    expect(thrown).toMatchObject({ ok: false, message: '网络异常' });

    setRequestTransport(async () => response({ message: '没有权限' }, 403));
    const httpError = await executeRequest({ url: '/api/secret' }, ctx);
    expect(httpError).toMatchObject({ ok: false, message: '没有权限' });
  });

  it('attaches Content-Disposition filename to blob responses', async () => {
    const blob = new Blob(['code,name\nL001,示例一号'], { type: 'text/csv' });
    setRequestTransport(async () =>
      ({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: {
          get: (name: string) =>
            name.toLowerCase() === 'content-disposition'
              ? "attachment; filename*=UTF-8''%E5%8F%B0%E8%B4%A6%E5%90%8D%E5%8D%95.csv"
              : null,
        },
        blob: async () => blob,
      }) as unknown as Response,
    );
    const runtime = createPageRuntime();
    const result = await executeRequest(
      { url: '/api/export', method: 'GET', responseType: 'blob' },
      createActionContext(runtime),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBeInstanceOf(Blob);
      expect((result.data as Blob & { filename?: string }).filename).toBe('台账名单.csv');
    }
  });
});
