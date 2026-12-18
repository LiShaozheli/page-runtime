import { Button, Input, Space, Tag, Typography, message } from 'antd';
import {
  useSharedActions,
  useSharedState,
} from '../../index';
import type { ActionRequestContext, PageConfig } from '../../index';
import type { DemoDefinition } from '../types';

/**
 * 跨层级共享联动 Demo（?demo=cross-level）。
 *
 * 结构：父页面 → GridLayout 两个独立运行时子页（A/B）→ A 内 NewCollapse 孙页；另有一个 ModalButton 嵌套弹窗。
 * 所有层级共享同一个 PageSharedStore，但各自页面的 dataSource / formData 仍完全隔离：
 * - 父级输入 → 子 / 孙 / 兄弟 / 弹窗实时更新；
 * - 子页按钮 → 父级与兄弟实时更新；
 * - 孙页审批 / 弹窗写入 → 父级和其他分支实时更新；
 * - 父级动作通过 ctx.shared 读写共享 store。
 */
const initialSharedState: Record<string, unknown> = {
  customer: '远山一号',
  riskLevel: 'R2',
  note: '',
  approved: false,
  status: '草稿',
  lastAction: '—',
  updatedBy: '初始化',
};

function useSharedText(key: string, fallback = ''): string {
  return useSharedState((values) =>
    typeof values[key] === 'string' ? (values[key] as string) : fallback,
  );
}

function SharedRootPanel() {
  const actions = useSharedActions();
  const customer = useSharedText('customer');
  const riskLevel = useSharedText('riskLevel', 'R2');
  const note = useSharedText('note');
  const approved = useSharedState((values) => Boolean(values.approved));
  const status = useSharedText('status', '草稿');
  const lastAction = useSharedText('lastAction', '—');
  const updatedBy = useSharedText('updatedBy', '—');
  return (
    <Space orientation="vertical" size="small" style={{ marginBottom: 12, width: '100%' }}>
      <Space wrap>
        <Input
          aria-label="共享客户名称"
          style={{ width: 180 }}
          value={customer}
          onChange={(event) => {
            actions.set('customer', event.target.value);
            actions.set('updatedBy', '父级输入');
          }}
        />
        <Input
          aria-label="共享风险等级"
          style={{ width: 110 }}
          value={riskLevel}
          onChange={(event) => {
            actions.set('riskLevel', event.target.value);
            actions.set('updatedBy', '父级输入');
          }}
        />
        <Tag color={approved ? 'success' : 'processing'}>
          {approved ? '已通过' : '待审批'}
        </Tag>
        <Tag>{status}</Tag>
      </Space>
      <Typography.Text type="secondary" data-testid="shared-root-readout">
        父页面读取共享 store：客户={customer} · 风险={riskLevel} · 备注={note || '—'} ·
        审批={approved ? '已通过' : '待审批'} · 状态={status} · 最近动作={lastAction} · 最后修改=
        {updatedBy}
      </Typography.Text>
    </Space>
  );
}

function SharedChildA() {
  const actions = useSharedActions();
  const customer = useSharedText('customer');
  const riskLevel = useSharedText('riskLevel');
  const note = useSharedText('note');
  const updatedBy = useSharedText('updatedBy');
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="shared-child-a-readout">
        子页 A 实时读取：客户={customer} · 风险={riskLevel} · 备注={note || '—'} · 修改方={updatedBy}
      </Typography.Text>
      <Space wrap>
        <Button
          onClick={() => {
            actions.set('customer', '稳健投资');
            actions.set('updatedBy', '子页 A');
          }}
        >
          子页 A 改为稳健投资
        </Button>
      </Space>
    </Space>
  );
}

function SharedChildB() {
  const actions = useSharedActions();
  const customer = useSharedText('customer');
  const riskLevel = useSharedText('riskLevel');
  const approved = useSharedState((values) => Boolean(values.approved));
  const updatedBy = useSharedText('updatedBy');
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="shared-child-b-readout">
        子页 B（独立页面运行时）实时读取：客户={customer} · 风险={riskLevel} · 审批=
        {approved ? '已通过' : '待审批'} · 修改方={updatedBy}
      </Typography.Text>
      <Space wrap>
        <Button
          onClick={() => {
            actions.set('riskLevel', 'R1');
            actions.set('updatedBy', '子页 B');
          }}
        >
          子页 B 风险改为 R1
        </Button>
      </Space>
    </Space>
  );
}

function SharedGrandchildPanel() {
  const actions = useSharedActions();
  const customer = useSharedText('customer');
  const note = useSharedText('note');
  const approved = useSharedState((values) => Boolean(values.approved));
  const updatedBy = useSharedText('updatedBy');
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="shared-grandchild-readout">
        孙页（A 内折叠面板）实时读取：客户={customer} · 备注={note || '—'} · 审批=
        {approved ? '已通过' : '待审批'} · 修改方={updatedBy}
      </Typography.Text>
      <Space wrap>
        <Input
          aria-label="孙页审批备注"
          style={{ width: 200 }}
          value={note}
          onChange={(event) => {
            actions.set('note', event.target.value);
            actions.set('updatedBy', '孙页');
          }}
        />
        <Button
          onClick={() => {
            actions.set('approved', true);
            actions.set('updatedBy', '孙页');
          }}
        >
          孙页确认通过
        </Button>
      </Space>
    </Space>
  );
}

function SharedModalPanel() {
  const actions = useSharedActions();
  const customer = useSharedText('customer');
  const riskLevel = useSharedText('riskLevel');
  const updatedBy = useSharedText('updatedBy');
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="shared-modal-readout">
        嵌套弹窗实时读取：客户={customer} · 风险={riskLevel} · 修改方={updatedBy}
      </Typography.Text>
      <Button
        onClick={() => {
          actions.set('customer', '弹窗修改客户');
          actions.set('updatedBy', '嵌套弹窗');
        }}
      >
        弹窗内改为弹窗客户
      </Button>
    </Space>
  );
}

const page: PageConfig = {
  name: 'cross-level-demo',
  title: '跨层级共享联动',
  content: [
    {
      type: 'node',
      render: () => (
        <Typography.Paragraph type="secondary">
          根 ReportPage 创建一份 PageSharedStore，所有嵌套 ReportPage 自动继承同一实例；各自页面运行时仍然独立。
          父级输入、子页 A/B、孙页与嵌套弹窗共享实时数据，动作可通过 ctx.shared 读写。
        </Typography.Paragraph>
      ),
    },
    { type: 'node', render: () => <SharedRootPanel /> },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'EffectButton',
          text: '提交共享草稿',
          request: async (ctx: ActionRequestContext) => ({
            ok: true as const,
            data: {
              customer: ctx.shared.actions.get<string>('customer'),
              riskLevel: ctx.shared.actions.get<string>('riskLevel'),
            },
          }),
          onSuccess: (result, ctx) => {
            const data = result.data as { customer?: string; riskLevel?: string };
            ctx.shared.actions.set('status', '已提交');
            ctx.shared.actions.set(
              'lastAction',
              `已提交 ${data.customer ?? ''}（${data.riskLevel ?? ''}）`,
            );
            ctx.shared.actions.set('updatedBy', '父级动作');
            message.success(`父级动作已提交共享草稿：${data.customer ?? ''}`);
          },
        },
        {
          type: 'ModalButton',
          text: '打开共享联动弹窗',
          title: '嵌套弹窗 · 共享 store',
          page: {
            name: 'shared-modal',
            title: '共享弹窗',
            content: [{ type: 'node', render: () => <SharedModalPanel /> }],
          },
        },
      ],
    },
    {
      type: 'gridLayout',
      gutter: 16,
      columns: [
        {
          span: 12,
          page: {
            name: 'shared-child-a',
            title: '子页 A（独立运行时 + 共享 store）',
            content: [
              { type: 'node', render: () => <SharedChildA /> },
              {
                type: 'newCollapse',
                panels: [
                  {
                    key: 'grandchild',
                    title: '孙页 · 审批（再嵌套一层）',
                    defaultOpen: true,
                    page: {
                      name: 'shared-grandchild',
                      title: '孙页',
                      content: [{ type: 'node', render: () => <SharedGrandchildPanel /> }],
                    },
                  },
                ],
              },
            ],
          },
        },
        {
          span: 12,
          page: {
            name: 'shared-child-b',
            title: '子页 B（兄弟页面）',
            content: [{ type: 'node', render: () => <SharedChildB /> }],
          },
        },
      ],
    },
  ],
};

export const crossLevelDemo: DemoDefinition = {
  key: 'cross-level',
  group: '综合',
  label: '跨层级共享联动',
  description:
    '根 ReportPage 创建共享 store，父页面 / 子页 A/B / 孙页 / 嵌套弹窗自动继承同一份 Zustand 共享状态，实时双向联动。',
  sharedState: initialSharedState,
  page,
};
