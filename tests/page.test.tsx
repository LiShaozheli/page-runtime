import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ReportPage,
  getRequestTransport,
  setRequestTransport,
  usePageState,
} from '../src/index';

function PollingProbe() {
  const data = usePageState((state) => state.pollingData);
  const running = usePageState((state) => state.pollingRunning);
  return (
    <div data-testid="polling-probe">{JSON.stringify({ data, running })}</div>
  );
}

describe('ReportPage error surface', () => {
  it('shows page request failures in the page error banner', async () => {
    render(
      <ReportPage
        page={{
          name: 'broken',
          title: '出错页面',
          request: async () => ({
            ok: false,
            error: new Error('boom'),
            message: '服务不可用',
          }),
          content: [{ type: 'divider' }],
        }}
      />,
    );
    const banner = await screen.findByTestId('page-runtime-error');
    expect(banner.textContent).toContain('服务不可用');
    await waitFor(() => expect(screen.getByText('出错页面')).toBeTruthy());
  });

  it('exposes polling results and running state as reactive page state', async () => {
    let count = 0;
    const pollingRequest = vi.fn(async () => ({
      ok: true as const,
      data: { tick: ++count },
    }));
    render(
      <ReportPage
        page={{
          name: 'polling',
          title: '轮询页面',
          polling: { request: pollingRequest, intervalMs: 40 },
          content: [{ type: 'node', render: () => <PollingProbe /> }],
        }}
      />,
    );
    await waitFor(
      () => {
        expect(screen.getByTestId('polling-probe').textContent).toContain('"tick":1');
      },
      { timeout: 3000 },
    );
    expect(pollingRequest).toHaveBeenCalledTimes(1);
    await waitFor(
      () => {
        expect(screen.getByTestId('polling-probe').textContent).toContain('"tick":2');
      },
      { timeout: 3000 },
    );
    expect(screen.getByTestId('polling-probe').textContent).toContain('"running":false');
  });

  it('uses a per-page transport without touching the global transport', async () => {
    const previous = getRequestTransport();
    const globalTransport = vi.fn(async () => {
      throw new Error('global transport should not be used');
    });
    setRequestTransport(globalTransport);
    const localTransport = vi.fn(
      async (_url: string, _options?: unknown) =>
        ({
          ok: true,
          status: 200,
          statusText: 'OK',
          headers: { get: () => 'application/json' },
          text: async () => JSON.stringify({ rows: [{ id: 'local-row' }], totalCount: 1 }),
        }) as unknown as Response,
    );
    try {
      render(
        <ReportPage
          transport={localTransport}
          page={{
            name: 'isolated',
            title: '独立传输层',
            request: { url: '/api/local', method: 'GET' },
            content: [{ type: 'divider' }],
          }}
        />,
      );
      await waitFor(() => expect(localTransport).toHaveBeenCalledTimes(1));
      expect(globalTransport).not.toHaveBeenCalled();
      expect(localTransport.mock.calls[0][0]).toBe('/api/local');
    } finally {
      setRequestTransport(previous);
    }
  });
});
