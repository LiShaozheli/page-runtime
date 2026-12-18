import { Space, Tag, Typography, message } from 'antd';
import { usePageState } from '../../index';
import type { PageConfig } from '../../index';
import type { DemoDefinition } from '../types';

function TableProbe({ tableKey }: { tableKey: string }) {
  const loading = usePageState((state) => state.loading);
  const totalCount = usePageState((state) => state.totalCount);
  const pagination = usePageState((state) => state.pagination);
  const selected = usePageState(
    (state) => state.selectedRowsByTable[tableKey]?.length ?? 0,
  );
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Typography.Text type="secondary" data-testid="table-probe">
        {loading ? '加载中…' : '就绪'} · 共 {totalCount} 条 · 第 {pagination.page + 1} 页 / 每页 {pagination.pageSize} · 已勾选 {selected} 条
      </Typography.Text>
    </Space>
  );
}

const tablePage: PageConfig = {
  name: 'table-demo',
  title: '分页表格',
  request: {
    url: '/api/demo/table-rows',
    method: 'GET',
    query: (ctx) => ctx.arg as Record<string, unknown>,
  },
  content: [
    { type: 'node', render: () => <TableProbe tableKey="demo-table" /> },
    {
      type: 'form',
      columns: [{ name: 'keyword', label: '搜索名称 / 编码', placeholder: '例如：远山 / T00' }],
    },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'EffectButton',
          text: '读取主表 gridApi 行数',
          request: async (ctx) => ({
            ok: true,
            data: { rows: ctx.gridApi?.getDisplayedRowCount() ?? -1 },
          }),
          onSuccess: (result) => {
            message.success(`主表当前渲染行数：${(result.data as { rows: number }).rows}`);
          },
        },
      ],
    },
    {
      type: 'table',
      tableKey: 'demo-table',
      selectable: true,
      defaultPageSize: 5,
      columns: [
        { dataIndex: 'code', title: '编码', width: 90 },
        { dataIndex: 'name', title: '名称' },
        { dataIndex: 'category', title: '类别', width: 90 },
        {
          dataIndex: 'status',
          title: '状态',
          width: 90,
          render: (value) =>
            value === 'open' ? <Tag color="processing">运作中</Tag> : <Tag>已结束</Tag>,
        },
        { dataIndex: 'score', title: '评分', width: 80, align: 'right', format: 'N2' },
        {
          dataIndex: '__actions',
          title: '操作',
          width: 170,
          actions: [
            {
              type: 'EffectButton',
              text: '查看行',
              request: async (ctx) => ({ ok: true, data: ctx.record }),
              onSuccess: (result) => {
                message.success(`当前行：${(result.data as { name?: string }).name ?? ''}`);
              },
            },
          ],
        },
      ],
    },
  ],
};

function MultiTableProbe() {
  const left = usePageState((state) => state.selectedRowsByTable.leftTable?.length ?? 0);
  const right = usePageState((state) => state.selectedRowsByTable.rightTable?.length ?? 0);
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Typography.Text type="secondary" data-testid="multi-table-probe">
        页面级 selection 分桶 → 左表：{left} 条 / 右表：{right} 条
      </Typography.Text>
    </Space>
  );
}

const multiTablePage: PageConfig = {
  name: 'multi-table-demo',
  title: '多表隔离',
  request: { url: '/api/demo/tables', method: 'GET' },
  content: [
    { type: 'node', render: () => <MultiTableProbe /> },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'EffectButton',
          text: '读取主表 gridApi 行数',
          request: async (ctx) => ({
            ok: true,
            data: { rows: ctx.gridApi?.getDisplayedRowCount() ?? -1 },
          }),
          onSuccess: (result) => {
            message.success(`工具栏主表渲染行数：${(result.data as { rows: number }).rows}`);
          },
        },
      ],
    },
    {
      type: 'table',
      tableKey: 'leftTable',
      dataKey: 'leftTable',
      pagination: false,
      selectable: true,
      title: '左表（主表 · tableKey=leftTable）',
      columns: [
        { dataIndex: 'name', title: '名称' },
        { dataIndex: 'score', title: '评分', width: 100 },
        {
          dataIndex: '__actions',
          title: '操作',
          width: 190,
          actions: [
            {
              type: 'EffectButton',
              text: '读左表行数',
              request: async (ctx) => ({
                ok: true,
                data: { rows: ctx.gridApi?.getDisplayedRowCount() ?? -1 },
              }),
              onSuccess: (result) => {
                message.success(`左表 gridApi 渲染行数：${(result.data as { rows: number }).rows}`);
              },
            },
          ],
        },
      ],
    },
    {
      type: 'table',
      tableKey: 'rightTable',
      dataKey: 'rightTable',
      pagination: false,
      selectable: true,
      title: '右表（tableKey=rightTable）',
      columns: [
        { dataIndex: 'name', title: '名称' },
        { dataIndex: 'score', title: '评分', width: 100 },
        {
          dataIndex: '__actions',
          title: '操作',
          width: 190,
          actions: [
            {
              type: 'EffectButton',
              text: '读右表行数',
              request: async (ctx) => ({
                ok: true,
                data: { rows: ctx.gridApi?.getDisplayedRowCount() ?? -1 },
              }),
              onSuccess: (result) => {
                message.success(`右表 gridApi 渲染行数：${(result.data as { rows: number }).rows}`);
              },
            },
          ],
        },
      ],
    },
  ],
};

export const tableDemos: DemoDefinition[] = [
  {
    key: 'table',
    group: '数据与布局',
    label: '分页表格',
    description:
      'AgTable：页面请求分页、每页 5 条、加载 / 总数状态、主表 gridApi、行内动作读取 record。',
    page: tablePage,
  },
  {
    key: 'multi-table',
    group: '数据与布局',
    label: '多表隔离',
    description:
      '同一页面两张可选表：selectedRowsByTable 按 tableKey 分桶互不覆盖；工具栏取主表，行内动作取各自表的 gridApi。',
    page: multiTablePage,
  },
];
