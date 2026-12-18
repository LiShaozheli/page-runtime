import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ReportPage,
  createActionContext,
  createPageDataPool,
  createPageRuntime,
  useDataNodeValue,
  useDataPoolActions,
  useDataPoolState,
  usePageNodePath,
  usePageState,
} from '../src/index';
import type { PageConfig, PageState } from '../src/index';

const CHILD_A = 'root/content[1]/columns[0]';
const GRANDCHILD = `${CHILD_A}/content[1]/panels[0]`;
const CHILD_B = 'root/content[1]/columns[1]';

function makeState(patch: Partial<PageState> = {}): PageState {
  return {
    loading: false,
    dataSource: undefined,
    listData: [],
    totalCount: 0,
    pagination: { page: 0, pageSize: 20 },
    formData: {},
    selectedRowsByTable: {},
    pollingData: undefined,
    pollingRunning: false,
    error: null,
    activeTabKey: '0',
    ...patch,
  };
}

describe('PageDataPool 层级数据池', () => {
  it('树结构、节点 values、节点 state 的任意读写与订阅', () => {
    const pool = createPageDataPool();
    const listener = vi.fn();
    const unsubscribe = pool.store.subscribe(listener);
    pool.actions.registerNode({
      path: 'root',
      kind: 'root',
      title: '根页面',
      state: makeState(),
      values: { customer: '远山一号' },
    });
    pool.actions.registerNode({
      path: 'root/columns[0]',
      parentPath: 'root',
      kind: 'grid-column',
      state: makeState({ dataSource: { rows: [] } }),
    });
    const root = pool.actions.getNode('root');
    expect(root?.children).toEqual(['root/columns[0]']);
    expect(pool.store.getState().rootPaths).toEqual(['root']);
    expect(pool.actions.getNode('root/columns[0]')?.parentPath).toBe('root');
    expect(pool.actions.getNodeValue('root', 'customer')).toBe('远山一号');
    pool.actions.setNodeValue('root', 'customer', '稳健投资');
    pool.actions.updateNodeValue('root', 'customer', (v) => `${String(v)}-更新`);
    pool.actions.patchNodeValues('root', { risk: 'R1', note: '备注' });
    expect(pool.actions.getNodeValues('root')).toEqual({
      customer: '稳健投资-更新',
      risk: 'R1',
      note: '备注',
    });
    pool.actions.removeNodeValue('root', 'note');
    expect(pool.actions.getNodeValue('root', 'note')).toBeUndefined();
    expect(listener).toHaveBeenCalled();
    unsubscribe();

    pool.actions.setNodeDataSource('root/columns[0]', { rows: [1, 2] });
    expect(pool.actions.getNodeState('root/columns[0]')?.dataSource).toEqual({ rows: [1, 2] });
    pool.actions.patchNodeState('root/columns[0]', { loading: true, formData: { q: 'a' } });
    expect(pool.actions.getNodeState('root/columns[0]')?.loading).toBe(true);
    pool.actions.patchNodeFormData('root/columns[0]', { page: 2 });
    expect(pool.actions.getNodeState('root/columns[0]')?.formData).toEqual({ q: 'a', page: 2 });
    pool.actions.patchNodeState('root', (state) => ({ totalCount: state.totalCount + 3 }));
    expect(pool.actions.getNodeState('root')?.totalCount).toBe(3);
    pool.actions.updateNodeState('root', (state) => ({ ...state, error: '错误' }));
    expect(pool.actions.getNodeState('root')?.error).toBe('错误');

    pool.actions.unregisterNode('root');
    expect(pool.store.getState().nodes).toEqual({});
    expect(pool.store.getState().rootPaths).toEqual([]);
  });

  it('运行时 store 直接读写数据池节点，外部改节点 state 会触发运行时订阅，getRuntime/refreshNode 可用', async () => {
    const pool = createPageDataPool();
    const transport = vi.fn(async () =>
      new Response(JSON.stringify({ rows: [{ id: 1 }], total: 1 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const runtime = createPageRuntime(
      { pagination: { page: 0, pageSize: 20 } },
      { dataPool: pool, path: 'root', kind: 'root', values: { seed: 1 } },
    );
    expect(runtime.dataPool).toBe(pool);
    expect(runtime.path).toBe('root');
    expect(pool.actions.getNodeValue('root', 'seed')).toBe(1);
    const listener = vi.fn();
    runtime.store.subscribe(listener);
    runtime.actions.setDataSource({ rows: [1] });
    expect(pool.actions.getNodeState('root')?.dataSource).toEqual({ rows: [1] });
    pool.actions.setNodeDataSource('root', { rows: [2, 3] });
    expect(runtime.store.getState().dataSource).toEqual({ rows: [2, 3] });
    expect(listener).toHaveBeenCalled();
    const ctx = createActionContext(runtime);
    expect(ctx.dataPool).toBe(pool);
    expect(ctx.path).toBe('root');

    runtime.configure({ request: { url: '/rows' } });
    runtime.transport = transport;
    expect(pool.actions.getRuntime('root')).toBe(runtime);
    await pool.actions.refreshNode('root');
    expect(transport).toHaveBeenCalledTimes(1);
    expect(runtime.store.getState().dataSource).toEqual({ rows: [{ id: 1 }], total: 1 });
    await expect(pool.actions.refreshNode('missing')).rejects.toThrow('数据池节点');
  });

  it('ReportPage 按 UI 路径注册整棵树，任意层级可读写任意节点 values 与 state', async () => {
    const RootProbe = () => {
      const actions = useDataPoolActions();
      const ownPath = usePageNodePath();
      const customer = useDataPoolState(
        (state) => state.nodes.root?.values.customer as string | undefined,
      );
      const note = useDataPoolState(
        (state) => state.nodes[GRANDCHILD]?.values.note as string | undefined,
      );
      const paths = useDataPoolState((state) => state.nodes);
      return (
        <div>
          <span data-testid="root-path">{ownPath}</span>
          <span data-testid="root-customer">{customer ?? ''}</span>
          <span data-testid="root-grandnote">{note ?? ''}</span>
          <span data-testid="tree-paths">{Object.keys(paths).join('|')}</span>
          <button
            onClick={() =>
              actions.setNodeValue(GRANDCHILD, 'note', '父级直接写孙页')
            }
          >
            父写孙
          </button>
          <button
            onClick={() =>
              actions.setNodeDataSource(CHILD_B, { message: '父级改的 B 数据源' })
            }
          >
            父改子B
          </button>
        </div>
      );
    };
    const ChildA = () => {
      const customer = useDataPoolState(
        (state) => state.nodes.root?.values.customer as string | undefined,
      );
      return <span data-testid="child-a-customer">{customer ?? ''}</span>;
    };
    const Grandchild = () => {
      const actions = useDataPoolActions();
      const ownPath = usePageNodePath();
      const note = useDataNodeValue<string>(ownPath, 'note') ?? '';
      return (
        <div>
          <span data-testid="grand-path">{ownPath}</span>
          <span data-testid="grand-note">{note}</span>
          <button
            onClick={() => actions.setNodeValue('root', 'customer', '孙级改根')}
          >
            孙改根
          </button>
        </div>
      );
    };
    const ChildB = () => {
      const dataSource = usePageState((state) => state.dataSource) as
        | { message?: string }
        | undefined;
      return <span data-testid="child-b-ds">{dataSource?.message ?? ''}</span>;
    };
    const page: PageConfig = {
      name: 'root-page',
      content: [
        { type: 'node', render: () => <RootProbe /> },
        {
          type: 'gridLayout',
          columns: [
            {
              page: {
                name: 'child-a',
                content: [
                  { type: 'node', render: () => <ChildA /> },
                  {
                    type: 'newCollapse',
                    panels: [
                      {
                        key: 'g',
                        title: '孙页',
                        defaultOpen: true,
                        page: {
                          name: 'grandchild',
                          content: [{ type: 'node', render: () => <Grandchild /> }],
                        },
                      },
                    ],
                  },
                ],
              },
            },
            {
              page: {
                name: 'child-b',
                content: [{ type: 'node', render: () => <ChildB /> }],
              },
            },
          ],
        },
      ],
    };
    render(<ReportPage initialValues={{ customer: '初始客户' }} page={page} />);
    await waitFor(() => {
      expect(screen.getByTestId('root-path').textContent).toBe('root');
      expect(screen.getByTestId('child-a-customer').textContent).toBe('初始客户');
      expect(screen.getByTestId('grand-path').textContent).toBe(GRANDCHILD);
    });
    const tree = screen.getByTestId('tree-paths').textContent ?? '';
    expect(tree).toContain('root');
    expect(tree).toContain(CHILD_A);
    expect(tree).toContain(GRANDCHILD);
    expect(tree).toContain(CHILD_B);

    fireEvent.click(screen.getByText('父写孙'));
    await waitFor(() => {
      expect(screen.getByTestId('root-grandnote').textContent).toBe('父级直接写孙页');
      expect(screen.getByTestId('grand-note').textContent).toBe('父级直接写孙页');
    });
    fireEvent.click(screen.getByText('孙改根'));
    await waitFor(() => {
      expect(screen.getByTestId('root-customer').textContent).toBe('孙级改根');
      expect(screen.getByTestId('child-a-customer').textContent).toBe('孙级改根');
    });
    fireEvent.click(screen.getByText('父改子B'));
    await waitFor(() => {
      expect(screen.getByTestId('child-b-ds').textContent).toBe('父级改的 B 数据源');
    });
  });

  it('显式 dataPool + nodeKey 让多个根 ReportPage 共享同一棵树', async () => {
    const pool = createPageDataPool();
    render(
      <>
        <ReportPage dataPool={pool} nodeKey="left-root" page={{ name: 'a', content: [] }} />
        <ReportPage dataPool={pool} nodeKey="right-root" page={{ name: 'b', content: [] }} />
      </>,
    );
    await waitFor(() => {
      expect(Object.keys(pool.store.getState().nodes).sort()).toEqual([
        'left-root',
        'right-root',
      ]);
    });
    expect(pool.store.getState().rootPaths.sort()).toEqual(['left-root', 'right-root']);
  });
});
