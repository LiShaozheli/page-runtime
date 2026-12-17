import { Space, Tag, Typography, message } from 'antd';
import type { LedgerRowLike } from './types';
import type { LedgerRow } from './mock';
import { DICTIONARIES } from './mock';
import {
  ReportPage,
  usePageState,
} from '../index';
import type { ActionConfig, ActionRequestContext, PageConfig } from '../index';

const money = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function LedgerStoreStatus() {
  const loading = usePageState((state) => state.loading);
  const totalCount = usePageState((state) => state.totalCount);
  const listData = usePageState((state) => state.listData);
  const keyword = usePageState((state) => state.formData.keyword);
  const dictionaries = listData[0] as { products?: string[]; managers?: string[] } | undefined;
  return (
    <Space
      size="large"
      wrap
      data-testid="ledger-store-status"
      style={{ marginBottom: 16, padding: '10px 14px', background: '#f7f9fc', borderRadius: 8 }}
    >
      <Typography.Text type="secondary">
        Store 状态：{loading ? '加载中…' : '就绪'}
      </Typography.Text>
      <Typography.Text type="secondary">
        当前筛选：{typeof keyword === 'string' && keyword ? keyword : '全部'}
      </Typography.Text>
      <Typography.Text type="secondary">共 {totalCount} 条</Typography.Text>
      <Typography.Text type="secondary">
        字典项：{dictionaries?.products?.length ?? '…'}
      </Typography.Text>
    </Space>
  );
}

const statusTag = (status: unknown) =>
  status === 'closed' ? (
    <Tag>已了结</Tag>
  ) : (
    <Tag color="processing">存续</Tag>
  );

const checkAction: ActionConfig = {
  type: 'EffectButton',
  text: '核对选中行',
  request: async (ctx: ActionRequestContext) => {
    const selected = ctx.selectedRows as LedgerRow[];
    if (selected.length === 0) {
      return { ok: false, error: null, message: '请先勾选数据' };
    }
    return { ok: true, data: { checked: selected.length } };
  },
  onSuccess: (result) => {
    const checked = (result.data as { checked: number }).checked;
    message.success(`已核对 ${checked} 行`);
  },
};

const archiveAction: ActionConfig = {
  type: 'BatchHandling',
  text: '批量归档',
  title: '批量归档',
  request: {
    url: '/api/ledger/batch-archive',
    method: 'POST',
    body: (ctx: ActionRequestContext) => ctx.selectedRows,
  },
  refreshOnSuccess: true,
  onSuccess: (result) => {
    const count = (result.data as { archived: number }).archived;
    message.success(`已归档 ${count} 行`);
  },
};

const exportAction: ActionConfig = {
  type: 'DownloadExcel',
  text: '导出当前页',
  request: {
    url: '/api/ledger/export',
    method: 'GET',
    responseType: 'blob',
  },
  fileName: 'ledger.csv',
  onSuccess: () => {
    message.success('已开始下载');
  },
};

const createFormAction: ActionConfig = {
  type: 'ModalForm',
  text: '新建台账',
  title: '新建台账',
  columns: [
    { name: 'name', label: '台账名称', required: true, placeholder: '例如：远山三号' },
    {
      name: 'product',
      label: '产品',
      valueType: 'select',
      options: DICTIONARIES.products.map((product) => ({ label: product, value: product })),
      initialValue: DICTIONARIES.products[0],
    },
    { name: 'amount', label: '金额', valueType: 'number', initialValue: 100000 },
  ],
  request: {
    url: '/api/ledger',
    method: 'POST',
    body: (ctx: ActionRequestContext) => ctx.arg,
  },
  refreshOnSuccess: true,
  onSuccess: () => {
    message.success('已创建台账');
  },
};

const overviewAction: ActionConfig = {
  type: 'ModalButton',
  text: '组合概览',
  title: '组合概览',
  shellType: 'drawer',
  page: {
    name: 'overview',
    title: '组合概览',
    content: [
      {
        type: 'descriptions',
        dataKey: 'summary',
        title: '汇总',
        fields: [
          {
            label: '台账数量',
            value: ({ dataSource }) =>
              String((dataSource as { totalCount?: number } | undefined)?.totalCount ?? '—'),
          },
          {
            label: '资产合计',
            value: ({ dataSource }) => {
              const total = (dataSource as { totalAmount?: number } | undefined)?.totalAmount;
              return typeof total === 'number' ? `¥${money.format(total)}` : '—';
            },
          },
          {
            label: '存续数量',
            value: ({ dataSource }) =>
              String((dataSource as { activeCount?: number } | undefined)?.activeCount ?? '—'),
          },
        ],
      },
      {
        type: 'node',
        render: () => (
          <Typography.Text type="secondary" data-testid="overview-hint">
            该抽屉由嵌套的 ReportPage 渲染，拥有独立的页面级 store。
          </Typography.Text>
        ),
      },
    ],
  },
};

function detailPageForRow(): PageConfig {
  return {
    name: 'detail',
    title: '台账详情',
    content: [
      {
        type: 'descriptions',
        title: '基本信息',
        fields: [
          { label: '编码', value: ({ dataSource }) => String((dataSource as LedgerRowLike | undefined)?.code ?? '—') },
          { label: '名称', value: ({ dataSource }) => String((dataSource as LedgerRowLike | undefined)?.name ?? '—') },
          { label: '产品', value: ({ dataSource }) => String((dataSource as LedgerRowLike | undefined)?.product ?? '—') },
          { label: '状态', value: ({ dataSource }) => statusTag((dataSource as LedgerRowLike | undefined)?.status) },
          {
            label: '金额',
            value: ({ dataSource }) => {
              const amount = (dataSource as LedgerRowLike | undefined)?.amount;
              return typeof amount === 'number' ? `¥${money.format(amount)}` : '—';
            },
          },
          { label: '经理', value: ({ dataSource }) => String((dataSource as LedgerRowLike | undefined)?.manager ?? '—') },
        ],
      },
    ],
  };
}

const ledgerPage: PageConfig = {
  name: 'ledger',
  title: '台账列表',
  request: {
    url: '/api/ledger',
    method: 'GET',
    query: (ctx) => ctx.arg as Record<string, unknown>,
  },
  requestList: [{ url: '/api/ledger/dictionaries', method: 'GET' }],
  content: [
    { type: 'node', render: () => <LedgerStoreStatus /> },
    {
      type: 'form',
      collapsible: false,
      columns: [
        { name: 'keyword', label: '关键字', placeholder: '台账名称或编码' },
        {
          name: 'status',
          label: '状态',
          valueType: 'select',
          placeholder: '全部状态',
          options: [
            { label: '存续', value: 'active' },
            { label: '已了结', value: 'closed' },
          ],
        },
      ],
    },
    {
      type: 'rowComponents',
      left: [checkAction, archiveAction, exportAction],
      right: [overviewAction, createFormAction],
    },
    {
      type: 'table',
      tableKey: 'ledger',
      dataKey: 'rows',
      selectable: true,
      columns: [
        { dataIndex: 'code', title: '编码', width: 90 },
        { dataIndex: 'name', title: '台账名称' },
        { dataIndex: 'product', title: '产品' },
        { dataIndex: 'status', title: '状态', width: 100, render: (value) => statusTag(value) },
        {
          dataIndex: 'amount',
          title: '金额',
          width: 150,
          align: 'right',
          render: (value) => (typeof value === 'number' ? `¥${money.format(value)}` : '—'),
        },
        { dataIndex: 'risk', title: '风险', width: 80 },
        { dataIndex: 'manager', title: '经理', width: 100 },
        {
          dataIndex: '__actions',
          title: '操作',
          width: 170,
          actions: [
            {
              type: 'ModalButton',
              text: '详情',
              shellType: 'drawer',
              title: '台账详情',
              page: detailPageForRow(),
            },
            {
              type: 'EffectButton',
              text: '核对',
              confirmText: '确认核对该行台账？',
              request: async (ctx) => {
                const record = ctx.record as LedgerRow;
                return { ok: true, data: { code: record.code } };
              },
              onSuccess: (result) => {
                message.success(`已核对 ${(result.data as { code: string }).code}`);
              },
            },
          ],
        },
      ],
    },
  ],
};

export default function App() {
  return (
    <div className="demo-shell">
      <div className="demo-top">
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            PageRuntime 0.3
          </Typography.Title>
          <Typography.Text type="secondary">
            页面状态放进页面级运行时；动作组件通过 useActionContext 取数，不再层层传参。
          </Typography.Text>
        </div>
        <Tag color="blue">React 19 · antd 6 · ag-grid 37 · Zustand 5</Tag>
      </div>
      <ReportPage title={['PageRuntime', '台账列表']} page={ledgerPage} />
    </div>
  );
}
