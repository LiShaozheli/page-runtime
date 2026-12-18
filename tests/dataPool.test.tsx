import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ReportPage,
  createActionContext,
  createPageDataPool,
  createPageRuntime,
  useDataPoolState,
  usePageDataPool,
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

describe('PageDataPool 层级数据池（精简 API + Immer）', () => {
  it('只有 getState / subscribe / update / getRuntime；update 直接改 draft 生成不可变新树并保持结构共享', () => {
    const pool = createPageDataPool();
    const listener = vi.fn();
    const unsubscribe = pool.subscribe(listener);
    const root = createPageRuntime(undefined, {
      dataPool: pool,
      path: 'root',
      kind: 'root',
      values: { customer: '远山一号', riskLevel: 'R2' },
    });
    createPageRuntime(undefined, {
      dataPool: pool,
      path: 'root/columns[0]',
      parentPath: 'root',
      kind: 'grid-column',
    });
    createPageRuntime(undefined, {
      dataPool: pool,
      path: 'root/untouched',
      parentPath: 'root',
    });
    const before = pool.getState();
    const beforeRoot = before.nodes.root;
    const beforeChild = before.nodes['root/columns[0]'];
    expect(Object.keys(pool).sort()).toEqual([
      'getRuntime',
      'getState',
      'subscribe',
      'update',
    ]);
    expect(before.rootPaths).toEqual(['root']);
    expect(beforeRoot.children).toEqual(['root/columns[0]', 'root/untouched']);
    expect(before.nodes['root/columns[0]'].parentPath).toBe('root');
    expect(root.dataPool).toBe(pool);
    expect(root.path).toBe('root');

    pool.update((draft) => {
      draft.nodes.root.values.customer = '稳健投资';
      draft.nodes.root.values.riskLevel = 'R1';
      (draft.nodes.root.values as { note?: string }).note = '备注';
      draft.nodes['root/columns[0]'].state.dataSource = { rows: [1, 2] };
    });
    const after = pool.getState();
    expect(after).not.toBe(before);
    expect(after.nodes.root).not.toBe(beforeRoot);
    expect(after.nodes.root.values).toEqual({
      customer: '稳健投资',
      riskLevel: 'R1',
      note: '备注',
    });
    // Immer 不可变：旧快照不被污染，未修改的兄弟节点保持同一引用（结构共享）。
    expect(beforeRoot.values.customer).toBe('远山一号');
    expect(after.nodes['root/columns[0]']).not.toBe(beforeChild);
    expect(after.nodes['root/untouched']).toBe(before.nodes['root/untouched']);
    expect(after.nodes['root/columns[0]'].state.dataSource).toEqual({ rows: [1, 2] });
    expect(listener).toHaveBeenCalled();
    unsubscribe();

    pool.update((draft) => {
      delete draft.nodes.root.values.riskLevel;
      draft.nodes['root/columns[0]'].state = makeState({
        dataSource: { rows: [3] },
        loading: true,
        formData: { q: 'a' },
      });
      draft.nodes['root/columns[0]'].state.formData.page = 2;
    });
    const next = pool.getState();
    expect('riskLevel' in next.nodes.root.values).toBe(false);
    expect(next.nodes.root.values.customer).toBe('稳健投资');
    expect(next.nodes['root/columns[0]'].state.dataSource).toEqual({ rows: [3] });
    expect(next.nodes['root/columns[0]'].state.formData).toEqual({ q: 'a', page: 2 });
  });

  it('运行时 store 是节点 state 的适配器；外部 pool.update 立即反映到页面；getRuntime 可调任意页面', async () => {
    const transport = vi.fn(async () =>
      new Response(JSON.stringify({ rows: [{ id: 1 }], total: 1 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const runtime = createPageRuntime(
      { pagination: { page: 0, pageSize: 20 } },
      { path: 'root', kind: 'root', values: { seed: 1 } },
    );
    const pool = runtime.dataPool;
    expect(pool.getState().nodes.root.values.seed).toBe(1);
    const listener = vi.fn();
    runtime.store.subscribe(listener);
    runtime.actions.setDataSource({ rows: [1] });
    expect(pool.getState().nodes.root.state.dataSource).toEqual({ rows: [1] });

    pool.update((draft) => {
      draft.nodes.root.state.dataSource = { rows: [2, 3] };
      draft.nodes.root.state.loading = true;
    });
    expect(runtime.store.getState().dataSource).toEqual({ rows: [2, 3] });
    expect(runtime.store.getState().loading).toBe(true);
    expect(listener).toHaveBeenCalled();
    const ctx = createActionContext(runtime);
    expect(ctx.dataPool).toBe(pool);
    expect(ctx.path).toBe('root');

    runtime.configure({ request: { url: '/rows' } });
    runtime.transport = transport;
    expect(pool.getRuntime('root')).toBe(runtime);
    expect(pool.getRuntime('missing')).toBeUndefined();
    await pool.getRuntime('root')?.refresh();
    expect(transport).toHaveBeenCalledTimes(1);
    expect(runtime.store.getState().dataSource).toEqual({ rows: [{ id: 1 }], total: 1 });
    expect(runtime.store.getState().loading).toBe(false);
  });

  it('ReportPage 按 UI 路径注册整棵树，任意层级用 update 读写任意节点 values 与 state', async () => {
    const RootProbe = () => {
      const pool = usePageDataPool();
      const ownPath = usePageNodePath();
      const customer = useDataPoolState((state) =>
        String(state.nodes.root?.values.customer ?? ''),
      );
      const note = useDataPoolState((state) =>
        String(state.nodes[GRANDCHILD]?.values.note ?? ''),
      );
      const paths = useDataPoolState((state) => state.nodes);
      return (
        <div>
          <span data-testid="root-path">{ownPath}</span>
          <span data-testid="root-customer">{customer}</span>
          <span data-testid="root-grandnote">{note}</span>
          <span data-testid="tree-paths">{Object.keys(paths).join('|')}</span>
          <button
            onClick={() =>
              pool.update((draft) => {
                draft.nodes[GRANDCHILD].values.note = '父级直接写孙页';
              })
            }
          >
            父写孙
          </button>
          <button
            onClick={() =>
              pool.update((draft) => {
                draft.nodes[CHILD_B].state.dataSource = { message: '父级改的 B 数据源' };
              })
            }
          >
            父改子B
          </button>
        </div>
      );
    };
    const ChildA = () => {
      const customer = useDataPoolState((state) =>
        String(state.nodes.root?.values.customer ?? ''),
      );
      return <span data-testid="child-a-customer">{customer}</span>;
    };
    const Grandchild = () => {
      const pool = usePageDataPool();
      const ownPath = usePageNodePath();
      const note = useDataPoolState((state) =>
        String(state.nodes[ownPath]?.values.note ?? ''),
      );
      return (
        <div>
          <span data-testid="grand-path">{ownPath}</span>
          <span data-testid="grand-note">{note}</span>
          <button
            onClick={() =>
              pool.update((draft) => {
                draft.nodes.root.values.customer = '孙级改根';
              })
            }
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
      expect(Object.keys(pool.getState().nodes).sort()).toEqual([
        'left-root',
        'right-root',
      ]);
    });
    expect([...pool.getState().rootPaths].sort()).toEqual(['left-root', 'right-root']);
  });
});
