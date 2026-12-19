import { Space, Typography, message } from 'antd';
import { executeRequest, usePageState } from '../../../index';
import type {
  ActionRequestContext,
  FormFieldOption,
  PageConfig,
} from '../../../index';
import type { DemoDefinition } from '../../types';

async function loadCategories(ctx: ActionRequestContext): Promise<FormFieldOption[]> {
  const result = await executeRequest({ url: '/api/demo/options', method: 'GET' }, ctx);
  return result.ok && Array.isArray(result.data)
    ? (result.data as FormFieldOption[])
    : [];
}

function FormProbe() {
  const loading = usePageState((state) => state.loading);
  const dataSource = usePageState((state) => state.dataSource) as
    | { at?: string }
    | undefined;
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Typography.Text type="secondary" data-testid="modal-form-probe">
        页面刷新状态：{loading ? '加载中…' : '就绪'} · 最近一次页面刷新：{dataSource?.at ?? '—'}
      </Typography.Text>
    </Space>
  );
}

const page: PageConfig = {
  name: 'modal-form-demo',
  title: '表单弹窗 ModalForm',
  request: {
    url: '/api/demo/echo',
    method: 'POST',
    body: () => ({ source: 'modal-form-page' }),
  },
  content: [
    { type: 'node', render: () => <FormProbe /> },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'ModalForm',
          text: '新建（成功并刷新）',
          title: '新建台账（ModalForm）',
          columns: [
            { name: 'name', label: '台账名称', required: true, placeholder: '例如：示例三号' },
            {
              name: 'category',
              label: '产品类别',
              valueType: 'select',
              options: loadCategories,
            },
            { name: 'score', label: '初始评分', valueType: 'number', initialValue: 80 },
            { name: 'note', label: '备注', placeholder: '可选' },
          ],
          request: {
            url: '/api/demo/echo',
            method: 'POST',
            body: (ctx: ActionRequestContext) => ctx.arg,
          },
          refreshOnSuccess: true,
          onSuccess: (result) => {
            message.success(`已保存表单：${JSON.stringify((result.data as { received?: unknown }).received)}`);
          },
        },
        {
          type: 'ModalForm',
          text: '提交（失败演示）',
          title: '提交失败演示',
          columns: [{ name: 'name', label: '台账名称', required: true }],
          request: { url: '/api/demo/fail', method: 'POST' },
          refreshOnSuccess: true,
          onSuccess: () => {
            message.success('失败表单不应出现成功提示');
          },
        },
      ],
    },
    {
      type: 'descriptions',
      fields: [
        { label: '必填校验', value: () => '台账名称使用 Form 规则校验，空提交不能发起请求' },
        { label: '动态选项', value: () => '产品类别的 options 是运行时函数，通过 executeRequest 读取 /api/demo/options' },
        { label: '失败路径', value: () => '失败演示返回 500，显示错误提示且不关闭弹窗、不刷新页面、不触发 onSuccess' },
      ],
    },
  ],
};

export const modalFormDemo: DemoDefinition = {
  key: 'modal-form',
  group: '动作组件',
  label: '表单弹窗 ModalForm',
  description:
    'ModalForm：必填校验、运行时动态 select options、成功回显并刷新页面、失败时保留弹窗且不触发成功回调。',
  page,
};
