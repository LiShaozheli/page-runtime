import { Button, Space, Typography, message } from 'antd';
import { usePageActions, usePageState } from '../../../index';
import type { ActionRequestContext, PageConfig } from '../../../index';
import type { DemoDefinition } from '../../types';

function NestedValueEditor() {
  const dataSource = usePageState((state) => state.dataSource) as
    | { value?: string }
    | undefined;
  const actions = usePageActions();
  return (
    <Space orientation="vertical" style={{ width: '100%' }}>
      <Typography.Text data-testid="nested-value">
        嵌套页面数据：{dataSource?.value ?? '（初始为空）'}
      </Typography.Text>
      <Space>
        <Button onClick={() => actions.setDataSource({ value: '嵌套值 A' })}>设为 A</Button>
        <Button onClick={() => actions.setDataSource({ value: '嵌套值 B' })}>设为 B</Button>
      </Space>
      <Typography.Text type="secondary">
        这里的按钮修改的是嵌套 ReportPage 自己的 store；外层通过 ref 读取确认时的最新值。
      </Typography.Text>
    </Space>
  );
}

function NestedDrawerInfo() {
  const dataSource = usePageState((state) => state.dataSource) as
    | { rows?: unknown[] }
    | undefined;
  return (
    <Typography.Paragraph data-testid="drawer-nested-info">
      抽屉内是一个独立 ReportPage，读取显式传入的页面数据；当前页面数据行：{dataSource?.rows?.length ?? 0} 条。
    </Typography.Paragraph>
  );
}

const nestedValuePage: PageConfig = {
  name: 'nested-value',
  title: '编辑嵌套值',
  content: [{ type: 'node', render: () => <NestedValueEditor /> }],
};

const nestedDrawerPage: PageConfig = {
  name: 'nested-drawer',
  title: '嵌套抽屉内容',
  content: [{ type: 'node', render: () => <NestedDrawerInfo /> }],
};

const page: PageConfig = {
  name: 'modal-button-demo',
  title: '弹窗 / 抽屉 ModalButton',
  content: [
    {
      type: 'node',
      render: () => (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
          演示普通弹窗、带 request 的弹窗提交嵌套页面最新数据、抽屉嵌套页面。
        </Typography.Paragraph>
      ),
    },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'ModalButton',
          text: '提交嵌套页最新值',
          title: '编辑嵌套数据后提交',
          page: nestedValuePage,
          request: {
            url: '/api/demo/echo',
            method: 'POST',
            body: (ctx: ActionRequestContext) => ctx.arg,
          },
          onSuccess: (result) => {
            message.success(`已提交嵌套最新数据：${JSON.stringify((result.data as { received?: unknown }).received)}`);
          },
        },
        {
          type: 'ModalButton',
          text: '抽屉查看嵌套概览',
          title: '嵌套抽屉',
          shellType: 'drawer',
          page: nestedDrawerPage,
        },
        {
          type: 'ModalButton',
          text: '普通弹窗（无 request）',
          title: '普通弹窗',
          page: {
            name: 'plain-modal',
            content: [
              { type: 'descriptions', fields: [{ label: '说明', value: () => '没有 request 时，弹窗底部显示单个“关闭”按钮。' }] },
            ],
          },
        },
      ],
    },
  ],
};

export const modalButtonDemo: DemoDefinition = {
  key: 'modal-button',
  group: '动作组件',
  label: '弹窗 / 抽屉 ModalButton',
  description:
    'ModalButton：带 request 的弹窗（确认时读取嵌套运行时最新 dataSource 作为 arg）、抽屉嵌套页面、无 request 的普通弹窗。',
  page,
};
