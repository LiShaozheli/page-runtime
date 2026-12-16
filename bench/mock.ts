export type LedgerRow = {
  id: string;
  product: string;
  category: string;
  quantity: number;
  notional: number;
  status: "active" | "closed";
  updatedAt: string;
};

export const CATALOG = [
  { product: "星河稳健 1 号", category: "稳健策略" },
  { product: "远山指数增强", category: "指数策略" },
  { product: "青禾多资产", category: "多资产策略" },
  { product: "云帆中性策略", category: "对冲策略" },
  { product: "松风红利优选", category: "红利策略" },
];

export const MOCK_ROWS: LedgerRow[] = Array.from({ length: 26 }, (_, i) => {
  const c = CATALOG[i % CATALOG.length];
  const day = String(((i * 3) % 27) + 1).padStart(2, "0");
  return {
    id: `L${String(i + 1).padStart(3, "0")}`,
    product: c.product,
    category: c.category,
    quantity: 100 + ((i * 37) % 900),
    notional: 560000 + i * 178500,
    status: i % 5 === 4 ? "closed" : "active",
    updatedAt: `2026-11-${day}`,
  };
});

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Shared mock request used by both implementations. */
export async function fetchLedger(params: Record<string, any>) {
  await delay(320);
  const { page = 0, pageSize = 10, product, status, keyword } = params || {};
  const filtered = MOCK_ROWS.filter((row) => {
    if (product && row.product !== product) return false;
    if (status && row.status !== status) return false;
    if (
      keyword &&
      !`${row.product}${row.category}${row.id}`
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
