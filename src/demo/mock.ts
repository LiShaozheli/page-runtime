import type { RequestOptions, RequestTransport } from '../runtime/types';

export type LedgerStatus = 'active' | 'closed';
export type LedgerRow = {
  id: string;
  code: string;
  name: string;
  product: string;
  status: LedgerStatus;
  amount: number;
  manager: string;
  risk: 'R2' | 'R3' | 'R4';
  remark?: string;
};

export const DICTIONARIES = {
  products: ['稳健增强一号', '远山成长二号', '量化对冲三号', '红利精选四号'],
  managers: ['陈经理', '林经理', '周经理'],
};

const initialRows: LedgerRow[] = [
  { id: '1', code: 'L001', name: '远山一号', product: '远山成长二号', status: 'active', amount: 1280000.5, manager: '林经理', risk: 'R3' },
  { id: '2', code: 'L002', name: '稳健增强', product: '稳健增强一号', status: 'active', amount: 860000, manager: '陈经理', risk: 'R2' },
  { id: '3', code: 'L003', name: '量化对冲', product: '量化对冲三号', status: 'closed', amount: 2450000, manager: '周经理', risk: 'R4' },
  { id: '4', code: 'L004', name: '红利精选', product: '红利精选四号', status: 'active', amount: 530000, manager: '林经理', risk: 'R2' },
  { id: '5', code: 'L005', name: '远山二号', product: '远山成长二号', status: 'active', amount: 980000, manager: '陈经理', risk: 'R3' },
  { id: '6', code: 'L006', name: '稳健二号', product: '稳健增强一号', status: 'closed', amount: 420000, manager: '周经理', risk: 'R2' },
];

/**
 * Demo 专用 mock transport：不访问外部接口，所有数据保存在浏览器内存中。
 * 覆盖台账 CRUD、动态 options、分页表格、多表、布局/Tabs、下载/上传、批量处理进度与轮询等演示接口。
 */
let rows: LedgerRow[] = initialRows.map((row) => ({ ...row }));
let nextId = 7;

type DemoTableRow = {
  id: string;
  code: string;
  name: string;
  category: string;
  status: 'open' | 'closed';
  score: number;
};

const demoTableSeed: DemoTableRow[] = [
  { id: '1', code: 'T001', name: 'Alpha 组合', category: '权益', status: 'open', score: 91 },
  { id: '2', code: 'T002', name: 'Beta 增强', category: '固收', status: 'open', score: 84 },
  { id: '3', code: 'T003', name: 'Gamma 对冲', category: '量化', status: 'closed', score: 76 },
  { id: '4', code: 'T004', name: 'Delta 红利', category: '权益', status: 'open', score: 88 },
  { id: '5', code: 'T005', name: 'Epsilon 稳健', category: '固收', status: 'closed', score: 69 },
  { id: '6', code: 'T006', name: 'Zeta 成长', category: '权益', status: 'open', score: 95 },
  { id: '7', code: 'T007', name: 'Eta 多策略', category: '量化', status: 'open', score: 81 },
  { id: '8', code: 'T008', name: 'Theta 收益', category: '固收', status: 'open', score: 73 },
  { id: '9', code: 'T009', name: 'Iota 价值', category: '权益', status: 'closed', score: 67 },
  { id: '10', code: 'T010', name: 'Kappa 量化', category: '量化', status: 'open', score: 89 },
  { id: '11', code: 'T011', name: 'Lambda 平衡', category: '固收', status: 'open', score: 79 },
  { id: '12', code: 'T012', name: 'Mu 主题', category: '权益', status: 'open', score: 86 },
];

let batchRows: DemoTableRow[] = demoTableSeed
  .slice(0, 5)
  .map((row) => ({ ...row, status: 'open' as const }));
let pollTick = 0;
let pendingBatchIds: string[] = [];
let batchProgress = {
  total: 0,
  success: 0,
  fail: 0,
  status: 'SUCCESS',
  errors: [] as string[],
};
let uploadProgress = {
  total: 0,
  success: 0,
  fail: 0,
  status: 'SUCCESS',
  errors: [] as string[],
};

type LinkageParty = { partyCode: string; partyName: string };
const linkageParties: LinkageParty[] = [
  { partyCode: 'C001', partyName: '远山资本' },
  { partyCode: 'C002', partyName: '稳健投资' },
  { partyCode: 'C003', partyName: '量化基金' },
];
let linkageRows: Array<{
  clientNum: string;
  clientName: string;
  riskLevel: string;
  remark: string;
}> = [
  { clientNum: 'C001', clientName: '远山资本', riskLevel: 'R2', remark: '存量客户' },
  { clientNum: 'C002', clientName: '稳健投资', riskLevel: 'R1', remark: '待补充资料' },
];

const formOptions = [
  { label: '远山增强', value: 'growth' },
  { label: '稳健固收', value: 'income' },
  { label: '量化对冲', value: 'hedge' },
  { label: '红利价值', value: 'dividend' },
];

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function parseBody(body: unknown): any {
  if (typeof body !== 'string') return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

export const mockTransport: RequestTransport = async (url, options: RequestOptions) => {
  const parsed = new URL(url, 'http://localhost');
  const path = parsed.pathname;
  const method = (options.method || 'GET').toUpperCase();
  const body = parseBody(options.body);

  if (path === '/api/ledger' && method === 'GET') {
    const keyword = (parsed.searchParams.get('keyword') || '').trim().toLowerCase();
    const status = parsed.searchParams.get('status') || '';
    const page = Number(parsed.searchParams.get('page') || 0);
    const pageSize = Number(parsed.searchParams.get('pageSize') || 20);
    const filtered = rows.filter((row) => {
      const matchesKeyword =
        !keyword ||
        row.name.toLowerCase().includes(keyword) ||
        row.code.toLowerCase().includes(keyword);
      const matchesStatus = !status || row.status === status;
      return matchesKeyword && matchesStatus;
    });
    const pageRows = filtered.slice(page * pageSize, (page + 1) * pageSize);
    return json({
      rows: pageRows,
      totalCount: filtered.length,
      summary: {
        totalCount: filtered.length,
        totalAmount: filtered.reduce((sum, row) => sum + row.amount, 0),
        activeCount: filtered.filter((row) => row.status === 'active').length,
      },
    });
  }

  if (path === '/api/ledger' && method === 'POST') {
    const row: LedgerRow = {
      id: String(nextId++),
      code: `L${String(nextId).padStart(3, '0')}`,
      name: String(body?.name || '未命名台账'),
      product: String(body?.product || DICTIONARIES.products[0]),
      status: 'active',
      amount: Number(body?.amount || 0),
      manager: '陈经理',
      risk: 'R3',
    };
    rows = [row, ...rows];
    return json(row);
  }

  if (path === '/api/ledger/dictionaries' && method === 'GET') {
    return json(DICTIONARIES);
  }

  if (path === '/api/ledger/batch-archive' && method === 'POST') {
    const ids = Array.isArray(body) ? body.map((row) => String((row as LedgerRow)?.id)) : [];
    rows = rows.map((row) => (ids.includes(row.id) ? { ...row, status: 'closed' } : row));
    return json({ archived: ids.length });
  }

  if (path === '/api/ledger/export' && method === 'GET') {
    const lines = ['code,name,product,status,amount,manager'];
    for (const row of rows) {
      lines.push(`${row.code},${row.name},${row.product},${row.status},${row.amount},${row.manager}`);
    }
    return new Response(`\ufeff${lines.join('\n')}`, {
      status: 200,
      headers: { 'Content-Type': 'text/csv;charset=utf-8' },
    });
  }

  if (path === '/api/forms/demo' && method === 'GET') {
    const echo = Object.fromEntries(parsed.searchParams.entries());
    return json({
      rows: [{ id: 'F1', keyword: echo.keyword || '（空）', category: echo.category || '（未选）' }],
      totalCount: 1,
      echo,
    });
  }

  if (path === '/api/forms/options' && method === 'GET') {
    const keyword = (parsed.searchParams.get('keyword') || '').toLowerCase();
    return json(
      formOptions.filter((item) => !keyword || item.label.toLowerCase().includes(keyword) || item.value.includes(keyword)),
    );
  }

  if (path === '/api/demo/table-rows' && method === 'GET') {
    const keyword = (parsed.searchParams.get('keyword') || '').trim().toLowerCase();
    const page = Number(parsed.searchParams.get('page') || 0);
    const pageSize = Number(parsed.searchParams.get('pageSize') || 5);
    const filtered = demoTableSeed.filter(
      (row) => !keyword || row.name.toLowerCase().includes(keyword) || row.code.toLowerCase().includes(keyword),
    );
    return json({
      rows: filtered.slice(page * pageSize, (page + 1) * pageSize),
      totalCount: filtered.length,
    });
  }

  if (path === '/api/demo/tables' && method === 'GET') {
    return json({
      leftTable: [
        { id: 'L1', name: '左表 · 稳健增强', score: 88 },
        { id: 'L2', name: '左表 · 远山成长', score: 92 },
        { id: 'L3', name: '左表 · 量化对冲', score: 79 },
      ],
      rightTable: [
        { id: 'R1', name: '右表 · 红利精选', score: 81 },
        { id: 'R2', name: '右表 · 价值发现', score: 85 },
      ],
    });
  }

  if (path === '/api/demo/layout' && method === 'GET') {
    return json({
      summary: { title: '组合总览', totalAssets: 5280000, active: 3, risk: 'R3' },
      left: {
        title: '权益持仓',
        fields: [
          { label: '远山成长二号', value: '¥1,280,000.00' },
          { label: '红利精选四号', value: '¥530,000.00' },
        ],
      },
      right: {
        title: '固收与现金',
        fields: [
          { label: '稳健增强一号', value: '¥860,000.00' },
          { label: '现金管理', value: '¥2,610,000.00' },
        ],
      },
    });
  }

  if (path === '/api/demo/tab-a' && method === 'GET') {
    return json({ title: '页签 A · 权益台账', rows: [
      { id: 'A1', name: '远山成长二号' },
      { id: 'A2', name: '红利精选四号' },
      { id: 'A3', name: '价值发现一号' },
    ], totalCount: 3 });
  }

  if (path === '/api/demo/tab-b' && method === 'GET') {
    return json({ title: '页签 B · 固收台账', rows: [
      { id: 'B1', name: '稳健增强一号' },
      { id: 'B2', name: '现金管理一号' },
    ], totalCount: 2 });
  }

  if (path === '/api/demo/echo' && method === 'POST') {
    return json({ received: body, at: new Date().toLocaleTimeString('zh-CN') });
  }

  if (path === '/api/demo/slow' && method === 'POST') {
    await new Promise((resolve) => setTimeout(resolve, 450));
    return json({ delayed: true, received: body });
  }

  if (path === '/api/demo/fail' && method === 'POST') {
    return json({ message: '模拟服务失败（用于演示错误提示）' }, 500);
  }

  if (path === '/api/demo/options' && method === 'GET') {
    return json(formOptions);
  }

  if (path === '/api/demo/download' && method === 'GET') {
    const csv = '\ufeffcode,name,score\nT001,Alpha 组合,91\nT002,Beta 增强,84';
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv;charset=utf-8',
        'Content-Disposition': "attachment; filename*=UTF-8''%E7%BB%84%E5%90%88%E6%98%8E%E7%BB%86.csv",
      },
    });
  }

  if (path === '/api/demo/download-explicit' && method === 'GET') {
    return new Response('code,name,score\nT003,Gamma 对冲,76', {
      status: 200,
      headers: { 'Content-Type': 'text/csv;charset=utf-8' },
    });
  }

  if (path === '/api/demo/template' && method === 'GET') {
    return new Response('\ufeffname,product,amount\n示例台账,稳健增强一号,100000', {
      status: 200,
      headers: {
        'Content-Type': 'text/csv;charset=utf-8',
        'Content-Disposition': "attachment; filename=\"upload-template.csv\"",
      },
    });
  }

  if (path === '/api/demo/upload' && method === 'POST') {
    const file = body instanceof FormData ? body.get('file') : null;
    const batchName = body instanceof FormData ? body.get('batchName') : null;
    if (file && typeof file === 'object' && 'name' in file) {
      const upload = file as File;
      return json({
        uploaded: true,
        name: upload.name,
        size: upload.size,
        ...(batchName ? { batchName: String(batchName) } : {}),
      });
    }
    return json({ uploaded: true, name: 'unknown', size: 0 });
  }

  if (path === '/api/demo/upload-start' && method === 'POST') {
    const file = body instanceof FormData ? body.get('file') : null;
    const upload = file && typeof file === 'object' && 'name' in file
      ? (file as File)
      : null;
    uploadProgress = {
      total: 3,
      success: 0,
      fail: 0,
      status: 'SENDING',
      errors: [],
    };
    return json({
      uploaded: true,
      name: upload?.name ?? 'unknown',
      size: upload?.size ?? 0,
      taskId: 'upload-task-1',
    });
  }

  if (path === '/api/demo/upload-progress' && method === 'GET') {
    if (uploadProgress.status === 'SENDING') {
      uploadProgress = {
        ...uploadProgress,
        success: Math.min(uploadProgress.total, uploadProgress.success + 1),
      };
      if (uploadProgress.success >= uploadProgress.total) {
        uploadProgress.status = 'SUCCESS';
      }
    }
    return json({ ...uploadProgress });
  }

  if (path === '/api/demo/upload-confirm' && method === 'POST') {
    const batchName =
      body && typeof body === 'object'
        ? (body as { batchName?: unknown }).batchName
        : undefined;
    return json({
      data: `确认导入批次 ${String(batchName ?? '（未命名）')}？`,
      disabled: false,
    });
  }

  if (path === '/api/demo/batch-rows' && method === 'GET') {
    const keyword = (parsed.searchParams.get('keyword') || '').trim().toLowerCase();
    const filtered = batchRows.filter(
      (row) => !keyword || row.name.toLowerCase().includes(keyword) || row.code.toLowerCase().includes(keyword),
    );
    return json({
      rows: filtered,
      totalCount: filtered.length,
      closedCount: filtered.filter((row) => row.status === 'closed').length,
    });
  }

  if (path === '/api/demo/batch-archive' && method === 'POST') {
    const ids = Array.isArray(body) ? body.map((row) => String((row as DemoTableRow)?.id)) : [];
    batchRows = batchRows.map((row) =>
      ids.includes(row.id) ? { ...row, status: 'closed' as const } : row,
    );
    return json({ archived: ids.length, ids });
  }

  if (path === '/api/demo/batch-start' && method === 'POST') {
    const ids = Array.isArray(body)
      ? body.map((row) => String((row as DemoTableRow)?.id))
      : [];
    pendingBatchIds = ids;
    batchProgress = {
      total: ids.length,
      success: 0,
      fail: 0,
      status: ids.length ? 'SENDING' : 'SUCCESS',
      errors: [],
    };
    return json({ taskId: 'demo-batch-task', total: ids.length });
  }

  if (path === '/api/demo/batch-progress' && method === 'GET') {
    if (batchProgress.status === 'SENDING') {
      batchProgress = {
        ...batchProgress,
        success: Math.min(batchProgress.total, batchProgress.success + 1),
      };
      if (batchProgress.success >= batchProgress.total) {
        batchProgress.status = 'SUCCESS';
        batchRows = batchRows.map((row) =>
          pendingBatchIds.includes(row.id)
            ? { ...row, status: 'closed' as const }
            : row,
        );
      }
    }
    return json({ ...batchProgress });
  }

  if (path === '/api/demo/poll' && method === 'GET') {
    pollTick += 1;
    return json({
      tick: pollTick,
      at: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    });
  }

  if (path === '/api/linkage/list' && method === 'GET') {
    return json({ rows: linkageRows, totalCount: linkageRows.length });
  }

  if (path === '/api/linkage/parties' && method === 'GET') {
    return json(linkageParties);
  }

  if (path === '/api/linkage/save' && method === 'POST') {
    const values = (body ?? {}) as {
      clientNum?: string;
      clientName?: string;
      riskLevel?: string;
      remark?: string;
    };
    const existingIndex = linkageRows.findIndex(
      (row) => row.clientNum === values.clientNum,
    );
    const row = {
      clientNum: values.clientNum ?? '',
      clientName: values.clientName ?? '',
      riskLevel: values.riskLevel ?? 'R2',
      remark: values.remark ?? '',
    };
    if (existingIndex >= 0) {
      linkageRows = linkageRows.map((item, index) =>
        index === existingIndex ? row : item,
      );
    } else {
      linkageRows = [row, ...linkageRows];
    }
    return json({ saved: true, received: row, total: linkageRows.length });
  }

  if (path === '/api/linkage/risk' && method === 'POST') {
    return json({ received: body, saved: true });
  }

  if (path === '/api/linkage/cell-change' && method === 'POST') {
    const payload = (body ?? {}) as {
      data?: { clientNum?: string };
      field?: string;
      newValue?: unknown;
    };
    const clientNum = payload.data?.clientNum;
    const field = payload.field;
    if (clientNum && field) {
      linkageRows = linkageRows.map((row) =>
        row.clientNum === clientNum
          ? { ...row, [field]: String(payload.newValue ?? '') }
          : row,
      );
    }
    return json({ updated: true, received: payload });
  }

  if (path === '/api/full/cell-change' && method === 'POST') {
    const payload = (body ?? {}) as {
      data?: { id?: string };
      field?: string;
      newValue?: unknown;
    };
    const id = payload.data?.id;
    const field = payload.field;
    if (id && field) {
      rows = rows.map((row) =>
        row.id === String(id) ? ({ ...row, [field]: payload.newValue } as LedgerRow) : row,
      );
    }
    return json({ updated: true, received: payload });
  }

  if (path === '/api/linkage/export' && method === 'GET') {
    const format = parsed.searchParams.get('format') || 'csv';
    return new Response('clientNum,clientName,riskLevel\nC001,远山资本,R2\nC002,稳健投资,R1', {
      status: 200,
      headers: {
        'Content-Type': 'text/csv;charset=utf-8',
        'Content-Disposition': `attachment; filename="linkage-export.${format}"`,
      },
    });
  }

  return json({ message: `未找到接口 ${method} ${path}` }, 404);
};

/** Used by tests and the editor preview to start from a deterministic list. */
export function resetDemoData(): void {
  rows = initialRows.map((row) => ({ ...row }));
  nextId = 7;
}
