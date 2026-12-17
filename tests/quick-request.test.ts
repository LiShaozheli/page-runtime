import { describe, expect, it, vi } from 'vitest';
import {
  quickRequest,
  quickRquest,
  setRequestTransport,
} from '../src/components/PageComponent/QuickRequest';

const installTransport = () => {
  const transport = vi.fn(async (url: string, options: Record<string, any>) => ({
    error: false,
    data: { url, options },
  }));
  setRequestTransport(transport);
  return transport;
};

describe('QuickRequest dual channel', () => {
  it('keeps quickRequest as an alias of quickRquest', () => {
    expect(quickRequest).toBe(quickRquest);
  });

  it('calls a function request with payload, request options and message api', async () => {
    const fn = vi.fn(async (params: any, options: any) => ({
      error: false,
      data: { params, options },
    }));
    const ctx = { source: 'test' };
    const result = await quickRquest(fn, { id: 7 }, ctx, {
      headers: { 'x-trace': '1' },
    });
    expect(result).toEqual({
      error: false,
      data: {
        params: { id: 7 },
        options: { headers: { 'x-trace': '1' } },
      },
    });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0]).toEqual({ id: 7 });
  });

  it('sends a POST request descriptor through the configured transport', async () => {
    const transport = installTransport();
    const result = await quickRquest(
      { url: '/api/ledger', method: 'POST' },
      { page: 0, keyword: '远山' },
      { formData: { keyword: '远山' } },
      { headers: { 'x-token': 'host-token' } },
    );
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, options] = transport.mock.calls[0];
    expect(url).toBe('/api/ledger');
    expect(options.method).toBe('POST');
    expect(options.data).toEqual({ page: 0, keyword: '远山' });
    expect(options.headers).toEqual({
      'Content-Type': 'application/json',
      'x-token': 'host-token',
    });
    expect(result).toMatchObject({
      error: false,
      data: { url: '/api/ledger' },
    });
  });

  it('uses query params for GET request descriptors', async () => {
    const transport = installTransport();
    await quickRquest(
      { url: '/api/ledger', method: 'GET' },
      { page: 1, pageSize: 10 },
    );
    const [url, options] = transport.mock.calls[0];
    expect(url).toBe('/api/ledger');
    expect(options.method).toBe('GET');
    expect(options.params).toEqual({ page: 1, pageSize: 10 });
    expect(options.data).toBeUndefined();
  });

  it('supports pathParams, requestPreProcess body/params and requestPostProcess', async () => {
    const transport = installTransport();
    const request = {
      url: '/api/ledger',
      method: 'POST',
      pathParams: (params: any) => `/${params.id}`,
      requestPreProcess: (params: any) => ({
        body: { keyword: params.keyword?.trim() },
        params: { page: params.page },
      }),
      requestPostProcess: (data: any) => ({
        ...data,
        transformed: true,
      }),
    };
    const result = await quickRquest(request, {
      id: 5,
      keyword: '  远山  ',
      page: 2,
    });
    const [url, options] = transport.mock.calls[0];
    expect(url).toBe('/api/ledger/5');
    expect(options.data).toEqual({ keyword: '远山' });
    expect(options.params).toEqual({ page: 2 });
    expect((result as any).transformed).toBe(true);
  });

  it('short-circuits before transport when requestPreProcess returns error', async () => {
    const transport = installTransport();
    const result = await quickRquest(
      {
        url: '/api/ledger',
        requestPreProcess: () => ({ error: true, data: { reason: 'invalid' } }),
      },
      { id: 1 },
    );
    expect(transport).not.toHaveBeenCalled();
    expect(result).toEqual({ error: true, data: { reason: 'invalid' } });
  });

  it('does not run requestPostProcess when transport returns an error', async () => {
    const post = vi.fn((data: any) => data);
    setRequestTransport(async () => ({ error: true, message: 'network down' }));
    const result = await quickRquest(
      { url: '/api/ledger', requestPostProcess: post },
      { id: 1 },
    );
    expect(post).not.toHaveBeenCalled();
    expect(result).toEqual({ error: true, message: 'network down' });
  });

  it('handles a serializable request descriptor with no functions', async () => {
    const transport = installTransport();
    const serializableRequest = {
      url: '/api/ledger',
      method: 'GET',
      headers: { 'x-source': 'ai-config' },
    };
    await quickRquest(serializableRequest, { page: 0 }, undefined, {
      headers: { 'x-override': 'yes' },
    });
    const [url, options] = transport.mock.calls[0];
    expect(url).toBe('/api/ledger');
    expect(options.method).toBe('GET');
    expect(options.headers).toMatchObject({
      'x-source': 'ai-config',
      'x-override': 'yes',
    });
  });
});
