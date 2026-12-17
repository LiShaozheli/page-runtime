import { message } from "antd";
import MetadataPanel, { type MetadataSection } from "./MetadataPanel";
import {
  ModalButton,
  ReportPage,
  usePageStore,
  type PageModelType,
  type PageType,
} from "../index";

type RiskLevel = "R2" | "R3" | "R4";
type LedgerStatus = "active" | "closed";

type Transaction = {
  id: string;
  date: string;
  type: "申购" | "赎回" | "分红";
  amount: number;
  operator: string;
};

type Position = {
  name: string;
  weight: number;
  pnl: number;
};

type LedgerRow = {
  id: string;
  product: string;
  category: string;
  riskLevel: RiskLevel;
  manager: string;
  quantity: number;
  notional: number;
  status: LedgerStatus;
  createdAt: string;
  updatedAt: string;
  benchmark: string;
  liquidity: string;
  riskNote: string;
  transactions: Transaction[];
  positions: Position[];
};

const CATALOG = [
  {
    product: "星河稳健 1 号",
    category: "稳健策略",
    riskLevel: "R2" as RiskLevel,
    benchmark: "综合债券指数",
    liquidity: "T+1",
  },
  {
    product: "远山指数增强",
    category: "指数策略",
    riskLevel: "R4" as RiskLevel,
    benchmark: "沪深 300 指数",
    liquidity: "T+2",
  },
  {
    product: "青禾多资产",
    category: "多资产策略",
    riskLevel: "R3" as RiskLevel,
    benchmark: "多资产平衡指数",
    liquidity: "T+2",
  },
  {
    product: "云帆中性策略",
    category: "对冲策略",
    riskLevel: "R4" as RiskLevel,
    benchmark: "市场中性基准",
    liquidity: "T+3",
  },
  {
    product: "松风红利优选",
    category: "红利策略",
    riskLevel: "R3" as RiskLevel,
    benchmark: "红利低波指数",
    liquidity: "T+1",
  },
];

const CATEGORY_OPTIONS = Array.from(
  new Set(CATALOG.map((item) => item.category)),
);
const PRODUCT_OPTIONS = CATALOG.map((item) => item.product);
const MANAGERS = ["陈经理", "林经理", "周经理"];
const STATUS_TEXT: Record<LedgerStatus, string> = {
  active: "存续",
  closed: "已了结",
};
const RISK_NOTES = [
  "标准化组合，单一资产集中度不超过 20%。",
  "含权益类敞口，需关注波动率放大时的回撤。",
  "跨资产配置，按月复核策略权重与流动性。",
  "对冲策略对基差敏感，需关注保证金占用与调仓成本。",
  "红利风格集中，关注成分股分红与估值变化。",
];
const POSITION_NAMES = [
  "利率债",
  "信用债",
  "可转债",
  "权益资产",
  "现金及货币市场工具",
];

function buildPositions(index: number): Position[] {
  const weights = [
    [48, 27, 15, 10],
    [35, 25, 20, 20],
    [30, 20, 15, 35],
    [20, 20, 10, 50],
    [45, 35, 10, 10],
  ][index % 5];
  return weights.map((weight, i) => ({
    name: POSITION_NAMES[(index + i) % POSITION_NAMES.length],
    weight,
    pnl: ((index * 7919 + i * 3571) % 240000) - 60000,
  }));
}

function buildTransactions(
  row: Omit<LedgerRow, "transactions" | "positions">,
  index: number,
): Transaction[] {
  const base = Number(row.notional);
  return [
    {
      id: `${row.id}-T1`,
      date: row.createdAt,
      type: "申购",
      amount: base,
      operator: row.manager,
    },
    {
      id: `${row.id}-T2`,
      date: row.updatedAt,
      type: "分红",
      amount: Math.round(base * 0.0085 * (1 + (index % 3) * 0.1)),
      operator: "运营岗",
    },
    ...(row.status === "closed"
      ? [
          {
            id: `${row.id}-T3`,
            date: row.updatedAt,
            type: "赎回" as const,
            amount: Math.round(base * 0.35),
            operator: row.manager,
          },
        ]
      : []),
  ];
}

const LEDGER_ROWS: LedgerRow[] = Array.from({ length: 26 }, (_, i) => {
  const c = CATALOG[i % CATALOG.length];
  const day = String(((i * 3) % 27) + 1).padStart(2, "0");
  const createdDay = String(((i * 2) % 12) + 1).padStart(2, "0");
  const base = {
    id: `L${String(i + 1).padStart(3, "0")}`,
    product: c.product,
    category: c.category,
    riskLevel: c.riskLevel,
    manager: MANAGERS[i % MANAGERS.length],
    quantity: 100 + ((i * 37) % 900),
    notional: 560000 + i * 178500,
    status: (i % 5 === 4 ? "closed" : "active") as LedgerStatus,
    createdAt: `2026-10-${createdDay}`,
    updatedAt: `2026-11-${day}`,
    benchmark: c.benchmark,
    liquidity: c.liquidity,
    riskNote: RISK_NOTES[i % RISK_NOTES.length],
  };
  return {
    ...base,
    transactions: buildTransactions(base, i),
    positions: buildPositions(i),
  };
});

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Function request: filter + paginate the in-memory ledger store. */
async function fetchLedger(params: Record<string, any>) {
  await delay(300);
  const {
    page = 0,
    pageSize = 10,
    product,
    category,
    riskLevel,
    status,
    keyword,
  } = params || {};
  const filtered = LEDGER_ROWS.filter((row) => {
    if (product && row.product !== product) return false;
    if (category && row.category !== category) return false;
    if (riskLevel && row.riskLevel !== riskLevel) return false;
    if (status && row.status !== status) return false;
    if (
      keyword &&
      !`${row.product}${row.category}${row.id}${row.manager}`
        .toLowerCase()
        .includes(String(keyword).toLowerCase())
    )
      return false;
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

/** Second root tab's request: aggregate the live store into descriptors + category summary. */
async function fetchOverview() {
  await delay(220);
  const totalNotional = LEDGER_ROWS.reduce((sum, row) => sum + row.notional, 0);
  const categoryMap = new Map<
    string,
    { category: string; count: number; notional: number }
  >();
  LEDGER_ROWS.forEach((row) => {
    const item = categoryMap.get(row.category) || {
      category: row.category,
      count: 0,
      notional: 0,
    };
    item.count += 1;
    item.notional += row.notional;
    categoryMap.set(row.category, item);
  });
  return {
    error: false,
    data: {
      productCount: LEDGER_ROWS.length,
      activeCount: LEDGER_ROWS.filter((row) => row.status === "active").length,
      closedCount: LEDGER_ROWS.filter((row) => row.status === "closed").length,
      statusText: `${LEDGER_ROWS.filter((row) => row.status === "active").length} / ${LEDGER_ROWS.filter((row) => row.status === "closed").length}`,
      totalNotional,
      avgNotional: Math.round(totalNotional / (LEDGER_ROWS.length || 1)),
      refreshedAt: "2026-12-17 01:30",
      categories: Array.from(categoryMap.values())
        .map((item) => ({
          ...item,
          weight: Number(((item.notional / totalNotional) * 100).toFixed(2)),
        }))
        .sort((a, b) => b.notional - a.notional),
    },
  };
}

async function createLedger(data: Record<string, any>) {
  await delay(220);
  const nextIndex = LEDGER_ROWS.length;
  const catalog =
    CATALOG.find((item) => item.product === data.product) || CATALOG[0];
  const id = `L${String(nextIndex + 1).padStart(3, "0")}`;
  const base = {
    id,
    product: data.product || catalog.product,
    category: data.category || catalog.category,
    riskLevel: (data.riskLevel || catalog.riskLevel) as RiskLevel,
    manager: data.manager || "陈经理",
    quantity: Number(data.quantity) || 100,
    notional: Number(data.notional) || 1000000,
    status: "active" as LedgerStatus,
    createdAt: "2026-12-17",
    updatedAt: "2026-12-17",
    benchmark: catalog.benchmark,
    liquidity: data.liquidity || catalog.liquidity,
    riskNote: data.note || "新建台账，待补充风控说明。",
  };
  LEDGER_ROWS.unshift({
    ...base,
    transactions: [
      {
        id: `${id}-T1`,
        date: "2026-12-17",
        type: "申购",
        amount: base.notional,
        operator: base.manager,
      },
    ],
    positions: buildPositions(0),
  });
  return { error: false, data: base };
}

const STATUS_ENUM = { active: "存续", closed: "已了结" };
const RISK_ENUM = { R2: "R2 · 稳健", R3: "R3 · 平衡", R4: "R4 · 进取" };

/** Row-level detail: a Drawer containing nested Tabs → Descriptions / GridLayout → NewCollapse → Table. */
const detailTabs: PageType[] = [
  {
    title: "基础信息",
    name: "detail-basic",
    content: [
      {
        type: "descriptions",
        column: 2,
        columns: [
          { title: "产品名称", dataIndex: "product" },
          { title: "策略类别", dataIndex: "category" },
          { title: "风险等级", dataIndex: "riskLevel", valueEnum: RISK_ENUM },
          { title: "客户经理", dataIndex: "manager" },
          { title: "名义金额", dataIndex: "notional", valueType: "money" },
          { title: "状态", dataIndex: "status", valueEnum: STATUS_ENUM },
          { title: "业绩基准", dataIndex: "benchmark" },
          { title: "流动性", dataIndex: "liquidity" },
          { title: "创建日期", dataIndex: "createdAt", valueType: "date" },
          { title: "更新日期", dataIndex: "updatedAt", valueType: "date" },
          { title: "风控说明", dataIndex: "riskNote", span: 2 },
        ],
      },
      { type: "divider" },
      {
        type: "gridLayout",
        columnCount: 2,
        gutter: 16,
        colGroup: [
          {
            col: 12,
            title: ["风险画像"],
            page: {
              name: "detail-risk-profile",
              content: [
                {
                  type: "descriptions",
                  column: 1,
                  columns: [
                    {
                      title: "风险等级",
                      dataIndex: "riskLevel",
                      valueEnum: RISK_ENUM,
                    },
                    { title: "流动性安排", dataIndex: "liquidity" },
                    { title: "业绩基准", dataIndex: "benchmark" },
                    { title: "风险提示", dataIndex: "riskNote" },
                  ],
                },
              ],
            },
          },
          {
            col: 12,
            title: ["嵌套折叠面板"],
            page: {
              name: "detail-collapse-host",
              content: [
                {
                  type: "newCollapse",
                  data: [
                    {
                      title: "运作与风控说明",
                      defaultActive: true,
                      page: {
                        name: "detail-collapse-panel",
                        content: [
                          {
                            type: "descriptions",
                            column: 1,
                            columns: [
                              { title: "客户经理", dataIndex: "manager" },
                              { title: "风控说明", dataIndex: "riskNote" },
                            ],
                          },
                          {
                            type: "node",
                            node: (
                              <div className="demo-note-inline">
                                这一层是弹窗/抽屉内的 GridLayout，列内的
                                ReportPage 又嵌套了 NewCollapse。
                              </div>
                            ),
                          },
                        ],
                      },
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
  {
    title: "持仓与流水",
    name: "detail-holdings",
    content: [
      {
        type: "newCollapse",
        data: [
          {
            title: "前几大持仓（嵌套表格）",
            defaultActive: true,
            page: {
              name: "detail-positions",
              content: [
                {
                  type: "table",
                  pagination: false,
                  dataIndex: "positions",
                  tableHeight: 200,
                  columns: [
                    { title: "资产类别", dataIndex: "name", flex: 1 },
                    {
                      title: "权重（%）",
                      dataIndex: "weight",
                      width: 120,
                      align: "right",
                    },
                    {
                      title: "浮动盈亏",
                      dataIndex: "pnl",
                      width: 150,
                      align: "right",
                      format: "NK2CNY",
                    },
                  ],
                },
              ],
            },
          },
          {
            title: "交易流水（嵌套表格）",
            defaultActive: true,
            page: {
              name: "detail-transactions",
              content: [
                {
                  type: "table",
                  pagination: false,
                  dataIndex: "transactions",
                  tableHeight: 200,
                  columns: [
                    { title: "日期", dataIndex: "date", width: 120 },
                    { title: "类型", dataIndex: "type", width: 100 },
                    {
                      title: "金额",
                      dataIndex: "amount",
                      width: 160,
                      align: "right",
                      format: "NK2CNY",
                    },
                    { title: "经办", dataIndex: "operator", width: 110 },
                  ],
                },
              ],
            },
          },
        ],
      },
    ],
  },
];

/** Static multi-level demo opened from the toolbar: Drawer → Tabs → GridLayout → NewCollapse → Modal. */
const nestedDemoPage: PageType[] = [
  {
    title: "容器嵌套",
    name: "nested-home",
    request: fetchOverview,
    content: [
      {
        type: "gridLayout",
        columnCount: 2,
        gutter: 16,
        colGroup: [
          {
            col: 12,
            title: ["左列 · 独立请求"],
            page: {
              name: "nested-left",
              request: fetchOverview,
              content: [
                {
                  type: "descriptions",
                  column: 1,
                  columns: [
                    { title: "台账总数", dataIndex: "productCount" },
                    { title: "存续 / 已了结", dataIndex: "statusText" },
                    {
                      title: "名义金额合计",
                      dataIndex: "totalNotional",
                      valueType: "money",
                    },
                    { title: "刷新时间", dataIndex: "refreshedAt" },
                  ],
                },
                {
                  type: "node",
                  node: (
                    <div className="demo-note-inline">
                      左列是一个独立的 ReportPage：它有自己的
                      request，挂载后单独取数并渲染。
                    </div>
                  ),
                },
              ],
            },
          },
          {
            col: 12,
            title: ["右列 · 再嵌折叠与弹窗"],
            page: {
              name: "nested-right",
              content: [
                {
                  type: "newCollapse",
                  data: [
                    {
                      title: "折叠面板里的内容",
                      defaultActive: true,
                      page: {
                        name: "nested-panel-1",
                        content: [
                          {
                            type: "node",
                            node: (
                              <div className="demo-note">
                                <p>
                                  这里已经是第三层容器：外层 ModalButton 的
                                  Drawer → GridLayout 的列 → NewCollapse
                                  的面板。
                                </p>
                                <p>
                                  每个面板内部仍然是一个完整的
                                  ReportPage，可以继续放查询表单、表格或按钮行。
                                </p>
                              </div>
                            ),
                          },
                        ],
                      },
                    },
                    {
                      title: "从折叠面板再打开第三层弹窗",
                      defaultActive: true,
                      page: {
                        name: "nested-panel-2",
                        content: [
                          {
                            type: "rowComponents",
                            left: [
                              {
                                type: "ModalButton",
                                text: "打开第三层页面",
                                buttonType: "primary",
                                shellType: "modal",
                                modalTitle: "第三层 · 策略说明",
                                modalProps: { width: 640, footer: null },
                                page: {
                                  name: "nested-level-3",
                                  content: [
                                    {
                                      type: "node",
                                      node: (
                                        <div className="demo-note">
                                          <p>
                                            这是从折叠面板里的 RowComponents
                                            打开的另一层页面：Drawer →
                                            GridLayout → NewCollapse → Modal。
                                          </p>
                                          <ul>
                                            <li>
                                              <b>容器</b>
                                              ：ModalButton、GridLayout、NewCollapse
                                              都只是负责组合，子节点继续复用{" "}
                                              <code>ReportPage</code> 与{" "}
                                              <code>PageType</code>。
                                            </li>
                                            <li>
                                              <b>数据</b>：每层的 ReportPage
                                              独立维护请求和内容；需要向上共享时通过{" "}
                                              <code>parentProps</code> / ref /
                                              回调传递。
                                            </li>
                                            <li>
                                              <b>动作</b>：按钮行中的
                                              ModalButton
                                              内部又是一份页面配置，层级没有硬编码上限。
                                            </li>
                                          </ul>
                                        </div>
                                      ),
                                    },
                                  ],
                                },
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
          },
        ],
      },
    ],
  },
  {
    title: "层级说明",
    name: "nested-levels",
    content: [
      {
        type: "node",
        node: (
          <div className="demo-note">
            <p>
              这个抽屉的页面本身可以继续拆成 Tabs、GridLayout、NewCollapse
              和更多
              ModalButton。组件只关心自己那一层的数据和渲染，复杂的页面由容器的递归组合得到。
            </p>
            <p>
              在“台账列表”里点击任意行的“查看明细”，可以看到另一条嵌套路径：Tabs
              → Drawer → Descriptions → GridLayout → NewCollapse / Table。
            </p>
          </div>
        ),
      },
    ],
  },
];

/** Reads page state from the shared store without receiving any props. */
function LedgerStoreStatus() {
  const loading = usePageStore((state) => state.loading);
  const totalCount = usePageStore((state) => state.totalCount);
  const pagination = usePageStore((state) => state.paginationParams);
  const keyword = usePageStore((state) => state.searchFormData.keyword);
  return (
    <div className="demo-store-status" data-testid="ledger-store-status">
      <span>共享页面 Store</span>
      <span>{loading ? "加载中" : "已就绪"}</span>
      <span>共 {totalCount} 条</span>
      <span>第 {(pagination?.page ?? 0) + 1} 页</span>
      <span>关键字：{keyword || "全部"}</span>
    </div>
  );
}

const listPage: PageType = {
  title: "台账列表",
  name: "ledger-list",
  request: fetchLedger,
  content: [
    {
      type: "form",
      defaultExtend: true,
      columns: [
        {
          title: "产品",
          dataIndex: "product",
          valueType: "select",
          fieldProps: {
            placeholder: "全部产品",
            allowClear: true,
            options: PRODUCT_OPTIONS.map((value) => ({ label: value, value })),
          },
        },
        {
          title: "策略类别",
          dataIndex: "category",
          valueType: "select",
          fieldProps: {
            placeholder: "全部类别",
            allowClear: true,
            options: CATEGORY_OPTIONS.map((value) => ({ label: value, value })),
          },
        },
        {
          title: "风险等级",
          dataIndex: "riskLevel",
          valueType: "select",
          fieldProps: {
            placeholder: "全部等级",
            allowClear: true,
            options: Object.keys(RISK_ENUM).map((value) => ({
              label: RISK_ENUM[value as RiskLevel],
              value,
            })),
          },
        },
        {
          title: "状态",
          dataIndex: "status",
          valueType: "select",
          fieldProps: {
            placeholder: "全部状态",
            allowClear: true,
            options: Object.keys(STATUS_ENUM).map((value) => ({
              label: STATUS_ENUM[value as LedgerStatus],
              value,
            })),
          },
        },
        {
          title: "关键字",
          dataIndex: "keyword",
          valueType: "text",
          fieldProps: {
            placeholder: "产品 / 类别 / 编号 / 经理",
            allowClear: true,
          },
        },
      ],
    },
    {
      type: "rowComponents",
      left: [
        {
          type: "ModalForm",
          text: "新建台账",
          buttonType: "primary",
          modalTitle: "新建台账",
          modalProps: { width: 640 },
          columns: [
            {
              title: "产品名称",
              dataIndex: "product",
              valueType: "select",
              fieldProps: {
                placeholder: "请选择产品",
                options: PRODUCT_OPTIONS.map((value) => ({
                  label: value,
                  value,
                })),
              },
              formItemProps: {
                rules: [{ required: true, message: "请选择产品" }],
              },
            },
            {
              title: "策略类别",
              dataIndex: "category",
              valueType: "select",
              fieldProps: {
                placeholder: "请选择类别",
                options: CATEGORY_OPTIONS.map((value) => ({
                  label: value,
                  value,
                })),
              },
              formItemProps: {
                rules: [{ required: true, message: "请选择策略类别" }],
              },
            },
            {
              title: "风险等级",
              dataIndex: "riskLevel",
              valueType: "radio",
              initialValue: "R3",
              fieldProps: {
                options: Object.keys(RISK_ENUM).map((value) => ({
                  label: RISK_ENUM[value as RiskLevel],
                  value,
                })),
              },
            },
            {
              title: "客户经理",
              dataIndex: "manager",
              valueType: "text",
              initialValue: "陈经理",
            },
            {
              title: "数量",
              dataIndex: "quantity",
              valueType: "digit",
              initialValue: 100,
              fieldProps: { min: 1 },
            },
            {
              title: "名义金额",
              dataIndex: "notional",
              valueType: "money",
              fieldProps: { min: 1000, style: { width: "100%" } },
              formItemProps: {
                rules: [{ required: true, message: "请输入名义金额" }],
              },
            },
            {
              title: "流动性",
              dataIndex: "liquidity",
              valueType: "select",
              initialValue: "T+1",
              fieldProps: {
                options: ["T+1", "T+2", "T+3"].map((value) => ({
                  label: value,
                  value,
                })),
              },
            },
            { title: "备注", dataIndex: "note", valueType: "textarea" },
          ],
          request: async (data: Record<string, any>) => {
            const res = await createLedger(data);
            if (!res.error)
              message.success(`已创建 ${res.data.id} ${res.data.product}`);
            return res;
          },
        },
        {
          type: "EffectButton",
          text: "核对选中行",
          confirm: true,
          confirmText: "对选中的台账行执行一次示例核对？",
          request: async (_datas, gridApi) => {
            const rows = gridApi?.getSelectedRows?.() ?? [];
            if (!rows.length) {
              message.warning("请先在表格里勾选至少一行");
              return { error: false, data: {} };
            }
            const total = rows.reduce(
              (sum: number, row: LedgerRow) => sum + Number(row.notional || 0),
              0,
            );
            message.success(
              `已核对 ${rows.length} 行，名义金额合计 ${total.toLocaleString("zh-CN")}（示例）`,
            );
            return { error: false, data: {} };
          },
        },
        {
          type: "ModalButton",
          text: "嵌套页面演示",
          buttonType: "default",
          shellType: "drawer",
          modalTitle: "嵌套页面演示：Drawer → GridLayout → NewCollapse → Modal",
          modalProps: { width: 980 },
          buttonProps: { className: "demo-nested-trigger" },
          page: nestedDemoPage,
        },
      ],
    },
    {
      type: "node",
      node: <LedgerStoreStatus />,
    },
    {
      type: "table",
      selectTable: true,
      defaultPageSize: 10,
      tableHeight: 430,
      columns: [
        { title: "编号", dataIndex: "id", pinned: "left", width: 70 },
        { title: "产品名称", dataIndex: "product", width: 128 },
        { title: "策略类别", dataIndex: "category", width: 82 },
        {
          title: "风险等级",
          dataIndex: "riskLevel",
          width: 84,
          valueEnum: RISK_ENUM,
        },
        {
          title: "名义金额",
          dataIndex: "notional",
          align: "right",
          width: 132,
          format: "NK2CNY",
        },
        {
          title: "状态",
          dataIndex: "status",
          width: 70,
          valueEnum: STATUS_ENUM,
        },
        {
          title: "更新日期",
          dataIndex: "updatedAt",
          width: 110,
          format: "date",
        },
        {
          title: "操作",
          dataIndex: "action",
          width: 96,
          render: (_value: any, ctx: any) => {
            const row = ctx?.data as LedgerRow | undefined;
            if (!row) return null;
            return (
              <ModalButton
                text="查看明细"
                buttonType="link"
                buttonProps={{ style: { padding: 0 } }}
                shellType="drawer"
                modalTitle={`台账明细 · ${row.id} ${row.product}`}
                dataSource={row}
                modalProps={{ width: 920 }}
                page={detailTabs}
              />
            );
          },
        },
      ],
    },
  ],
};

const overviewPage: PageType = {
  title: "组合概览",
  name: "ledger-overview",
  request: fetchOverview,
  content: [
    {
      type: "descriptions",
      column: 4,
      columns: [
        { title: "台账总数", dataIndex: "productCount" },
        { title: "存续产品", dataIndex: "activeCount" },
        { title: "已了结", dataIndex: "closedCount" },
        { title: "平均名义金额", dataIndex: "avgNotional", valueType: "money" },
        {
          title: "名义金额合计",
          dataIndex: "totalNotional",
          valueType: "money",
          span: 2,
        },
        { title: "刷新时间", dataIndex: "refreshedAt", span: 2 },
      ],
    },
    { type: "divider" },
    {
      type: "table",
      pagination: false,
      dataIndex: "categories",
      tableHeight: 230,
      columns: [
        { title: "策略类别", dataIndex: "category", flex: 1 },
        { title: "产品数", dataIndex: "count", width: 120, align: "right" },
        {
          title: "名义金额合计",
          dataIndex: "notional",
          width: 180,
          align: "right",
          format: "NK2CNY",
        },
        {
          title: "占比（%）",
          dataIndex: "weight",
          width: 130,
          align: "right",
          format: "N2",
        },
      ],
    },
    {
      type: "newCollapse",
      data: [
        {
          title: "统计口径",
          defaultActive: true,
          page: {
            name: "overview-notes",
            content: [
              {
                type: "node",
                node: (
                  <div className="demo-note">
                    <p>
                      “组合概览”是根页面 Tabs 的第二个页签：它有独立的{" "}
                      <code>request</code>，进入时拉取汇总数据，并用{" "}
                      <code>descriptions</code>、<code>table</code>、
                      <code>newCollapse</code> 组合渲染。
                    </p>
                    <p>
                      “新建台账”保存后回到列表，切换页签或刷新时会看到汇总数据随内存
                      mock 数据集变化。
                    </p>
                  </div>
                ),
              },
            ],
          },
        },
      ],
    },
  ],
};

const demoPageModel: PageModelType = {
  title: ["PageRuntime", "交易台账示例"],
  page: [listPage, overviewPage],
};

const metadataSections: MetadataSection[] = [
  { key: "root", label: "入口 PageModel", value: demoPageModel },
  { key: "list", label: "台账列表", value: listPage },
  { key: "overview", label: "组合概览", value: overviewPage },
  { key: "detail", label: "行明细 Drawer", value: detailTabs },
  { key: "nested", label: "嵌套演示 Drawer", value: nestedDemoPage },
];

export default function App() {
  return (
    <div className="demo-page">
      <header className="demo-hero">
        <div className="demo-wrap">
          <div className="demo-eyebrow">PAGE RUNTIME · COMPLEX DEMO</div>
          <h1>把页面写成一份数据</h1>
          <p>
            同一个 <code>ReportPage</code>{" "}
            协议描述查询表单、操作动作、表格、Tabs、抽屉与多层嵌套页面。下面这个台账示例完全离线运行：
            支持查询 / 重置、分页与勾选、新建台账、查看明细，以及一条{" "}
            <strong>Tabs → Drawer → GridLayout → NewCollapse → Modal</strong>{" "}
            的四层嵌套路径；右侧面板直接展示左侧 Demo 正在使用的页面元数据。
          </p>
          <div className="demo-pills">
            <span>React 18</span>
            <span>TypeScript</span>
            <span>Ant Design 5</span>
            <span>ag-Grid 27</span>
            <span>Tabs / Drawer / GridLayout / Collapse</span>
          </div>
        </div>
      </header>
      <main className="demo-main">
        <div className="demo-layout">
          <div className="demo-panel">
            <ReportPage {...demoPageModel} />
          </div>
          <MetadataPanel sections={metadataSections} />
        </div>
        <div className="demo-wrap demo-foot">
          <span>
            PageRuntime · 数据驱动页面运行时 · 从 PageComponent / ReportPage
            抽离的通用内核
          </span>
          <span>设计说明见 README 与 docs/design.md</span>
        </div>
      </main>
    </div>
  );
}
