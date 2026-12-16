import { message } from 'antd';
import { useMemo } from 'react';
import { ReportPage, type PageModelType } from '../index';

type LedgerRow = {
  id: string;
  product: string;
  category: string;
  quantity: number;
  notional: number;
  status: 'active' | 'closed';
  updatedAt: string;
};

const CATALOG = [
  { product: '星河稳健 1 号', category: '稳健策略' },
  { product: '远山指数增强', category: '指数策略' },
  { product: '青禾多资产', category: '多资产策略' },
  { product: '云帆中性策略', category: '对冲策略' },
  { product: '松风红利优选', category: '红利策略' },
];

const MOCK_ROWS: LedgerRow[] = Array.from({ length: 26 }, (_, i) => {
  const c = CATALOG[i % CATALOG.length];
  const day = String((i * 3) % 27 + 1).padStart(2, '0');
  return {
    id: `L${String(i + 1).padStart(3, '0')}`,
    product: c.product,
    category: c.category,
    quantity: 100 + ((i * 37) % 900),
    notional: 560000 + i * 178500,
    status: i % 5 === 4 ? 'closed' : 'active',
    updatedAt: `2026-11-${day}`,
  };
});

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A function request: the demo is fully offline, so we simulate the backend here. */
async function fetchLedger(params: Record<string, any>) {
  await delay(320);
  const { page = 0, pageSize = 10, product, status, keyword } = params || {};
  const filtered = MOCK_ROWS.filter((row) => {
    if (product && row.product !== product) return false;
    if (status && row.status !== status) return false;
    if (keyword && !`${row.product}${row.category}${row.id}`.toLowerCase().includes(String(keyword).toLowerCase())) return false;
    return true;
  });
  const start = Number(page) * Number(pageSize);
  return {
    error: false,
    data: {
      page: filtered.slice(start, start + Number(pageSize)),
      totalCount: filtered.length,
    },
  };
}

export default function App() {
  const pageModel: PageModelType = useMemo(
    () => ({
      title: ['PageRuntime', '交易台账示例'],
      page: {
        name: 'ledger-demo',
        request: fetchLedger,
        content: [
          {
            type: 'form',
            columns: [
              {
                title: '产品',
                dataIndex: 'product',
                valueType: 'select',
                fieldProps: { placeholder: '全部产品', allowClear: true },
                valueEnum: Object.fromEntries(CATALOG.map((c) => [c.product, c.product])),
              },
              {
                title: '状态',
                dataIndex: 'status',
                valueType: 'select',
                fieldProps: { placeholder: '全部状态', allowClear: true },
                valueEnum: { active: '存续', closed: '已了结' },
              },
              {
                title: '关键字',
                dataIndex: 'keyword',
                valueType: 'text',
                fieldProps: { placeholder: '产品 / 类别 / 编号', allowClear: true },
              },
            ],
          },
          {
            type: 'rowComponents',
            left: [
              {
                type: 'EffectButton',
                text: '核对选中行',
                confirm: true,
                confirmText: '对选中的台账行执行一次示例核对？',
                request: async (_datas, gridApi) => {
                  const rows = gridApi?.getSelectedRows?.() ?? [];
                  if (!rows.length) {
                    message.warning('请先在表格里勾选至少一行');
                    return { error: false, data: {} };
                  }
                  const total = rows.reduce((sum: number, row: LedgerRow) => sum + Number(row.notional || 0), 0);
                  message.success(`已核对 ${rows.length} 行，名义金额合计 ${total.toLocaleString('zh-CN')}（示例）`);
                  return { error: false, data: {} };
                },
              },
              {
                type: 'ModalButton',
                text: '查看示例说明',
                buttonType: 'default',
                shellType: 'modal',
                modalTitle: 'PageRuntime 示例说明',
                modalProps: { width: 620, footer: null },
                page: {
                  name: 'help',
                  content: [
                    {
                      type: 'node',
                      node: (
                        <div className="demo-note">
                          <p>下面这个页面没有写一行 JSX 布局：标题、搜索表单、操作按钮、表格、分页和请求，全部由同一份 PageModel 配置生成。</p>
                          <ul>
                            <li><b>request</b>：进页面、搜索、翻页共用<code>fetchLedger</code>，返回值被统一成表格需要的形状。</li>
                            <li><b>content</b>：表单、按钮行、表格按数组顺序渲染，互不关心对方怎么实现。</li>
                            <li><b>动作</b>：<code>EffectButton</code> 自带请求与加载态，<code>ModalButton</code> 里还可以继续放页面配置。</li>
                          </ul>
                          <p>把这里的 <code>fetchLedger</code> 换成真实接口，把 <code>catalog</code> 和列换成你的业务字段，就是另一个台账页面。</p>
                        </div>
                      ),
                    },
                  ],
                },
              },
            ],
          },
          {
            type: 'table',
            name: 'ledger-table',
            selectTable: true,
            defaultPageSize: 10,
            columns: [
              { title: '编号', dataIndex: 'id', pinned: 'left', width: 92 },
              { title: '产品名称', dataIndex: 'product', width: 180 },
              { title: '策略类别', dataIndex: 'category', width: 130 },
              { title: '数量', dataIndex: 'quantity', align: 'right', width: 100 },
              { title: '名义金额', dataIndex: 'notional', align: 'right', width: 170, format: 'NK2CNY' },
              { title: '状态', dataIndex: 'status', width: 100, valueEnum: { active: '存续', closed: '已了结' } },
              { title: '更新日期', dataIndex: 'updatedAt', width: 130, format: 'date' },
            ],
          },
        ],
      },
    }),
    [],
  );

  return (
    <div className="demo-page">
      <header className="demo-hero">
        <div className="demo-wrap">
          <div className="demo-eyebrow">PAGE RUNTIME · DEMO</div>
          <h1>把页面写成一份数据</h1>
          <p>同一个 <code>ReportPage</code> 协议描述搜索表单、操作动作和表格。下面这个台账示例只依赖 mock 函数，不需要后端；它演示的是这套引擎最小但完整的工作方式。</p>
          <div className="demo-pills">
            <span>React 18</span><span>TypeScript</span><span>Ant Design 5</span><span>ag-Grid 27</span><span>PageModel → UI</span>
          </div>
        </div>
      </header>
      <main className="demo-main">
        <div className="demo-wrap demo-panel">
          <ReportPage {...pageModel} />
        </div>
        <div className="demo-wrap demo-foot">
          <span>PageRuntime · 通用页面运行时，从作者内部的 PageComponent / ReportPage 抽离并脱敏。</span>
          <span>设计说明见 README 与 docs/design.md</span>
        </div>
      </main>
    </div>
  );
}
