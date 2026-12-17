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

let rows: LedgerRow[] = initialRows.map((row) => ({ ...row }));
let nextId = 7;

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

  return json({ message: `未找到接口 ${method} ${path}` }, 404);
};

/** Used by tests and the editor preview to start from a deterministic list. */
export function resetDemoData(): void {
  rows = initialRows.map((row) => ({ ...row }));
  nextId = 7;
}
