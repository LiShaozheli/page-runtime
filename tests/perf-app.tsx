import { Button, Space, Typography } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'antd/dist/reset.css';
import { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ReportPage,
  useDataPoolState,
  usePageDataPool,
} from '../src/index';
import type { PageConfig } from '../src/index';
import { App as AntdApp, ConfigProvider } from 'antd';

declare global {
  interface Window {
    __perfStart?: number;
    __perfMode?: string;
    __perfResult?: { counter: number; mode: string; elapsedMs: number };
  }
}

type PerfRow = {
  id: string;
  customer: string;
  amount: number;
  status: string;
  remark: string;
  owner: string;
};

const rowCount = Math.max(
  100,
  Number(new URLSearchParams(location.search).get('rows')) || 5000,
);
const initialRows: PerfRow[] = Array.from({ length: rowCount }, (_, index) => ({
  id: `R${index + 1}`,
  customer: `客户 ${index + 1}`,
  amount: (index + 1) * 10,
  status: index % 2 === 0 ? '正常' : '关注',
  remark: '',
  owner: `经理 ${(index % 37) + 1}`,
}));

function PerfControls() {
  const pool = usePageDataPool();
  const run = (mode: string, update: () => void) => {
    window.__perfMode = mode;
    window.__perfStart = performance.now();
    update();
  };
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Button
        type="primary"
        onClick={() =>
          run('shared-values', () => {
            pool.update((draft) => {
              const root = draft.nodes.root;
              if (!root) return;
              const next = Number(root.values.counter ?? 0) + 1;
              root.values.counter = next;
              root.values.customer = `共享客户-${next}`;
            });
          })
        }
      >
        更新共享值
      </Button>
      <Button
        onClick={() =>
          run('row-update', () => {
            pool.update((draft) => {
              const root = draft.nodes.root;
              if (!root) return;
              const next = Number(root.values.counter ?? 0) + 1;
              root.values.counter = next;
              const rows = root.state.dataSource as PerfRow[];
              rows[2500 % rowCount].remark = `单行修改-${next}`;
            });
          })
        }
      >
        更新一行大数据
      </Button>
      <Button
        onClick={() =>
          run('batch-100', () => {
            pool.update((draft) => {
              const root = draft.nodes.root;
              if (!root) return;
              const next = Number(root.values.counter ?? 0) + 1;
              root.values.counter = next;
              const rows = root.state.dataSource as PerfRow[];
              for (let i = 0; i < Math.min(100, rows.length); i += 1) {
                rows[i].remark = `批量修改-${next}`;
              }
            });
          })
        }
      >
        更新100行大数据
      </Button>
    </Space>
  );
}

function PerfProbe() {
  const counter = useDataPoolState(
    (state) => Number(state.nodes.root?.values.counter ?? 0),
  );
  useLayoutEffect(() => {
    if (counter > 0 && window.__perfStart !== undefined) {
      const elapsedMs = performance.now() - window.__perfStart;
      window.__perfResult = {
        counter,
        mode: window.__perfMode ?? '',
        elapsedMs,
      };
      window.__perfStart = undefined;
    }
  }, [counter]);
  return (
    <Space orientation="vertical" size="small" style={{ marginBottom: 8 }}>
      <Typography.Text data-testid="perf-counter">
        counter={counter} · rows={rowCount}
      </Typography.Text>
      <Typography.Text type="secondary">
        基准测量点：按钮事件处理开始 → Immer update → React 渲染 / DOM 提交到 layout effect。
      </Typography.Text>
    </Space>
  );
}

function DataProbe() {
  const dataSource = useDataPoolState(
    (state) => state.nodes.root?.state.dataSource,
  ) as PerfRow[] | undefined;
  const row = dataSource?.[2500 % rowCount];
  return (
    <Typography.Text data-testid="perf-probe" style={{ display: 'block', marginBottom: 8 }}>
      行数={dataSource?.length ?? 0} · 第2500行备注={row?.remark || '—'}
    </Typography.Text>
  );
}

const page: PageConfig = {
  name: 'perf-root',
  title: '大数据性能基准',
  content: [
    {
      type: 'node',
      render: () => (
        <div>
          <PerfControls />
          <PerfProbe />
          <DataProbe />
        </div>
      ),
    },
    {
      type: 'table',
      tableKey: 'perfTable',
      rowKey: 'id',
      height: 420,
      pagination: false,
      columns: [
        { dataIndex: 'id', title: 'ID', width: 100 },
        { dataIndex: 'customer', title: '客户', width: 180 },
        { dataIndex: 'amount', title: '金额', width: 110 },
        { dataIndex: 'status', title: '状态', width: 100 },
        { dataIndex: 'owner', title: '经理', width: 120 },
        { dataIndex: 'remark', title: '备注', width: 220 },
      ],
    },
  ],
};

createRoot(document.getElementById('root') as HTMLElement).render(
  <ConfigProvider locale={zhCN}>
    <AntdApp>
      <ReportPage dataSource={initialRows} page={page} />
    </AntdApp>
  </ConfigProvider>,
);
