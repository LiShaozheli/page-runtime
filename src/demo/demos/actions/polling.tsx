import { Button, Space, Typography } from 'antd';
import { usePageActions, usePageState } from '../../../index';
import type { PageConfig } from '../../../index';
import type { DemoDefinition } from '../../types';

function PollingProbe() {
  const pollingData = usePageState((state) => state.pollingData) as
    | { tick?: number; at?: string }
    | undefined;
  const pollingRunning = usePageState((state) => state.pollingRunning);
  const actions = usePageActions();
  return (
    <Space orientation="vertical" size="middle">
      <Typography.Text data-testid="polling-data">
        轮询数据：tick={pollingData?.tick ?? '—'} · 时间={pollingData?.at ?? '等待首次返回'}
      </Typography.Text>
      <Typography.Text type="secondary" data-testid="polling-running">
        轮询运行中：{pollingRunning ? '是' : '否'}
      </Typography.Text>
      <Button onClick={() => actions.setError('手动触发错误提示（演示页面错误条）')}>
        触发错误提示
      </Button>
    </Space>
  );
}

const page: PageConfig = {
  name: 'polling-demo',
  title: '轮询与状态',
  polling: {
    request: { url: '/api/demo/poll', method: 'GET' },
    intervalMs: 500,
  },
  content: [
    {
      type: 'node',
      render: () => (
        <Typography.Paragraph type="secondary">
          每 500ms 轮询一次；pollingData / pollingRunning 进入可订阅的 PageState；页面隐藏时暂停；错误写入 state.error 并显示在顶部错误条。下方按钮演示错误提示条。
        </Typography.Paragraph>
      ),
    },
    { type: 'node', render: () => <PollingProbe /> },
  ],
};

export const pollingDemo: DemoDefinition = {
  key: 'polling',
  group: '运行时',
  label: '轮询与错误态',
  description:
    'PageRuntime 轮询：可订阅 pollingData / pollingRunning、页面可见性暂停；手动 setError 触发页面错误条。',
  page,
};
