import { Button, Input, Space, Tag, Typography, message } from 'antd';
import {
  executeRequest,
  useDataPoolState,
  usePageActions,
  usePageDataPool,
  usePageNodePath,
  usePageState,
} from '../../index';
import type {
  ActionConfig,
  ActionRequestContext,
  FormColumnConfig,
  FormFieldOption,
  PageConfig,
  PageDataNode,
  ProFormCellContext,
  SearchValuesChangeHandler,
} from '../../index';
import { DICTIONARIES } from '../mock';
import type { LedgerRow } from '../mock';
import type { DemoDefinition } from '../types';

const ROOT = 'root';
const FULL_TABLE = 'full-ledger';

const money = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function findNodePath(nodes: Record<string, PageDataNode>, pageName: string): string | undefined {
  return Object.values(nodes).find((node) => node.pageName === pageName)?.path;
}

function partyList(datas: unknown[]): { partyCode: string; partyName: string }[] {
  for (const item of datas ?? []) {
    if (
      Array.isArray(item) &&
      item.some(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          typeof (entry as { partyCode?: unknown }).partyCode === 'string',
      )
    ) {
      return item as { partyCode: string; partyName: string }[];
    }
  }
  return [];
}

async function loadCategories(ctx: ActionRequestContext): Promise<FormFieldOption[]> {
  const result = await executeRequest({ url: '/api/demo/options', method: 'GET' }, ctx);
  return result.ok && Array.isArray(result.data)
    ? (result.data as FormFieldOption[])
    : [];
}

async function uploadWithSchemaAndPolling(ctx: ActionRequestContext) {
  const arg = ctx.arg as
    | { file?: File; fieldsValue?: Record<string, unknown> }
    | undefined;
  const file = arg?.file;
  if (!file) {
    return { ok: false as const, error: null, message: '请先选择文件' };
  }
  const formData = new FormData();
  formData.append('file', file, file.name);
  const batchName = arg?.fieldsValue?.batchName;
  if (batchName !== undefined) formData.append('batchName', String(batchName));
  return executeRequest<{ uploaded: boolean; name: string; size: number; taskId: string }>(
    { url: '/api/demo/upload-start', method: 'POST', body: formData },
    ctx,
  );
}

const searchColumns: FormColumnConfig[] = [
  { name: 'keyword', label: '关键字', placeholder: '台账名称或编码' },
  {
    name: 'status',
    label: '状态',
    valueType: 'select',
    placeholder: '全部状态',
    options: [
      { label: '存续', value: 'active' },
      { label: '已了结', value: 'closed' },
    ],
  },
  {
    dataIndex: 'clientNum',
    title: '客户号（valueEnum 联动）',
    valueType: 'select',
    fieldProps: { showSearch: true, allowClear: true },
    valueEnum: (datas: unknown[]) =>
      new Map(partyList(datas).map((party) => [party.partyCode, party.partyCode])),
  },
  {
    dataIndex: 'clientName',
    title: '客户名称（双向回填）',
    valueType: 'select',
    fieldProps: { showSearch: true, allowClear: true },
    valueEnum: (datas: unknown[]) =>
      new Map(partyList(datas).map((party) => [party.partyName, party.partyName])),
  },
  {
    name: 'category',
    label: '产品类别（动态 options）',
    valueType: 'select',
    options: loadCategories,
    placeholder: '提交后按 formData 重新解析',
  },
];

const handleSearchChange: SearchValuesChangeHandler = (
  changedValues,
  _allValues,
  formRef,
  ctx,
) => {
  const parties = partyList(ctx.listData);
  if (Object.prototype.hasOwnProperty.call(changedValues, 'clientNum')) {
    const party = parties.find((item) => item.partyCode === changedValues.clientNum);
    if (party) formRef.current?.setFieldsValue({ clientName: party.partyName });
  }
  if (Object.prototype.hasOwnProperty.call(changedValues, 'clientName')) {
    const party = parties.find((item) => item.partyName === changedValues.clientName);
    if (party) formRef.current?.setFieldsValue({ clientNum: party.partyCode });
  }
};

function riskTag(value: unknown) {
  const risk = String(value ?? '—');
  return <Tag color={risk === 'R4' ? 'red' : risk === 'R3' ? 'orange' : 'green'}>{risk}</Tag>;
}

function statusText(value: unknown): string {
  return value === 'closed' ? '已了结' : '存续';
}

function FullProbe() {
  const loading = usePageState((state) => state.loading);
  const totalCount = usePageState((state) => state.totalCount);
  const selected = usePageState(
    (state) => state.selectedRowsByTable[FULL_TABLE]?.length ?? 0,
  );
  const pollingData = usePageState((state) => state.pollingData) as
    | { tick?: number; at?: string }
    | undefined;
  const actions = usePageActions();
  return (
    <Space
      orientation="vertical"
      size="small"
      style={{ marginBottom: 12, width: '100%', padding: '10px 14px', background: '#f7f9fc', borderRadius: 8 }}
    >
      <Typography.Paragraph type="secondary" style={{ margin: 0 }} data-testid="full-intro">
        全功能总览：查询表单（ProForm 双向联动、valueEnum(datas)、动态 options）、可折叠布局、分页与行内编辑、ProForm 单元格、七类动作、
        描述列表、栅格与折叠嵌套、Tabs 弹窗、轮询、错误条，以及父子孙跨层数据池联动。下方可逐项操作，数据全部来自本地 mock transport。
      </Typography.Paragraph>
      <Space wrap data-testid="full-runtime-probe">
        <Tag color={loading ? 'processing' : 'default'}>{loading ? '加载中…' : '就绪'}</Tag>
        <Tag>台账共 {totalCount} 条</Tag>
        <Tag>已勾选 {selected} 条</Tag>
        <Tag>轮询 tick：{pollingData?.tick ?? '—'}</Tag>
        <Button size="small" onClick={() => actions.setError('全功能 Demo：手动触发页面错误条')}>
          触发错误条
        </Button>
      </Space>
      <DataPoolTreePanel />
    </Space>
  );
}

function DataPoolTreePanel() {
  const nodes = useDataPoolState((state) => state.nodes);
  const rootPaths = useDataPoolState((state) => state.rootPaths);
  return (
    <div style={{ padding: '8px 12px', borderRadius: 8, background: '#fff', fontSize: 12 }}>
      <Typography.Text strong>当前数据池树（rootPaths: {rootPaths.join(', ')}）</Typography.Text>
      <pre data-testid="full-pool-tree" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>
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

function rootValues() {
  return {
    customer: '远山一号',
    riskLevel: 'R2',
    approval: '待审批',
    status: '草稿',
    lastAction: '—',
    updatedBy: '初始化',
  };
}

function PoolRootPanel() {
  const pool = usePageDataPool();
  const rootPath = usePageNodePath();
  const values = useDataPoolState((state) => state.nodes[ROOT]?.values);
  const note = useDataPoolState((state) => {
    const path = findNodePath(state.nodes, 'full-grandchild');
    return path ? text(state.nodes[path]?.values.note) : '';
  });
  const customer = text(values?.customer);
  const riskLevel = text(values?.riskLevel, 'R2');
  const approval = text(values?.approval, '待审批');
  const status = text(values?.status, '草稿');
  const lastAction = text(values?.lastAction, '—');
  const updatedBy = text(values?.updatedBy, '—');
  return (
    <Space orientation="vertical" size="small" style={{ marginBottom: 12, width: '100%' }}>
      <Space wrap>
        <Input
          aria-label="全功能·根客户"
          style={{ width: 190 }}
          value={customer}
          onChange={(event) => {
            const next = event.target.value;
            pool.update((draft) => {
              draft.nodes[ROOT].values.customer = next;
              draft.nodes[ROOT].values.updatedBy = '父级输入';
            });
          }}
        />
        <Input
          aria-label="全功能·根风险等级"
          style={{ width: 120 }}
          value={riskLevel}
          onChange={(event) => {
            const next = event.target.value;
            pool.update((draft) => {
              draft.nodes[ROOT].values.riskLevel = next;
              draft.nodes[ROOT].values.updatedBy = '父级输入';
            });
          }}
        />
        <Tag color={approval === '已通过' ? 'success' : 'processing'}>{approval === '已通过' ? '孙页已通过' : '孙页待审批'}</Tag>
        <Tag>{status}</Tag>
        <Tag color="blue">当前节点 {rootPath}</Tag>
      </Space>
      <Typography.Text type="secondary" data-testid="full-root-readout">
        父页面读整棵树：客户={customer} · 风险={riskLevel} · 审批={approval} · 孙页备注={note || '—'} · 状态={status} · 最近动作={lastAction} · 最后修改={updatedBy}
      </Typography.Text>
      <Space wrap>
        <Button
          onClick={() => {
            pool.update((draft) => {
              const grandPath = findNodePath(
                draft.nodes as unknown as Record<string, PageDataNode>,
                'full-grandchild',
              );
              if (grandPath) draft.nodes[grandPath].values.note = '父级跨层写入孙页备注';
              draft.nodes[ROOT].values.updatedBy = '父级跨层写孙页';
            });
          }}
        >
          父级写孙页备注
        </Button>
        <Button
          onClick={() => {
            pool.update((draft) => {
              const childBPath = findNodePath(
                draft.nodes as unknown as Record<string, PageDataNode>,
                'full-child-b',
              );
              if (childBPath) {
                draft.nodes[childBPath].state.dataSource = {
                  message: '父级通过数据池替换子页 B 的 dataSource',
                };
              }
              draft.nodes[ROOT].values.updatedBy = '父级替换子页 B 数据源';
            });
          }}
        >
          父级替换子页 B 数据源
        </Button>
      </Space>
    </Space>
  );
}

function PoolChildPanel() {
  const pool = usePageDataPool();
  const ownPath = usePageNodePath();
  const rootValues = useDataPoolState((state) => state.nodes[ROOT]?.values);
  const note = useDataPoolState((state) => {
    const path = findNodePath(state.nodes, 'full-grandchild');
    return path ? text(state.nodes[path]?.values.note) : '';
  });
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%', marginBottom: 8 }}>
      <Typography.Text type="secondary" data-testid="full-child-a-readout">
        子页 A（{ownPath}）读取根与孙页：客户={text(rootValues?.customer)} · 风险={text(rootValues?.riskLevel)} · 孙页备注={note || '—'} · 最后修改={text(rootValues?.updatedBy)}
      </Typography.Text>
      <Space wrap>
        <Button
          size="small"
          onClick={() => {
            pool.update((draft) => {
              draft.nodes[ROOT].values.customer = '稳健投资';
              draft.nodes[ROOT].values.updatedBy = '子页 A';
            });
          }}
        >
          子页 A 改客户
        </Button>
        <Button
          size="small"
          onClick={() => {
            pool.update((draft) => {
              const grandPath = findNodePath(
                draft.nodes as unknown as Record<string, PageDataNode>,
                'full-grandchild',
              );
              if (grandPath) draft.nodes[grandPath].values.note = '子页 A 跨层写入孙页备注';
              draft.nodes[ROOT].values.updatedBy = '子页 A 写孙页';
            });
          }}
        >
          子页 A 写孙页备注
        </Button>
      </Space>
    </Space>
  );
}

function PoolGrandchildPanel() {
  const pool = usePageDataPool();
  const ownPath = usePageNodePath();
  const note = useDataPoolState((state) => text(state.nodes[ownPath]?.values.note));
  const approved = useDataPoolState((state) => Boolean(state.nodes[ownPath]?.values.approved));
  const rootValues = useDataPoolState((state) => state.nodes[ROOT]?.values);
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="full-grandchild-readout">
        孙页（{ownPath}）读自身 values 与根：客户={text(rootValues?.customer)} · 本页备注={note || '—'} · 本页审批={approved ? '已通过' : '待审批'} · 根最后修改={text(rootValues?.updatedBy)}
      </Typography.Text>
      <Space wrap>
        <Input
          aria-label="全功能·孙页审批备注"
          style={{ width: 200 }}
          value={note}
          onChange={(event) => {
            const next = event.target.value;
            pool.update((draft) => {
              draft.nodes[ownPath].values.note = next;
              draft.nodes[ROOT].values.updatedBy = '孙页';
            });
          }}
        />
        <Button
          size="small"
          onClick={() => {
            pool.update((draft) => {
              draft.nodes[ownPath].values.approved = true;
              draft.nodes[ROOT].values.approval = '已通过';
              draft.nodes[ROOT].values.updatedBy = '孙页';
            });
          }}
        >
          孙页确认通过
        </Button>
      </Space>
    </Space>
  );
}

function PoolSiblingPanel() {
  const pool = usePageDataPool();
  const ownPath = usePageNodePath();
  const dataSource = usePageState((state) => state.dataSource) as
    | { message?: string }
    | undefined;
  const rootValues = useDataPoolState((state) => state.nodes[ROOT]?.values);
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="full-child-b-readout">
        子页 B（{ownPath}）独立运行时：客户={text(rootValues?.customer)} · 风险={text(rootValues?.riskLevel)} · 最后修改={text(rootValues?.updatedBy)}
      </Typography.Text>
      <Typography.Text data-testid="full-child-b-datasource">
        子页 B 自己的 dataSource：{dataSource?.message ?? '（未设置）'}
      </Typography.Text>
      <Button
        size="small"
        style={{ alignSelf: 'flex-start' }}
        onClick={() => {
          pool.update((draft) => {
            draft.nodes[ROOT].values.riskLevel = 'R1';
            draft.nodes[ROOT].values.updatedBy = '子页 B';
          });
        }}
      >
        子页 B 将风险改为 R1
      </Button>
    </Space>
  );
}

function PoolModalPanel() {
  const pool = usePageDataPool();
  const ownPath = usePageNodePath();
  const rootValues = useDataPoolState((state) => state.nodes[ROOT]?.values);
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      <Typography.Text type="secondary" data-testid="full-modal-readout">
        嵌套弹窗（{ownPath}）实时读取 root：客户={text(rootValues?.customer)} · 风险={text(rootValues?.riskLevel)} · 审批={text(rootValues?.approval)}
      </Typography.Text>
      <Button
        size="small"
        style={{ alignSelf: 'flex-start' }}
        onClick={() => {
          pool.update((draft) => {
            draft.nodes[ROOT].values.customer = '弹窗修改客户';
            draft.nodes[ROOT].values.updatedBy = '嵌套弹窗';
          });
        }}
      >
        弹窗内将客户改为弹窗客户
      </Button>
    </Space>
  );
}

const fullModalTabs: PageConfig[] = [
  {
    name: 'full-modal-overview',
    title: '联动概览',
    content: [
      {
        type: 'descriptions',
        dataKey: 'summary',
        title: '根页面数据快照',
        fields: [
          {
            label: '台账数量',
            value: ({ dataSource }) =>
              String((dataSource as { totalCount?: number } | undefined)?.totalCount ?? '—'),
          },
          {
            label: '资产合计',
            value: ({ dataSource }) => {
              const total = (dataSource as { totalAmount?: number } | undefined)?.totalAmount;
              return typeof total === 'number' ? `¥${money.format(total)}` : '—';
            },
          },
        ],
      },
      { type: 'node', render: () => <PoolModalPanel /> },
    ],
  },
  {
    name: 'full-modal-pool',
    title: 'Tabs 与数据池',
    content: [
      {
        type: 'node',
        render: () => (
          <Typography.Paragraph type="secondary" data-testid="full-modal-tab2">
            第二个页签：ModalButton 的 page 可以是 PageConfig[]，弹窗与抽屉内部同样使用 Tabs、嵌套页面和同一棵数据池树。第一个页签内的自定义组件写根节点，父页面与全部子页同步更新。
          </Typography.Paragraph>
        ),
      },
      {
        type: 'descriptions',
        fields: [
          { label: '结构', value: () => 'ModalButton.page = PageConfig[] → 弹窗内 Tabs → 多个同构页签' },
          { label: '数据', value: () => '弹窗页按动作路径 /page 注册数据池节点，关闭时递归注销' },
        ],
      },
    ],
  },
];

function rowDetailPage(): PageConfig {
  return {
    name: 'full-row-detail',
    title: '台账详情',
    content: [
      {
        type: 'descriptions',
        title: '行记录详情（抽屉嵌套页面）',
        fields: [
          { label: '编码', value: ({ dataSource }) => String((dataSource as LedgerRow | undefined)?.code ?? '—') },
          { label: '名称', value: ({ dataSource }) => String((dataSource as LedgerRow | undefined)?.name ?? '—') },
          { label: '产品', value: ({ dataSource }) => String((dataSource as LedgerRow | undefined)?.product ?? '—') },
          { label: '状态', value: ({ dataSource }) => statusText((dataSource as LedgerRow | undefined)?.status) },
          {
            label: '金额',
            value: ({ dataSource }) => {
              const amount = (dataSource as LedgerRow | undefined)?.amount;
              return typeof amount === 'number' ? `¥${money.format(amount)}` : '—';
            },
          },
          { label: '经理', value: ({ dataSource }) => String((dataSource as LedgerRow | undefined)?.manager ?? '—') },
          { label: '备注', value: ({ dataSource }) => String((dataSource as LedgerRow | undefined)?.remark ?? '—') },
        ],
      },
    ],
  };
}

const checkSelectedAction: ActionConfig = {
  type: 'EffectButton',
  text: '核对选中行',
  request: async (ctx) => {
    const selected = ctx.selectedRows as LedgerRow[];
    if (selected.length === 0) {
      return { ok: false, error: null, message: '请先勾选数据' };
    }
    return { ok: true, data: { checked: selected.length } };
  },
  onSuccess: (result) => {
    message.success(`已核对 ${(result.data as { checked: number }).checked} 行`);
  },
};

const submitPoolAction: ActionConfig = {
  type: 'EffectButton',
  text: '提交数据池草稿',
  request: async (ctx) => {
    const { nodes } = ctx.dataPool.getState();
    const grandPath = findNodePath(nodes, 'full-grandchild');
    return {
      ok: true as const,
      data: {
        customer: text(nodes[ROOT]?.values.customer),
        riskLevel: text(nodes[ROOT]?.values.riskLevel),
        grandchildNote: grandPath ? text(nodes[grandPath]?.values.note) : '',
      },
    };
  },
  onSuccess: (result, ctx) => {
    const data = result.data as { customer?: string; riskLevel?: string; grandchildNote?: string };
    ctx.dataPool.update((draft) => {
      const root = draft.nodes[ROOT];
      if (!root) return;
      root.values.status = '已提交';
      root.values.lastAction = `已提交 ${data.customer ?? ''}（${data.riskLevel ?? ''}）· 孙页备注：${data.grandchildNote || '—'}`;
      root.values.updatedBy = '父级动作';
    });
    message.success(`数据池草稿已提交：${data.customer ?? ''}`);
  },
};

const batchAction: ActionConfig = {
  type: 'BatchHandling',
  text: '批量归档',
  title: '批量归档选中行',
  request: {
    url: '/api/ledger/batch-archive',
    method: 'POST',
    body: (ctx: ActionRequestContext) => ctx.selectedRows,
  },
  refreshOnSuccess: true,
  onSuccess: (result) => {
    message.success(`已归档 ${(result.data as { archived?: number }).archived ?? 0} 行`);
  },
};

const uploadAction: ActionConfig = {
  type: 'UploadButton',
  text: '导入台账',
  title: '导入台账（模板 / 附加表单 / 二次确认 / 进度轮询）',
  accept: ['csv', 'txt'],
  mimeTypes: ['text/csv', 'text/plain'],
  maxSizeMB: 1,
  templates: [
    {
      text: '下载导入模板',
      request: { url: '/api/demo/template', method: 'GET', responseType: 'blob' },
    },
  ],
  schemaForm: {
    columns: [
      {
        dataIndex: 'batchName',
        title: '批次名称',
        fieldProps: { placeholder: '例如：2026-12 批次' },
        formItemProps: { rules: [{ required: true, message: '请填写批次名称' }] },
      },
    ],
  },
  confirmRequest: {
    url: '/api/demo/upload-confirm',
    method: 'POST',
    body: (ctx: ActionRequestContext) => ctx.arg,
  },
  confirmRequestTitle: '上传前二次确认',
  uploadRequest: uploadWithSchemaAndPolling,
  polling: { request: { url: '/api/demo/upload-progress', method: 'GET' }, intervalMs: 300 },
  refreshOnSuccess: true,
  onSuccess: (result) => {
    const data = result.data as { success?: number; total?: number };
    message.success(`上传任务完成：${data.success ?? 0}/${data.total ?? 0}`);
  },
};

const exportAction: ActionConfig = {
  type: 'DownloadExcel',
  text: '导出当前页',
  request: { url: '/api/ledger/export', method: 'GET', responseType: 'blob' },
  fileName: '全功能台账导出.csv',
  onSuccess: () => {
    message.success('已开始下载台账 CSV');
  },
};

const moreAction: ActionConfig = {
  type: 'DropdownButton',
  text: '更多操作',
  items: [
    {
      key: 'echo',
      label: '命令：发送查询条件',
      request: {
        url: '/api/demo/echo',
        method: 'POST',
        body: (ctx: ActionRequestContext) => ({
          cmd: 'full-demo',
          formData: ctx.formData,
          selected: ctx.selectedRows.length,
        }),
      },
      onSuccess: (result) => {
        message.success(`命令已发送：${JSON.stringify((result.data as { received?: unknown }).received)}`);
      },
    },
    {
      key: 'download',
      label: '下载：组合明细',
      request: { url: '/api/demo/download', method: 'GET', responseType: 'blob' },
      action: 'download',
    },
  ],
};

const createModalFormAction: ActionConfig = {
  type: 'ModalForm',
  text: '新建台账',
  title: '新建台账（动态 options / 字段联动）',
  columns: [
    { name: 'name', label: '台账名称', required: true, placeholder: '例如：全功能新台账' },
    {
      name: 'product',
      label: '产品类别',
      valueType: 'select',
      options: loadCategories,
      initialValue: 'growth',
    },
    { name: 'amount', label: '金额', valueType: 'number', initialValue: 500000 },
    {
      name: 'manager',
      label: '经理',
      valueType: 'select',
      options: DICTIONARIES.managers.map((manager) => ({ label: manager, value: manager })),
      initialValue: DICTIONARIES.managers[0],
    },
  ],
  initialValues: { amount: 500000 },
  request: { url: '/api/ledger', method: 'POST', body: (ctx: ActionRequestContext) => ctx.arg },
  refreshOnSuccess: true,
  onSuccess: () => {
    message.success('已创建台账');
  },
};

const nestedWorkbenchAction: ActionConfig = {
  type: 'ModalButton',
  text: '嵌套工作台（Tabs）',
  title: '全功能嵌套工作台 · Tabs 与数据池',
  page: fullModalTabs,
};

const fullPage: PageConfig = {
  name: 'full-demo',
  title: '全功能总览（多层数据联动）',
  request: {
    url: '/api/ledger',
    method: 'GET',
    query: (ctx) => ctx.arg as Record<string, unknown>,
  },
  requestList: [
    { url: '/api/ledger/dictionaries', method: 'GET' },
    { url: '/api/linkage/parties', method: 'GET' },
  ],
  polling: {
    request: { url: '/api/demo/poll', method: 'GET' },
    intervalMs: 2000,
  },
  content: [
    { type: 'node', render: () => <FullProbe /> },
    {
      type: 'form',
      collapsible: true,
      defaultExtend: true,
      onValuesChange: handleSearchChange,
      columns: searchColumns,
    },
    {
      type: 'rowComponents',
      left: [checkSelectedAction, submitPoolAction, batchAction, uploadAction, exportAction],
      right: [moreAction, createModalFormAction, nestedWorkbenchAction],
    },
    {
      type: 'table',
      tableKey: FULL_TABLE,
      dataKey: 'rows',
      selectable: true,
      pagination: true,
      defaultPageSize: 5,
      onCellChangeRequest: {
        url: '/api/full/cell-change',
        method: 'POST',
        body: (ctx: ActionRequestContext) => ctx.arg,
      },
      columns: [
        { dataIndex: 'code', title: '编码', width: 90 },
        { dataIndex: 'name', title: '台账名称' },
        { dataIndex: 'product', title: '产品' },
        {
          dataIndex: 'status',
          title: '状态',
          width: 100,
          valueEnum: { active: '存续', closed: '已了结' },
        },
        {
          dataIndex: 'amount',
          title: '金额',
          width: 160,
          align: 'right',
          format: 'NK2CNY',
        },
        {
          dataIndex: 'risk',
          title: '风险',
          width: 90,
          render: (value) => riskTag(value),
        },
        {
          dataIndex: 'manager',
          title: '经理（行内编辑）',
          width: 140,
          editable: true,
          valueType: 'select',
          required: true,
          valueEnum: {
            陈经理: '陈经理',
            林经理: '林经理',
            周经理: '周经理',
          },
        },
        {
          dataIndex: 'remark',
          title: 'ProForm 单元格',
          width: 150,
          cellRenderer: 'BetaSchemaForm',
          cellRendererParams: (ctx: ProFormCellContext) => ({
            title: '更新台账备注（单元格内 ProForm）',
            trigger: <a data-testid="full-cell-edit-trigger">改备注</a>,
            layoutType: 'ModalForm',
            layout: 'horizontal',
            labelCol: { span: 6 },
            wrapperCol: { span: 18 },
            initialValues: ctx.data,
            columns: [
              {
                dataIndex: 'remark',
                title: '备注',
                valueType: 'textarea',
                fieldProps: { maxLength: 100, rows: 3 },
              },
            ],
            onFinish: async (values: Record<string, unknown>) => {
              const result = await executeRequest(
                {
                  url: '/api/full/cell-change',
                  method: 'POST',
                  body: { data: ctx.data, field: 'remark', newValue: values.remark },
                },
                ctx.ctx,
                { transport: ctx.ctx.runtime.transport },
              );
              if (!result.ok) {
                message.error(result.message || '更新失败');
                return false;
              }
              ctx.onFinish();
              return true;
            },
          }),
        },
        {
          dataIndex: '__actions',
          title: '操作',
          width: 170,
          actions: [
            {
              type: 'ModalButton',
              text: '详情',
              shellType: 'drawer',
              title: '台账详情',
              page: rowDetailPage(),
            },
            {
              type: 'EffectButton',
              text: '核对',
              confirmText: '确认核对该行台账？',
              request: async (ctx) => {
                const record = ctx.record as LedgerRow;
                return { ok: true, data: { code: record.code } };
              },
              onSuccess: (result) => {
                message.success(`已核对 ${(result.data as { code: string }).code}`);
              },
            },
          ],
        },
      ],
    },
    { type: 'divider' },
    {
      type: 'descriptions',
      title: '页面级描述列表（dataKey 切片 summary）',
      dataKey: 'summary',
      fields: [
        {
          label: '台账数量',
          value: ({ dataSource }) =>
            String((dataSource as { totalCount?: number } | undefined)?.totalCount ?? '—'),
        },
        {
          label: '资产合计',
          value: ({ dataSource }) => {
            const total = (dataSource as { totalAmount?: number } | undefined)?.totalAmount;
            return typeof total === 'number' ? `¥${money.format(total)}` : '—';
          },
        },
        {
          label: '存续数量',
          value: ({ dataSource }) =>
            String((dataSource as { activeCount?: number } | undefined)?.activeCount ?? '—'),
        },
      ],
    },
    { type: 'node', render: () => <PoolRootPanel /> },
    {
      type: 'gridLayout',
      gutter: 16,
      columns: [
        {
          span: 12,
          page: {
            name: 'full-child-a',
            title: '子页 A · 跨层读写',
            content: [
              { type: 'node', render: () => <PoolChildPanel /> },
              {
                type: 'newCollapse',
                panels: [
                  {
                    key: 'grandchild',
                    title: '孙页 · 嵌套折叠面板',
                    defaultOpen: true,
                    page: {
                      name: 'full-grandchild',
                      title: '全功能孙页',
                      content: [{ type: 'node', render: () => <PoolGrandchildPanel /> }],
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
            name: 'full-child-b',
            title: '子页 B · 独立运行时',
            content: [{ type: 'node', render: () => <PoolSiblingPanel /> }],
          },
        },
      ],
    },
  ],
};

export const fullDemo: DemoDefinition = {
  key: 'full',
  group: '综合',
  label: '全功能总览（多层数据联动）',
  description:
    '一个页面串联表单联动、动态 options、分页表格、行内编辑、ProForm 单元格、七类动作、描述列表、栅格 / 折叠 / Tabs 嵌套、轮询与错误条，以及父 / 子 / 孙 / 弹窗之间的层级数据池联动。',
  page: fullPage,
  initialValues: rootValues(),
};
