import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReportPage, usePageState } from '../src/index';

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
});
