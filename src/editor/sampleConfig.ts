import type { RequestTransport } from '../components/PageComponent/QuickRequest';
import type { PageModelType } from '../components/PageComponent';

export const EDITOR_SAMPLE_ROWS = [
  { id: 'L001', product: '星河稳健 1 号', category: '稳健策略', notional: '1200000.00', status: 'active' },
  { id: 'L002', product: '星河稳健 2 号', category: '稳健策略', notional: '850000.00', status: 'active' },
  { id: 'L003', product: '远山成长 1 号', category: '成长策略', notional: '2350000.00', status: 'active' },
  { id: 'L004', product: '远山成长 2 号', category: '成长策略', notional: '1680000.00', status: 'closed' },
  { id: 'L005', product: '星海量化 1 号', category: '量化策略', notional: '960000.00', status: 'active' },
  { id: 'L006', product: '星海量化 2 号', category: '量化策略', notional: '640000.00', status: 'active' },
];

/** Editable demo config: only the serializable JSON subset (no functions/React nodes). */
export const EDITOR_SAMPLE_CONFIG: PageModelType = {
  title: ['PageRuntime', '配置编辑器示例'],
  page: {
    name: 'ledger-editor',
    title: '台账示例',
    request: { url: '/api/ledger', method: 'GET' },
    content: [
      {
        type: 'form',
        columns: [
          {
            title: '关键字',
            dataIndex: 'keyword',
            valueType: 'text',
            fieldProps: { placeholder: '产品 / 编号 / 类别' },
          },
        ],
      },
      {
        type: 'rowComponents',
        left: [
          {
            type: 'EffectButton',
            text: '核对选中行',
            buttonType: 'default',
            confirm: true,
            confirmText: '对选中的台账行执行核对？',
            request: { url: '/api/ledger/check', method: 'POST' },
          },
          {
            type: 'ModalButton',
            text: '查看说明',
            shellType: 'modal',
            modalTitle: '示例说明',
            page: {
              name: 'editor-help',
              title: '示例说明',
              content: [
                {
                  type: 'form',
                  columns: [{ title: '备注', dataIndex: 'note', valueType: 'text' }],
                },
                { type: 'divider' },
              ],
            },
          },
        ],
        right: [],
      },
      {
        type: 'table',
        title: '台账列表',
        defaultPageSize: 10,
        columns: [
          { title: '编号', dataIndex: 'id', width: 80 },
          { title: '产品名称', dataIndex: 'product', width: 170 },
          { title: '策略类别', dataIndex: 'category', width: 120 },
          { title: '名义金额', dataIndex: 'notional', width: 140, align: 'right' },
          {
            title: '状态',
            dataIndex: 'status',
            width: 100,
            valueEnum: { active: '存续', closed: '已了结' },
          },
        ],
      },
    ],
  },
};

export function createSampleEditorConfig(): any {
  return JSON.parse(JSON.stringify(EDITOR_SAMPLE_CONFIG));
}

/** Local offline transport used only while previewing in the editor. */
export const editorPreviewTransport: RequestTransport = async (url, options) => {
  await new Promise((resolve) => setTimeout(resolve, 80));
  const method = String(options.method || 'GET').toUpperCase();
  if (url.includes('/api/ledger/check')) {
    return { error: false, data: { ok: true, checkedAt: new Date().toISOString() } };
  }
  if (url.includes('/api/ledger')) {
    const params = (options.params || {}) as Record<string, any>;
    const keyword = String(params.keyword || '').trim().toLowerCase();
    const filtered = EDITOR_SAMPLE_ROWS.filter((row) => {
      if (!keyword) return true;
      return `${row.id}${row.product}${row.category}`.toLowerCase().includes(keyword);
    });
    const page = Number(params.page || 0);
    const pageSize = Number(params.pageSize || 10);
    const start = page * pageSize;
    return {
      error: false,
      data: {
        page: filtered.slice(start, start + pageSize),
        totalCount: filtered.length,
      },
    };
  }
  return { error: false, data: { ok: true, method } };
};
