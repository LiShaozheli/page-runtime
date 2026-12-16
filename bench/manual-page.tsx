import { useEffect, useMemo, useState, type Key } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { CATALOG, fetchLedger, type LedgerRow } from "./mock";

const PAGE_SIZE = 10;
const formatCny = (value: number) =>
  `CNY ${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Plain React + Ant Design baseline: every state, handler and layout is written here. */
export default function ManualLedgerPage() {
  const [form] = Form.useForm();
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [selectedKeys, setSelectedKeys] = useState<Key[]>([]);
  const [selectedRows, setSelectedRows] = useState<LedgerRow[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);

  const load = async (
    nextPage: number,
    values: Record<string, any> = form.getFieldsValue(),
  ) => {
    setLoading(true);
    const res = await fetchLedger({
      page: nextPage,
      pageSize: PAGE_SIZE,
      ...values,
    });
    setRows(res.data?.page ?? []);
    setTotal(res.data?.totalCount ?? 0);
    setLoading(false);
  };

  useEffect(() => {
    void load(0);
  }, []);

  const onSearch = (values: Record<string, any>) => {
    setPage(0);
    setSelectedKeys([]);
    setSelectedRows([]);
    void load(0, values);
  };

  const onReset = () => {
    form.resetFields();
    setPage(0);
    setSelectedKeys([]);
    setSelectedRows([]);
    void load(0, {});
  };

  const onPageChange = (nextPage: number) => {
    setPage(nextPage);
    void load(nextPage);
  };

  const checkSelected = () => {
    if (!selectedRows.length) {
      message.warning("请先在表格里勾选至少一行");
      return;
    }
    const sum = selectedRows.reduce(
      (acc, row) => acc + Number(row.notional || 0),
      0,
    );
    message.success(
      `已核对 ${selectedRows.length} 行，名义金额合计 ${sum.toLocaleString("zh-CN")}（示例）`,
    );
  };

  const columns: ColumnsType<LedgerRow> = useMemo(
    () => [
      { title: "编号", dataIndex: "id", width: 92, fixed: "left" },
      { title: "产品名称", dataIndex: "product", width: 180 },
      { title: "策略类别", dataIndex: "category", width: 130 },
      { title: "数量", dataIndex: "quantity", width: 100, align: "right" },
      {
        title: "名义金额",
        dataIndex: "notional",
        width: 150,
        align: "right",
        render: (value: number) => formatCny(value),
      },
      {
        title: "状态",
        dataIndex: "status",
        width: 100,
        render: (value: "active" | "closed") =>
          value === "active" ? "存续" : "已了结",
      },
      { title: "更新日期", dataIndex: "updatedAt", width: 130 },
    ],
    [],
  );

  return (
    <Card title="交易台账（手写版）">
      <Form
        form={form}
        layout="inline"
        onFinish={onSearch}
        style={{ marginBottom: 16 }}
      >
        <Form.Item name="product" label="产品">
          <Select
            allowClear
            placeholder="全部产品"
            style={{ width: 180 }}
            options={CATALOG.map((c) => ({
              label: c.product,
              value: c.product,
            }))}
          />
        </Form.Item>
        <Form.Item name="status" label="状态">
          <Select
            allowClear
            placeholder="全部状态"
            style={{ width: 140 }}
            options={[
              { label: "存续", value: "active" },
              { label: "已了结", value: "closed" },
            ]}
          />
        </Form.Item>
        <Form.Item name="keyword" label="关键字">
          <Input
            allowClear
            placeholder="产品 / 类别 / 编号"
            style={{ width: 190 }}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              查询
            </Button>
            <Button onClick={onReset}>重置</Button>
          </Space>
        </Form.Item>
      </Form>
      <Space style={{ marginBottom: 12 }}>
        <Popconfirm
          title="对选中的台账行执行一次示例核对？"
          onConfirm={checkSelected}
        >
          <Button type="primary">核对选中行</Button>
        </Popconfirm>
        <Button onClick={() => setHelpOpen(true)}>查看示例说明</Button>
      </Space>
      <Table<LedgerRow>
        rowKey="id"
        size="small"
        bordered
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1000 }}
        rowSelection={{
          selectedRowKeys: selectedKeys,
          onChange: (keys, picked) => {
            setSelectedKeys(keys);
            setSelectedRows(picked);
          },
        }}
        pagination={{
          current: page + 1,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          showTotal: (count) => `共 ${count} 条`,
          onChange: (next) => onPageChange(next - 1),
        }}
      />
      <Modal
        title="PageRuntime 示例说明"
        open={helpOpen}
        footer={null}
        width={560}
        onCancel={() => setHelpOpen(false)}
      >
        <p>
          手写版需要自己维护查询条件、分页、loading、行选择和弹窗开关；配置版把这些交给运行时。
        </p>
      </Modal>
    </Card>
  );
}
