import { Space, Tag, Typography } from 'antd';
import { executeRequest, usePageState } from '../../index';
import type {
  ActionRequestContext,
  FormFieldOption,
  PageConfig,
} from '../../index';
import type { DemoDefinition } from '../types';

function FormsProbe() {
  const listData = usePageState((state) => state.listData);
  const formData = usePageState((state) => state.formData);
  const options = Array.isArray(listData[0]) ? (listData[0] as unknown[]) : [];
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Typography.Text type="secondary" data-testid="forms-probe">
        formData：{JSON.stringify(formData)}
      </Typography.Text>
      <Tag>requestList 选项：{options.length}</Tag>
    </Space>
  );
}

async function resolveOptions(
  ctx: ActionRequestContext,
): Promise<FormFieldOption[]> {
  const keyword = typeof ctx.formData.keyword === 'string' ? ctx.formData.keyword : '';
  const result = await executeRequest(
    { url: '/api/forms/options', method: 'GET', query: { keyword } },
    ctx,
  );
  return result.ok && Array.isArray(result.data)
    ? (result.data as FormFieldOption[])
    : [];
}

const page: PageConfig = {
  name: 'forms-demo',
  title: '查询表单',
  request: {
    url: '/api/forms/demo',
    method: 'GET',
    query: (ctx) => ctx.arg as Record<string, unknown>,
  },
  requestList: [{ url: '/api/demo/options', method: 'GET' }],
  content: [
    { type: 'node', render: () => <FormsProbe /> },
    {
      type: 'form',
      collapsible: true,
      defaultExtend: true,
      defaultCollapsed: false,
      columns: [
        { name: 'keyword', label: '关键字', placeholder: '输入后提交，动态选项按它过滤' },
        {
          name: 'category',
          label: '产品类别（动态 options）',
          valueType: 'select',
          placeholder: 'options 由运行时函数加载',
          options: resolveOptions,
        },
        {
          name: 'level',
          label: '优先级（静态 options）',
          valueType: 'select',
          placeholder: '选择优先级',
          options: [
            { label: '高', value: 'high' },
            { label: '中', value: 'mid' },
            { label: '低', value: 'low' },
          ],
        },
        { name: 'owner', label: '负责人', placeholder: '例如：林经理' },
        { name: 'note', label: '备注', placeholder: '折叠后只展示前 3 个字段' },
      ],
    },
    {
      type: 'table',
      tableKey: 'forms-result',
      pagination: false,
      columns: [
        { dataIndex: 'keyword', title: '提交的关键字' },
        { dataIndex: 'category', title: '提交的类别' },
      ],
    },
    {
      type: 'descriptions',
      title: '最后一次提交回显',
      fields: [
        {
          label: 'echo',
          value: ({ dataSource }) =>
            JSON.stringify((dataSource as { echo?: unknown } | undefined)?.echo ?? {}),
        },
      ],
    },
  ],
};

export const formsDemo: DemoDefinition = {
  key: 'forms',
  group: '数据与布局',
  label: '查询表单',
  description:
    'SearchForm：可折叠字段、静态 / 运行时动态 options、查询与重置、requestList / listData、查询结果回显。',
  page,
};
