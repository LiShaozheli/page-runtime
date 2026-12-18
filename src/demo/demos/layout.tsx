import { Space, Typography } from 'antd';
import { usePageState } from '../../index';
import type { PageConfig } from '../../index';
import type { DemoDefinition } from '../types';

function NestedColumnView() {
  const dataSource = usePageState((state) => state.dataSource) as
    | { title?: string; fields?: { label: string; value: string }[] }
    | undefined;
  return (
    <div data-testid="nested-column">
      <Typography.Text strong>{dataSource?.title ?? '嵌套页面'}</Typography.Text>
      <ul>
        {dataSource?.fields?.map((field) => (
          <li key={field.label}>
            {field.label}：{field.value}
          </li>
        ))}
      </ul>
      <Typography.Text type="secondary">该区块由嵌套 ReportPage 渲染，使用独立页面 store</Typography.Text>
    </div>
  );
}

function layoutProbe() {
  return (
    <Typography.Paragraph type="secondary" data-testid="layout-hint">
      本页演示 Descriptions / GridLayout / NewCollapse / Divider / node，子页面通过显式 dataSource 与 dataKey 取数。
    </Typography.Paragraph>
  );
}

const layoutPage: PageConfig = {
  name: 'layout-demo',
  title: '布局与嵌套',
  request: { url: '/api/demo/layout', method: 'GET' },
  content: [
    { type: 'node', render: layoutProbe },
    {
      type: 'descriptions',
      title: '页面级描述列表',
      dataKey: 'summary',
      fields: [
        { label: '标题', value: ({ dataSource }) => String((dataSource as { title?: string })?.title ?? '—') },
        { label: '总资产', value: ({ dataSource }) => String((dataSource as { totalAssets?: number })?.totalAssets ?? '—') },
        { label: '存续数量', value: ({ dataSource }) => String((dataSource as { active?: number })?.active ?? '—') },
        { label: '风险等级', value: ({ dataSource }) => String((dataSource as { risk?: string })?.risk ?? '—') },
      ],
    },
    { type: 'divider' },
    {
      type: 'gridLayout',
      gutter: 16,
      columns: [
        {
          span: 12,
          dataKey: 'left',
          page: {
            name: 'left-column',
            title: '左栏',
            content: [{ type: 'node', render: () => <NestedColumnView /> }],
          },
        },
        {
          span: 12,
          dataKey: 'right',
          page: {
            name: 'right-column',
            title: '右栏',
            content: [{ type: 'node', render: () => <NestedColumnView /> }],
          },
        },
      ],
    },
    { type: 'divider' },
    {
      type: 'newCollapse',
      panels: [
        {
          key: 'left',
          title: '折叠面板 A · 左栏明细',
          defaultOpen: true,
          dataKey: 'left',
          page: {
            name: 'collapse-left',
            title: '左栏明细',
            content: [{ type: 'node', render: () => <NestedColumnView /> }],
          },
        },
        {
          key: 'right',
          title: '折叠面板 B · 右栏明细',
          dataKey: 'right',
          page: {
            name: 'collapse-right',
            title: '右栏明细',
            content: [{ type: 'node', render: () => <NestedColumnView /> }],
          },
        },
      ],
    },
  ],
};

function TabProbe({ tab }: { tab: string }) {
  const activeTabKey = usePageState((state) => state.activeTabKey);
  const dataSource = usePageState((state) => state.dataSource) as
    | { title?: string; rows?: unknown[] }
    | undefined;
  const loading = usePageState((state) => state.loading);
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Typography.Text type="secondary" data-testid="tab-probe">
        {tab} · 当前 activeTabKey={activeTabKey} · {loading ? '加载中…' : '就绪'} · 数据行：
        {dataSource?.rows?.length ?? 0} · 标题：{dataSource?.title ?? '—'}
      </Typography.Text>
    </Space>
  );
}

const tabsPage: PageConfig[] = [
  {
    name: 'tab-a',
    title: '权益台账',
    request: { url: '/api/demo/tab-a', method: 'GET' },
    content: [
      { type: 'node', render: () => <TabProbe tab="页签 A" /> },
      { type: 'descriptions', title: '页签 A 说明', fields: [{ label: '内容', value: ({ dataSource }) => `权益台账 ${((dataSource as { rows?: unknown[] })?.rows?.length ?? 0)} 条` }] },
      {
        type: 'table',
        tableKey: 'tab-a-table',
        dataKey: 'rows',
        pagination: false,
        columns: [{ dataIndex: 'name', title: '产品名称' }],
      },
    ],
  },
  {
    name: 'tab-b',
    title: '固收台账',
    request: { url: '/api/demo/tab-b', method: 'GET' },
    content: [
      { type: 'node', render: () => <TabProbe tab="页签 B" /> },
      { type: 'descriptions', title: '页签 B 说明', fields: [{ label: '内容', value: ({ dataSource }) => `固收台账 ${((dataSource as { rows?: unknown[] })?.rows?.length ?? 0)} 条` }] },
      {
        type: 'table',
        tableKey: 'tab-b-table',
        dataKey: 'rows',
        pagination: false,
        columns: [{ dataIndex: 'name', title: '产品名称' }],
      },
    ],
  },
];

export const layoutDemos: DemoDefinition[] = [
  {
    key: 'layout',
    group: '数据与布局',
    label: '布局与嵌套',
    description:
      'Descriptions 切片、GridLayout 两栏子页面、NewCollapse 折叠子页面、Divider 与 node；每个子页面持有独立 store。',
    page: layoutPage,
  },
  {
    key: 'tabs',
    group: '数据与布局',
    label: 'Tabs 页签',
    description:
      'ReportPage 的 pages 数组渲染为 Tabs；切换页签重置数据并按新页面请求重新加载，node 探针实时显示 activeTabKey 与数据状态。',
    page: tabsPage,
  },
];
