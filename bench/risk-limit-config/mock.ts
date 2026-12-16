// Stand-in for the original page's imported services and dictionaries. Excluded from both line counts.
export type LimitRecord = {
  id: string;
  riskFormulaName?: string;
  bookNames: string[];
  partyIds: string[];
  instrumentIds: string[];
  monitoringCategory: "汇总监控" | "分别监控";
  overrunLowerEnable?: boolean;
  overrunLowerLimit: number;
  overrunUpperLimit: number;
  warningLineEnable?: boolean;
  warningLine: number;
  earlyWarningLowerLimit: number;
  earlyWarningUpperLimit: number;
  note?: string;
  createdAt: string;
};

export const OPTIONS = {
  riskFormula: [
    { label: "Delta 限额", value: "Delta 限额" },
    { label: "Vega 限额", value: "Vega 限额" },
    { label: "Gamma 限额", value: "Gamma 限额" },
  ],
  books: [
    { label: "自营交易簿", value: "自营交易簿" },
    { label: "做市交易簿", value: "做市交易簿" },
    { label: "资管交易簿", value: "资管交易簿" },
  ],
  parties: [
    { label: "示例交易对手 A", value: "P1" },
    { label: "示例交易对手 B", value: "P2" },
  ],
  treeData: [
    {
      title: "权益类",
      value: "EQ",
      key: "EQ",
      children: [
        {
          title: "指数",
          value: "EQ.IDX",
          key: "EQ.IDX",
          children: [
            { title: "示例指数 1", value: "I1", key: "I1" },
            { title: "示例指数 2", value: "I2", key: "I2" },
          ],
        },
        {
          title: "个股",
          value: "EQ.STK",
          key: "EQ.STK",
          children: [{ title: "示例个股 1", value: "I3", key: "I3" }],
        },
      ],
    },
    {
      title: "商品类",
      value: "CM",
      key: "CM",
      children: [
        {
          title: "贵金属",
          value: "CM.GOLD",
          key: "CM.GOLD",
          children: [{ title: "示例黄金 1", value: "I4", key: "I4" }],
        },
      ],
    },
  ],
};

export const PARTY_MAP: Record<string, string> = {
  P1: "示例交易对手 A",
  P2: "示例交易对手 B",
};
export const INSTRUMENT_MAP: Record<string, string> = {
  I1: "IDX001-示例指数 1",
  I2: "IDX002-示例指数 2",
  I3: "STK001-示例个股 1",
  I4: "AU001-示例黄金 1",
};

const ROWS: LimitRecord[] = Array.from(
  { length: 23 },
  (_, i): LimitRecord => ({
    id: `R${i + 1}`,
    riskFormulaName: OPTIONS.riskFormula[i % 3].value,
    bookNames: [OPTIONS.books[i % 3].value],
    partyIds: [i % 2 ? "P1" : "P2"],
    instrumentIds: [["I1"], ["I2", "I3"], ["I4"]][i % 3],
    monitoringCategory: i % 2 ? "分别监控" : "汇总监控",
    overrunLowerEnable: true,
    overrunLowerLimit: 100 + i * 10,
    overrunUpperLimit: 400 + i * 10,
    warningLineEnable: true,
    warningLine: 80,
    earlyWarningLowerLimit: (100 + i * 10) * 0.8,
    earlyWarningUpperLimit: (400 + i * 10) * 0.8,
    note: i % 4 === 0 ? "示例备注" : "",
    createdAt: `2026-11-${String((i % 27) + 1).padStart(2, "0")}`,
  }),
).reverse();

export async function fetchLimits(params: Record<string, any>) {
  const {
    page = 0,
    pageSize = 10,
    riskFormulaNames,
    bookNames,
    partyIds,
    instrumentIds,
  } = params || {};
  const filtered = ROWS.filter((row) => {
    if (
      riskFormulaNames?.length &&
      !riskFormulaNames.includes(row.riskFormulaName)
    )
      return false;
    if (bookNames?.length && !row.bookNames.some((b) => bookNames.includes(b)))
      return false;
    if (partyIds?.length && !row.partyIds.some((p) => partyIds.includes(p)))
      return false;
    if (
      instrumentIds?.length &&
      !row.instrumentIds.some((x) => instrumentIds.includes(x))
    )
      return false;
    return true;
  });
  const start = page * pageSize;
  return {
    error: false,
    data: {
      page: filtered.slice(start, start + pageSize),
      totalCount: filtered.length,
    },
  };
}

export async function saveLimit(data: Record<string, any>) {
  if (!data.riskFormulaName)
    return { error: true, data: { message: "风控指标必填" } };
  return { error: false, data: { ...data } };
}
export async function updateLimit(data: Record<string, any>) {
  if (!data.riskFormulaName)
    return { error: true, data: { message: "风控指标必填" } };
  return { error: false, data: { ...data } };
}
export async function deleteLimit(record: Record<string, any>) {
  return { error: false, data: { id: record?.data?.id ?? record?.id } };
}
