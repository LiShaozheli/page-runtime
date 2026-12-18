import { Button, Input, Space, Tag, Typography, message } from 'antd';
import {
  useDataNodeValue,
  useDataPoolActions,
  useDataPoolState,
  usePageNodePath,
  usePageState,
} from '../../index';
import type { ActionRequestContext, PageConfig } from '../../index';
import type { DemoDefinition } from '../types';

/**
 * 层级数据池 Demo（?demo=cross-level）。
 *
 * 整棵页面树只有一个 PageDataPool：
 *   root
 *   ├─ content[2]/left[1]/page        嵌套弹窗（ModalButton）
 *   └─ content[3]/columns[0]           子页 A（GridLayout 列）
 *        └─ content[1]/panels[0]       孙页（NewCollapse 面板）
 *      content[3]/columns[1]           子页 B（兄弟列）
 *
 * 每个 ReportPage 的标准状态（dataSource / loading / formData ...）都在自己的节点 state 里；
 * 业务扩展数据在节点 values 里。任何层级的组件和动作都可以按任意路径读写任意节点、甚至可以
 * 直接替换别的页面的 dataSource / 调用别的页面的运行时。
 */
const ROOT = 'root';
const CHILD_A = `${ROOT}/content[3]/columns[0]`;
const GRANDCHILD = `${CHILD_A}/content[1]/panels[0]`;
const CHILD_B = `${ROOT}/content[3]/columns[1]`;

const initialRootValues: Record<string, unknown> = {
  customer: '远山一号',
  riskLevel: 'R2',
  approval: '待审批',
  status: '草稿',
  lastAction: '—',
  updatedBy: '初始化',
};

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function DataPoolTreePanel() {
  const nodes = useDataPoolState((state) => state.nodes);
  const rootPaths = useDataPoolState((state) => state.rootPaths);
  return (
    <div
      style={{
        marginBottom: 12,
        padding: '8px 12px',
        borderRadius: 8,
        background: '#f6f8fa',
        fontSize: 12,
      }}
    >
      <Typography.Text strong>当前数据池树（rootPaths: {rootPaths.join(', ')}）</Typography.Text>
      <pre data-testid="data-pool-tree" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>
        {Object.values(nodes)
          .map(
            (node) =>
              `${node.path} [${node.kind}] ${node.title ?? node.pageName ?? ''}${node.parentPath ? ` ← ${node.parentPath}` : ''}`,
          )
          .join('\n')}
      </pre>
    </div>
  );
}

function SharedRootPanel() {
  const actions = useDataPoolActions();
  const rootPath = usePageNodePath();
  const rootValues = useDataPoolState((state) => state.nodes[ROOT]?.values);
  const grandValues = useDataPoolState(
    (state) => state.nodes[GRANDCHILD]?.values,
  );
  const values = rootValues ?? {};
  const grandValuesOrEmpty = grandValues ?? {};
  const customer = text(values.customer);
  const riskLevel = text(values.riskLevel, 'R2');
  const approval = text(values.approval, '待审批');
  const status = text(values.status, '草稿');
  const lastAction = text(values.lastAction, '—');
  const updatedBy = text(values.updatedBy, '—');
  const note = text(grandValuesOrEmpty.note);
  const approved = Boolean(grandValuesOrEmpty.approved);
  return (
    <Space orientation="vertical" size="small" style={{ marginBottom: 12, width: '100%' }}>
      <Space wrap>
        <Input
          aria-label="数据池客户名称"
          style={{ width: 180 }}
          value={customer}
          onChange={(event) => {
            actions.setNodeValue(ROOT, 'customer', event.target.value);
            actions.setNodeValue(ROOT, 'updatedBy', '父级输入');
          }}
        />
        <Input
          aria-label="数据池风险等级"
          style={{ width: 110 }}
          value={riskLevel}
          onChange={(event) => {
            actions.setNodeValue(ROOT, 'riskLevel', event.target.value);
            actions.setNodeValue(ROOT, 'updatedBy', '父级输入');
          }}
        />
        <Tag color={approved ? 'success' : 'processing'}>{approved ? '孙页已通过' : '孙页待审批'}</Tag>
        <Tag>{status}</Tag>
        <Tag color="blue">当前节点 {rootPath}</Tag>
      </Space>
      <Typography.Text type="secondary" data-testid="data-pool-root-readout">
        父页面读整棵树：客户={customer} · 风险={riskLevel} · 审批={approval} · 孙页备注={note || '—'} ·
        状态={status} · 最近动作={lastAction} · 最后修改={updatedBy}
      </Typography.Text>
      <Space wrap>
        <Button
          onClick={() => {
            actions.setNodeValue(GRANDCHILD, 'note', '父级直接写入孙页备注');
            actions.setNodeValue(ROOT, 'updatedBy', '父级跨层写孙页');
          }}
        >
          父级直接写孙页备注
        </Button>
        <Button
          onClick={() => {
            actions.setNodeDataSource(CHILD_B, {
              message: '父级通过数据池替换子页 B 的 dataSource',
            });
            actions.setNodeValue(ROOT, 'updatedBy', '父级改子页 B');
          }}
        >
          父级直接改子页 B 的数据源
        </Button>
      </Space>
    </Space>
  );
}

function SharedChildA() {
  const actions = useDataPoolActions();
  const ownPath = usePageNodePath();
  const rootValues = useDataPoolState((state) => state.nodes[ROOT]?.values);
  const grandValues = useDataPoolState(
    (state) => state.nodes[GRANDCHILD]?.values,
  );
  const customer = text(rootValues?.customer);
  const riskLevel = text(rootValues?.riskLevel);
  const note = text(grandValues?.note);
  const updatedBy = text(rootValues?.updatedBy);
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="data-pool-child-a-readout">
        子页 A（{ownPath}）跨路径读取：root.客户={customer} · root.风险={riskLevel} ·
        孙页备注={note || '—'} · 最后修改={updatedBy}
      </Typography.Text>
      <Space wrap>
        <Button
          onClick={() => {
            actions.setNodeValue(ROOT, 'customer', '稳健投资');
            actions.setNodeValue(ROOT, 'updatedBy', '子页 A');
          }}
        >
          子页 A 改为稳健投资
        </Button>
        <Button
          onClick={() => {
            actions.setNodeValue(GRANDCHILD, 'note', '子页 A 跨层写入孙页备注');
            actions.setNodeValue(ROOT, 'updatedBy', '子页 A 写孙页');
          }}
        >
          子页 A 跨层写孙页备注
        </Button>
      </Space>
    </Space>
  );
}

function SharedGrandchildPanel() {
  const actions = useDataPoolActions();
  const ownPath = usePageNodePath();
  const note = useDataNodeValue<string>(ownPath, 'note') ?? '';
  const approved = useDataNodeValue<boolean>(ownPath, 'approved') ?? false;
  const customer = useDataPoolState(
    (state) => state.nodes[ROOT]?.values.customer as string | undefined,
  );
  const updatedBy = useDataPoolState(
    (state) => state.nodes[ROOT]?.values.updatedBy as string | undefined,
  );
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="data-pool-grandchild-readout">
        孙页（{ownPath}）读自身 values 与根节点：客户={customer ?? ''} · 本页备注={note || '—'} ·
        本页审批={approved ? '已通过' : '待审批'} · 根最后修改={updatedBy ?? ''}
      </Typography.Text>
      <Space wrap>
        <Input
          aria-label="孙页审批备注"
          style={{ width: 200 }}
          value={note}
          onChange={(event) => {
            actions.setNodeValue(ownPath, 'note', event.target.value);
            actions.setNodeValue(ROOT, 'updatedBy', '孙页');
          }}
        />
        <Button
          onClick={() => {
            actions.setNodeValue(ownPath, 'approved', true);
            actions.setNodeValue(ROOT, 'approval', '已通过');
            actions.setNodeValue(ROOT, 'updatedBy', '孙页');
          }}
        >
          孙页确认通过
        </Button>
      </Space>
    </Space>
  );
}

function SharedChildB() {
  const actions = useDataPoolActions();
  const ownPath = usePageNodePath();
  // 直接订阅自己的运行时会话状态：父级从数据池写入 dataSource 后这里会实时重渲染。
  const dataSource = usePageState((state) => state.dataSource) as
    | { message?: string }
    | undefined;
  const customer = useDataPoolState(
    (state) => state.nodes[ROOT]?.values.customer as string | undefined,
  );
  const riskLevel = useDataPoolState(
    (state) => state.nodes[ROOT]?.values.riskLevel as string | undefined,
  );
  const updatedBy = useDataPoolState(
    (state) => state.nodes[ROOT]?.values.updatedBy as string | undefined,
  );
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="data-pool-child-b-readout">
        子页 B（{ownPath}）独立运行时：root.客户={customer ?? ''} · root.风险={riskLevel ?? ''} ·
        最后修改={updatedBy ?? ''}
      </Typography.Text>
      <Typography.Text data-testid="data-pool-child-b-datasource">
        子页 B 自己的 dataSource：{dataSource?.message ?? '（未设置）'}
      </Typography.Text>
      <Space wrap>
        <Button
          onClick={() => {
            actions.setNodeValue(ROOT, 'riskLevel', 'R1');
            actions.setNodeValue(ROOT, 'updatedBy', '子页 B');
          }}
        >
          子页 B 风险改为 R1
        </Button>
      </Space>
    </Space>
  );
}

function SharedModalPanel() {
  const actions = useDataPoolActions();
  const ownPath = usePageNodePath();
  const customer = useDataPoolState(
    (state) => state.nodes[ROOT]?.values.customer as string | undefined,
  );
  const riskLevel = useDataPoolState(
    (state) => state.nodes[ROOT]?.values.riskLevel as string | undefined,
  );
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="data-pool-modal-readout">
        嵌套弹窗（{ownPath}）实时读取 root：客户={customer ?? ''} · 风险={riskLevel ?? ''}
      </Typography.Text>
      <Button
        onClick={() => {
          actions.setNodeValue(ROOT, 'customer', '弹窗修改客户');
          actions.setNodeValue(ROOT, 'updatedBy', '嵌套弹窗');
        }}
      >
        弹窗内改为弹窗客户
      </Button>
    </Space>
  );
}

const page: PageConfig = {
  name: 'cross-level-demo',
  title: '层级数据池联动',
  content: [
    {
      type: 'node',
      render: () => (
        <>
          <Typography.Paragraph type="secondary">
            只有一个 PageDataPool：每个 ReportPage 都是树上节点，节点 state 保存完整页面状态、values 保存任意业务数据。
            任意层级可按 UI 路径读写任意节点；下面能看到完整节点路径、父级直写孙页 values、父级直换子页 B 的 dataSource、
            子页跨层写孙页与根节点、孙页回写根节点、弹窗写根节点，以及父级动作通过 ctx.dataPool 读取长链数据。
          </Typography.Paragraph>
          <DataPoolTreePanel />
        </>
      ),
    },
    { type: 'node', render: () => <SharedRootPanel /> },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'EffectButton',
          text: '提交数据池草稿',
          request: async (ctx: ActionRequestContext) => {
            const pool = ctx.dataPool.actions;
            return {
              ok: true as const,
              data: {
                customer: pool.getNodeValue<string>(ROOT, 'customer'),
                riskLevel: pool.getNodeValue<string>(ROOT, 'riskLevel'),
                grandchildNote: pool.getNodeValue<string>(GRANDCHILD, 'note') ?? '',
              },
            };
          },
          onSuccess: (result, ctx) => {
            const data = result.data as {
              customer?: string;
              riskLevel?: string;
              grandchildNote?: string;
            };
            ctx.dataPool.actions.patchNodeValues(ROOT, {
              status: '已提交',
              lastAction: `已提交 ${data.customer ?? ''}（${data.riskLevel ?? ''}）· 孙页备注：${data.grandchildNote || '—'}`,
              updatedBy: '父级动作',
            });
            message.success(`父级动作已提交数据池草稿：${data.customer ?? ''}`);
          },
        },
        {
          type: 'ModalButton',
          text: '打开数据池弹窗',
          title: '嵌套弹窗 · 数据池节点',
          page: {
            name: 'data-pool-modal',
            title: '数据池弹窗',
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
            name: 'data-pool-child-a',
            title: `子页 A（${CHILD_A}）`,
            content: [
              { type: 'node', render: () => <SharedChildA /> },
              {
                type: 'newCollapse',
                panels: [
                  {
                    key: 'grandchild',
                    title: `孙页（${GRANDCHILD}）`,
                    defaultOpen: true,
                    page: {
                      name: 'data-pool-grandchild',
                      title: '数据池孙页',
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
            name: 'data-pool-child-b',
            title: `子页 B（${CHILD_B}）`,
            content: [
              {
                type: 'node',
                render: () => <SharedChildB />,
              },
            ],
          },
        },
      ],
    },
  ],
};

export const crossLevelDemo: DemoDefinition = {
  key: 'cross-level',
  group: '综合',
  label: '层级数据池联动',
  description:
    '唯一 PageDataPool：整棵 UI 树的节点都在池里，任意层级按路径读写任意 state / values、直接改别的页面 dataSource、调别的页面运行时；数据链可任意长。',
  initialValues: initialRootValues,
  page,
};
