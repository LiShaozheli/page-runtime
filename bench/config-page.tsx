import { message } from "antd";
import type { PageModelType } from "../src/index";
import { CATALOG, fetchLedger, type LedgerRow } from "./mock";

/** Page-specific description using PageRuntime: no layout, table or pagination code. */
const pageModel: PageModelType = {
  title: ["PageRuntime", "交易台账（配置版）"],
  page: {
    name: "ledger-bench-config",
    request: fetchLedger,
    content: [
      {
        type: "form",
        columns: [
          {
            title: "产品",
            dataIndex: "product",
            valueType: "select",
            fieldProps: { placeholder: "全部产品", allowClear: true },
            valueEnum: Object.fromEntries(
              CATALOG.map((c) => [c.product, c.product]),
            ),
          },
          {
            title: "状态",
            dataIndex: "status",
            valueType: "select",
            fieldProps: { placeholder: "全部状态", allowClear: true },
            valueEnum: { active: "存续", closed: "已了结" },
          },
          {
            title: "关键字",
            dataIndex: "keyword",
            valueType: "text",
            fieldProps: { placeholder: "产品 / 类别 / 编号", allowClear: true },
          },
        ],
      },
      {
        type: "rowComponents",
        left: [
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
                (sum: number, row: LedgerRow) =>
                  sum + Number(row.notional || 0),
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
            text: "查看示例说明",
            buttonType: "default",
            shellType: "modal",
            modalTitle: "PageRuntime 示例说明",
            modalProps: { width: 560, footer: null },
            page: {
              name: "help",
              content: [
                {
                  type: "node",
                  node: (
                    <div>
                      <p>
                        这个页面只写了搜索字段、两个操作按钮和表格列配置；查询、分页、loading、行选择和按钮状态由
                        PageRuntime 提供。
                      </p>
                    </div>
                  ),
                },
              ],
            },
          },
        ],
      },
      {
        type: "table",
        name: "ledger-table",
        selectTable: true,
        defaultPageSize: 10,
        columns: [
          { title: "编号", dataIndex: "id", pinned: "left", width: 92 },
          { title: "产品名称", dataIndex: "product", width: 180 },
          { title: "策略类别", dataIndex: "category", width: 130 },
          { title: "数量", dataIndex: "quantity", align: "right", width: 100 },
          {
            title: "名义金额",
            dataIndex: "notional",
            align: "right",
            width: 150,
            format: "NK2CNY",
          },
          {
            title: "状态",
            dataIndex: "status",
            width: 100,
            valueEnum: { active: "存续", closed: "已了结" },
          },
          {
            title: "更新日期",
            dataIndex: "updatedAt",
            width: 130,
            format: "date",
          },
        ],
      },
    ],
  },
};

export default pageModel;
