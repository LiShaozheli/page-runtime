import type { PageConfig } from '../index';
import type { RequestOptions, RequestTransport } from '../index';

export function createSampleConfig(): PageConfig {
  return {
    name: 'ledger',
    title: '台账列表',
    request: {
      url: '/api/ledger',
      method: 'GET',
      query: { page: 0, pageSize: 20 },
    },
    content: [
      {
        type: 'form',
        columns: [
          { name: 'keyword', label: '关键字', placeholder: '台账名称或编码' },
        ],
      },
      {
        type: 'rowComponents',
        left: [
          {
            type: 'EffectButton',
            text: '核对选中行',
            request: { url: '/api/editor-check', method: 'POST', body: { checked: true } },
          },
        ],
        right: [
          {
            type: 'ModalForm',
            text: '新建台账',
            columns: [{ name: 'name', label: '台账名称', required: true }],
            request: { url: '/api/ledger', method: 'POST', body: { name: '示例台账' } },
          },
        ],
      },
      {
        type: 'table',
        tableKey: 'ledger',
        dataKey: 'rows',
        columns: [
          { dataIndex: 'code', title: '编码', width: 90 },
          { dataIndex: 'name', title: '台账名称' },
          { dataIndex: 'amount', title: '金额', width: 130 },
          {
            dataIndex: '__actions',
            title: '操作',
            width: 120,
            actions: [
              {
                type: 'ModalButton',
                text: '详情',
                title: '台账详情',
                page: {
                  name: 'detail',
                  title: '台账详情',
                  content: [
                    { type: 'divider' },
                    {
                      type: 'rowComponents',
                      left: [
                        {
                          type: 'EffectButton',
                          text: '嵌套动作',
                          request: { url: '/api/editor-check', method: 'POST' },
                        },
                      ],
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
      { type: 'divider' },
    ],
  };
}

const previewRows = [
  { id: '1', code: 'L001', name: '远山一号', amount: 1280000.5 },
  { id: '2', code: 'L002', name: '稳健增强', amount: 860000 },
  { id: '3', code: 'L003', name: '量化对冲', amount: 2450000 },
  { id: '4', code: 'L004', name: '红利精选', amount: 530000 },
  { id: '5', code: 'L005', name: '远山二号', amount: 980000 },
];

function previewJson(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const editorPreviewTransport: RequestTransport = async (
  url: string,
  options: RequestOptions,
) => {
  const parsed = new URL(url, 'http://localhost');
  const method = (options.method || 'GET').toUpperCase();
  if (parsed.pathname === '/api/ledger' && method === 'GET') {
    return previewJson({ rows: previewRows, totalCount: previewRows.length });
  }
  if (parsed.pathname === '/api/editor-check' && method === 'POST') {
    return previewJson({ checked: true });
  }
  return previewJson({ message: 'Editor preview mock' }, 200);
};
