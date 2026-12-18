import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ReportPage,
  createActionContext,
  createPageRuntime,
  createSharedStore,
  useSharedActions,
  useSharedState,
} from '../src/index';
import type { PageConfig } from '../src/index';

function ParentProbe() {
  const customer = useSharedState((values) => String(values.customer ?? ''));
  const actions = useSharedActions();
  return (
    <div>
      <span data-testid="parent-value">{customer}</span>
      <button onClick={() => actions.set('customer', '父级修改')}>父改</button>
    </div>
  );
}

function ChildProbe() {
  const customer = useSharedState((values) => String(values.customer ?? ''));
  const actions = useSharedActions();
  return (
    <div>
      <span data-testid="child-value">{customer}</span>
      <button onClick={() => actions.set('customer', '子级修改')}>子改</button>
    </div>
  );
}

describe('跨层级共享 store', () => {
  it('支持 get / set / update / patch / remove / reset / subscribe', () => {
    const shared = createSharedStore({ customer: '远山一号', amount: 100 });
    const listener = vi.fn();
    const unsubscribe = shared.actions.subscribe(listener);
    expect(shared.actions.get<string>('customer')).toBe('远山一号');
    shared.actions.set('customer', '稳健投资');
    expect(shared.actions.get('customer')).toBe('稳健投资');
    shared.actions.update('amount', (previous) => Number(previous) + 20);
    expect(shared.actions.get('amount')).toBe(120);
    shared.actions.patch({ riskLevel: 'R1', note: '备注' });
    expect(shared.actions.get('riskLevel')).toBe('R1');
    expect(shared.actions.get('note')).toBe('备注');
    shared.actions.remove('note');
    expect(shared.actions.get('note')).toBeUndefined();
    expect(listener).toHaveBeenCalled();
    unsubscribe();
    shared.actions.reset({ customer: '已重置' });
    expect(shared.store.getState()).toEqual({ customer: '已重置' });
  });

  it('runtime 与 ActionRequestContext 持有同一份共享 store', () => {
    const shared = createSharedStore({ seed: 1 });
    const runtime = createPageRuntime(undefined, { shared });
    expect(runtime.shared).toBe(shared);
    expect(createActionContext(runtime).shared).toBe(shared);
    expect(runtime.shared.actions.get('seed')).toBe(1);
  });

  it('根 ReportPage 创建共享 store，嵌套 GridLayout 子页面自动继承并实时双向同步', async () => {
    const page: PageConfig = {
      name: 'shared-root',
      content: [
        { type: 'node', render: () => <ParentProbe /> },
        {
          type: 'gridLayout',
          columns: [
            {
              page: {
                name: 'shared-child',
                content: [{ type: 'node', render: () => <ChildProbe /> }],
              },
            },
          ],
        },
      ],
    };
    render(<ReportPage sharedState={{ customer: '初始客户' }} page={page} />);
    await waitFor(() => {
      expect(screen.getByTestId('parent-value').textContent).toBe('初始客户');
      expect(screen.getByTestId('child-value').textContent).toBe('初始客户');
    });
    fireEvent.click(screen.getByText('子改'));
    await waitFor(() => {
      expect(screen.getByTestId('parent-value').textContent).toBe('子级修改');
      expect(screen.getByTestId('child-value').textContent).toBe('子级修改');
    });
    fireEvent.click(screen.getByText('父改'));
    await waitFor(() => {
      expect(screen.getByTestId('parent-value').textContent).toBe('父级修改');
      expect(screen.getByTestId('child-value').textContent).toBe('父级修改');
    });
  });
});
