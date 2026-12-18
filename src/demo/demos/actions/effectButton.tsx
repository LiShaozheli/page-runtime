import { Space, Typography, message } from 'antd';
import { usePageState } from '../../../index';
import type { ActionRequestContext, PageConfig } from '../../../index';
import type { DemoDefinition } from '../../types';

function EchoProbe() {
  const dataSource = usePageState((state) => state.dataSource) as
    | { received?: unknown; at?: string }
    | undefined;
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Typography.Text type="secondary" data-testid="effect-echo">
        页面数据：{JSON.stringify(dataSource?.received ?? null)} · 加载时间：{dataSource?.at ?? '—'}
      </Typography.Text>
    </Space>
  );
}

const page: PageConfig = {
  name: 'effect-demo',
  title: '异步按钮 EffectButton',
  request: {
    url: '/api/demo/echo',
    method: 'POST',
    body: () => ({ source: 'effect-page' }),
  },
  content: [
    { type: 'node', render: () => <EchoProbe /> },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'EffectButton',
          text: '成功并刷新页面',
          request: {
            url: '/api/demo/echo',
            method: 'POST',
            body: (ctx: ActionRequestContext) => ({ action: 'success', formData: ctx.formData }),
          },
          refreshOnSuccess: true,
          onSuccess: (result) => {
            message.success(`成功动作已完成：${JSON.stringify((result.data as { received?: unknown }).received)}`);
          },
        },
        {
          type: 'EffectButton',
          text: '只读成功（默认不刷新）',
          request: async (ctx) => ({ ok: true, data: { echo: ctx.dataSource } }),
          onSuccess: () => {
            message.success('只读动作成功（refreshOnSuccess 默认 false）');
          },
        },
        {
          type: 'EffectButton',
          text: '带确认',
          confirmText: '确认执行这个动作？',
          request: {
            url: '/api/demo/echo',
            method: 'POST',
            body: () => ({ action: 'confirm' }),
          },
          onSuccess: () => {
            message.success('确认动作已完成');
          },
        },
        {
          type: 'EffectButton',
          text: '模拟失败',
          request: { url: '/api/demo/fail', method: 'POST' },
          refreshOnSuccess: true,
          onSuccess: () => {
            message.success('失败动作不应该触发 onSuccess');
          },
        },
        {
          type: 'EffectButton',
          text: '延迟动作（450ms）',
          request: {
            url: '/api/demo/slow',
            method: 'POST',
            body: () => ({ action: 'slow' }),
          },
          onSuccess: () => {
            message.success('延迟动作完成');
          },
        },
        {
          type: 'EffectButton',
          text: '禁用动作',
          disabled: true,
          request: { url: '/api/demo/echo', method: 'POST' },
        },
      ],
    },
    {
      type: 'descriptions',
      title: '本页演示点',
      fields: [
        { label: '默认刷新策略', value: () => 'refreshOnSuccess 默认 false；只有“成功并刷新页面”设为 true' },
        { label: '失败路径', value: () => '模拟失败会请求 500 并提示错误，不调用 onSuccess、不刷新页面' },
        { label: '确认与禁用', value: () => '带确认显示 Popconfirm；禁用动作不可点击' },
      ],
    },
  ],
};

export const effectButtonDemo: DemoDefinition = {
  key: 'effect-button',
  group: '动作组件',
  label: '异步按钮 EffectButton',
  description:
    'EffectButton：成功并刷新、只读成功（默认不刷新）、Popconfirm 确认、模拟失败、延迟 loading、禁用态。',
  page,
};
