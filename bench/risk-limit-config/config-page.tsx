import { Button, message, Popconfirm } from "antd";
import type {
  PageModelType,
  ModalFormColumns,
  SearchFormPorps,
} from "../../src/index";
import {
  OPTIONS,
  PARTY_MAP,
  INSTRUMENT_MAP,
  fetchLimits,
  saveLimit,
  updateLimit,
  deleteLimit,
  type LimitRecord,
} from "./mock";

/** 脱敏等价重写：内部交易系统限额配置页的查询、分页、新增/编辑/删除、监控范围与阈值表单。 */
const searchColumns: SearchFormPorps["columns"] = [
  {
    title: "风控指标",
    dataIndex: "riskFormulaNames",
    valueType: "select",
    fieldProps: {
      mode: "multiple",
      options: OPTIONS.riskFormula,
      showSearch: true,
      allowClear: true,
      placeholder: "请输入内容搜索",
    },
  },
  {
    title: "交易簿",
    dataIndex: "bookNames",
    valueType: "select",
    fieldProps: {
      mode: "multiple",
      options: OPTIONS.books,
      showSearch: true,
      allowClear: true,
      placeholder: "请输入内容搜索",
    },
  },
  {
    title: "交易对手",
    dataIndex: "partyIds",
    valueType: "select",
    fieldProps: {
      mode: "multiple",
      options: OPTIONS.parties,
      showSearch: true,
      allowClear: true,
      placeholder: "请输入内容搜索",
    },
  },
  {
    title: "标的物",
    dataIndex: "instrumentIds",
    valueType: "treeSelect",
    fieldProps: {
      treeData: OPTIONS.treeData,
      treeCheckable: true,
      showSearch: true,
      allowClear: true,
      multiple: true,
      treeDefaultExpandAll: true,
      placeholder: "请输入内容搜索",
    },
  },
];

/** 弹窗表单：新增与编辑共用；预警线变化时自动重算上下限（替代原页面的“计算”按钮）。 */
const limitFormColumns: ModalFormColumns = [
  {
    title: "风控指标",
    dataIndex: "riskFormulaName",
    valueType: "select",
    fieldProps: {
      options: OPTIONS.riskFormula,
      showSearch: true,
      allowClear: true,
      placeholder: "请输入内容搜索",
    },
    formItemProps: { rules: [{ required: true, message: "风控指标必填" }] },
  },
  {
    title: "交易簿",
    dataIndex: "bookNames",
    valueType: "select",
    fieldProps: {
      mode: "multiple",
      options: OPTIONS.books,
      showSearch: true,
      allowClear: true,
      placeholder: "请输入内容搜索",
    },
  },
  {
    title: "交易对手",
    dataIndex: "partyIds",
    valueType: "select",
    fieldProps: {
      mode: "multiple",
      options: OPTIONS.parties,
      showSearch: true,
      allowClear: true,
      placeholder: "请输入内容搜索",
    },
  },
  {
    title: "标的物",
    dataIndex: "instrumentIds",
    valueType: "treeSelect",
    fieldProps: {
      treeData: OPTIONS.treeData,
      treeCheckable: true,
      showSearch: true,
      allowClear: true,
      multiple: true,
      treeDefaultExpandAll: true,
      placeholder: "请输入内容搜索",
    },
  },
  {
    title: "监控类别",
    dataIndex: "monitoringCategory",
    valueType: "radio",
    initialValue: "汇总监控",
    fieldProps: {
      options: [
        { label: "汇总监控", value: "汇总监控" },
        { label: "分别监控", value: "分别监控" },
      ],
    },
  },
  {
    title: "启用超限条件",
    dataIndex: "overrunLowerEnable",
    valueType: "switch",
  },
  {
    title: "超限下限（万元）",
    dataIndex: "overrunLowerLimit",
    valueType: "digit",
    fieldProps: { min: 0 },
  },
  {
    title: "超限上限（万元）",
    dataIndex: "overrunUpperLimit",
    valueType: "digit",
    fieldProps: { min: 0 },
  },
  {
    title: "启用预警条件",
    dataIndex: "warningLineEnable",
    valueType: "switch",
  },
  {
    title: "预警线（%）",
    dataIndex: "warningLine",
    valueType: "digit",
    fieldProps: { min: 0 },
  },
  {
    title: "预警下限（万元）",
    dataIndex: "earlyWarningLowerLimit",
    valueType: "digit",
    fieldProps: { min: 0, disabled: true },
  },
  {
    title: "预警上限（万元）",
    dataIndex: "earlyWarningUpperLimit",
    valueType: "digit",
    fieldProps: { min: 0, disabled: true },
  },
  { title: "备注", dataIndex: "note", valueType: "textarea" },
];

const recalcWarning = (
  _changed: any,
  values: Record<string, any>,
  formRef: any,
) => {
  const ratio = Number(values?.warningLine || 0) / 100;
  formRef?.current?.setFieldsValue({
    earlyWarningLowerLimit: Number(values?.overrunLowerLimit || 0) * ratio,
    earlyWarningUpperLimit: Number(values?.overrunUpperLimit || 0) * ratio,
  });
};

const pageModel: PageModelType = {
  title: ["风险控制", "限额配置"],
  page: {
    name: "risk-limit-config",
    request: (params) => fetchLimits(params),
    content: [
      { type: "form", columns: searchColumns },
      {
        type: "rowComponents",
        left: [
          {
            type: "ModalForm",
            text: "新增",
            buttonType: "primary",
            modalTitle: "限额配置",
            modalProps: { width: 750 },
            columns: limitFormColumns,
            onValuesChange: recalcWarning,
            request: async (data: Record<string, any>) => {
              const res = await saveLimit(data);
              if (!res.error) message.success("新增成功");
              return res;
            },
          },
        ],
      },
      {
        type: "table",
        defaultPageSize: 10,
        columns: [
          { title: "风控指标", dataIndex: "riskFormulaName", flex: 1 },
          {
            title: "交易簿",
            dataIndex: "bookNames",
            flex: 1,
            render: (value: string[]) => (value || []).join(","),
          },
          {
            title: "交易对手",
            dataIndex: "partyIds",
            flex: 1,
            render: (value: string[]) =>
              (value || []).map((id) => PARTY_MAP[id] || id).join(","),
          },
          { title: "监控类别", dataIndex: "monitoringCategory", flex: 1 },
          {
            title: "标的物",
            dataIndex: "instrumentIds",
            flex: 1,
            render: (value: string[]) =>
              (value || []).map((id) => INSTRUMENT_MAP[id] || id).join(","),
          },
          {
            title: "超限条件",
            dataIndex: "overrunLowerLimit",
            flex: 1,
            render: (_v: number, ctx: any) =>
              `${ctx?.data?.overrunLowerLimit} ~ ${ctx?.data?.overrunUpperLimit} 万元`,
          },
          {
            title: "预警条件",
            dataIndex: "earlyWarningLowerLimit",
            flex: 1,
            render: (_v: number, ctx: any) =>
              `${ctx?.data?.earlyWarningLowerLimit} ~ ${ctx?.data?.earlyWarningUpperLimit} 万元`,
          },
          { title: "备注", dataIndex: "note" },
          { title: "创建时间", dataIndex: "createdAt" },
          {
            title: "操作",
            dataIndex: "action",
            width: 130,
            content: [
              {
                type: "ModalForm",
                text: "编辑",
                modalTitle: "限额配置",
                modalProps: { width: 750 },
                columns: limitFormColumns,
                onValuesChange: recalcWarning,
                request: async (data: Record<string, any>) => {
                  const res = await updateLimit(data);
                  if (!res.error) message.success("修改成功");
                  return res;
                },
              },
              {
                type: "ReactNode",
                node: (record: any, onFinish?: () => void) => (
                  <Popconfirm
                    title="确认要删除吗？"
                    onConfirm={async () => {
                      const res = await deleteLimit(record);
                      if (!res.error) {
                        message.success("删除成功");
                        onFinish?.();
                      }
                    }}
                  >
                    <Button type="link" style={{ padding: 0 }}>
                      删除
                    </Button>
                  </Popconfirm>
                ),
              },
            ],
          },
        ],
      },
    ],
  },
};

export default pageModel;
export type { LimitRecord };
