import { Space, Tag, Typography, message } from 'antd';
import { usePageState } from '../../../index';
import type { ActionRequestContext, PageConfig } from '../../../index';
import type { DemoDefinition } from '../../types';

function BatchProbe() {
  const selected = usePageState((state) => state.selectedRowsByTable['batch-table']?.length ?? 0);
  const dataSource = usePageState((state) => state.dataSource) as
    | { totalCount?: number; closedCount?: number }
    | undefined;
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Typography.Text type="secondary" data-testid="batch-probe">
        当前勾选 {selected} 条 · 共 {dataSource?.totalCount ?? 0} 条 · 已归档 {dataSource?.closedCount ?? 0} 条
      </Typography.Text>
    </Space>
  );
}

const page: PageConfig = {
  name: 'batch-demo',
  title: '批量处理 BatchHandling',
  request: {
    url: '/api/demo/batch-rows',
    method: 'GET',
    query: (ctx) => ctx.arg as Record<string, unknown>,
  },
  content: [
    { type: 'node', render: () => <BatchProbe /> },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'BatchHandling',
          text: '批量归档',
          title: '批量归档选中行',
          request: {
            url: '/api/demo/batch-archive',
            method: 'POST',
            body: (ctx: ActionRequestContext) => ctx.selectedRows,
          },
          refreshOnSuccess: true,
          onSuccess: (result) => {
            message.success(`已归档 ${(result.data as { archived?: number }).archived ?? 0} 条`);
          },
        },
        {
          type: 'BatchHandling',
          text: '批量归档（进度轮询）',
          modalTitle: '批量归档 · 进度轮询',
          questionsTitle: (rows) => `确认处理选中的 ${rows.length} 条数据？`,
          request: {
            url: '/api/demo/batch-start',
            method: 'POST',
            body: (ctx: ActionRequestContext) => ctx.selectedRows,
          },
          polling: {
            request: { url: '/api/demo/batch-progress', method: 'GET' },
            intervalMs: 350,
          },
          refreshOnSuccess: true,
          onSuccess: (result) => {
            const data = result.data as { success?: number; total?: number };
            message.success(`进度任务完成：${data.success ?? 0}/${data.total ?? 0} 条`);
          },
        },
        {
          type: 'EffectButton',
          text: '查看勾选数量',
          request: async (ctx) => ({
            ok: true,
            data: { rows: ctx.selectedRows.length },
          }),
          onSuccess: (result) => {
            message.success(`当前 selectedRows 共 ${(result.data as { rows: number }).rows} 条`);
          },
        },
      ],
    },
    {
      type: 'table',
      tableKey: 'batch-table',
      dataKey: 'rows',
      pagination: false,
      selectable: true,
      columns: [
        { dataIndex: 'code', title: '编码', width: 90 },
        { dataIndex: 'name', title: '名称' },
        { dataIndex: 'category', title: '类别', width: 90 },
        {
          dataIndex: 'status',
          title: '状态',
          width: 100,
          render: (value) =>
            value === 'closed' ? <Tag>已归档</Tag> : <Tag color="processing">进行中</Tag>,
        },
        { dataIndex: 'score', title: '评分', width: 80 },
      ],
    },
  ],
};

export const batchDemo: DemoDefinition = {
  key: 'batch',
  group: '动作组件',
  label: '批量处理 BatchHandling',
  description:
    'BatchHandling：未勾选禁用、确认选中条数、把 selectedRows 作为 arg 提交、成功后刷新页面并更新表格状态。',
  page,
};
