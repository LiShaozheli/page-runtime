import { Space, Tag, Typography, message } from 'antd';
import type { ProFormColumnsType } from '@ant-design/pro-components';
import { executeRequest, usePageState } from '../../index';
import type { ActionRequestContext, ModalValuesChangeHandler, PageConfig } from '../../index';
import type { DemoDefinition } from '../types';

type Party = { partyCode: string; partyName: string };

function partiesOf(datas: unknown[]): Party[] {
  const first = datas?.[0];
  return Array.isArray(first) ? (first as Party[]) : [];
}

const customerColumns: ProFormColumnsType<any, any>[] = [
  {
    dataIndex: 'clientNum',
    title: '客户号',
    valueType: 'select',
    fieldProps: { showSearch: true },
    valueEnum: (datas: unknown[]) => {
      const parties = partiesOf(datas);
      return new Map(parties.map((party) => [party.partyCode, party.partyCode]));
    },
    formItemProps: {
      rules: [{ required: true, message: '客户号必填' }],
    },
  },
  {
    dataIndex: 'clientName',
    title: '客户名称',
    valueType: 'select',
    fieldProps: { showSearch: true },
    valueEnum: (datas: unknown[]) => {
      const parties = partiesOf(datas);
      return new Map(parties.map((party) => [party.partyName, party.partyName]));
    },
    formItemProps: {
      rules: [{ required: true, message: '客户名称必填' }],
    },
  },
  {
    dataIndex: 'riskLevel',
    title: '风险等级',
    valueType: 'select',
    valueEnum: {
      R1: 'R1 低风险',
      R2: 'R2 中风险',
      R3: 'R3 高风险',
    },
    initialValue: 'R2',
  },
  {
    dataIndex: 'remark',
    title: '备注',
    valueType: 'textarea',
    fieldProps: { maxLength: 100, rows: 3 },
  },
];

const handleCustomerChange: ModalValuesChangeHandler = (
  changedValues,
  values,
  formRef,
  datas,
) => {
  const parties = partiesOf(datas);
  if (Object.prototype.hasOwnProperty.call(changedValues, 'clientNum')) {
    const party = parties.find(
      (item) => item.partyCode === changedValues.clientNum,
    );
    if (party) formRef.current?.setFieldsValue({ clientName: party.partyName });
  }
  if (Object.prototype.hasOwnProperty.call(changedValues, 'clientName')) {
    const party = parties.find(
      (item) => item.partyName === changedValues.clientName,
    );
    if (party) formRef.current?.setFieldsValue({ clientNum: party.partyCode });
  }
  void values;
};

const riskColumns: ProFormColumnsType<any, any>[] = [
  {
    dataIndex: 'periodFeePay',
    title: '是否支付期间期权费',
    valueType: 'select',
    valueEnum: { 是: '是', 否: '否' },
    initialValue: '否',
    formItemProps: {
      rules: [{ required: true, message: '是否支付期间期权费必填' }],
    },
  },
  {
    dataIndex: 'periodicFeeFrequency',
    title: '期间期权费支付频率',
    valueType: 'digit',
    fieldProps: (form: any) => {
      const pay = form.getFieldValue('periodFeePay');
      if (pay === '是') {
        return { addonAfter: 'M', precision: 0, style: { width: '100%' } };
      }
      form.setFieldsValue({ periodicFeeFrequency: undefined });
      return { disabled: true, addonAfter: 'M', style: { width: '100%' } };
    },
    formItemProps: (form: any) => {
      if (form.getFieldValue('periodFeePay') !== '是') return {};
      return {
        rules: [{ required: true, message: '期间期权费支付频率必填' }],
      };
    },
  },
  {
    dataIndex: 'dimension',
    title: '维度',
    valueType: 'select',
    valueEnum: {
      ALL: '全局',
      INSTRUMENT: '标的',
      COUNTERPARTY: '交易对手',
      INSTRUMENT_AND_COUNTERPARTY: '标的 + 交易对手',
    },
    initialValue: 'ALL',
    formItemProps: {
      rules: [{ required: true, message: '维度必填' }],
    },
  },
  {
    dataIndex: 'instrumentId',
    title: '标的代码',
    valueType: 'select',
    valueEnum: { IF2401: 'IF2401', IF2402: 'IF2402', IC2401: 'IC2401' },
    fieldProps: (form: any) => {
      const dimension = form.getFieldValue('dimension');
      if (dimension !== 'ALL' && dimension !== 'COUNTERPARTY') {
        return { showSearch: true, style: { width: '100%' } };
      }
      form.setFieldsValue({ instrumentId: undefined });
      return { disabled: true, style: { width: '100%' } };
    },
    formItemProps: (form: any) => {
      const dimension = form.getFieldValue('dimension');
      if (dimension === 'ALL' || dimension === 'COUNTERPARTY') return {};
      return { rules: [{ required: true, message: '标的代码必填' }] };
    },
  },
];

function LinkageProbe() {
  const listData = usePageState((state) => state.listData);
  const parties = partiesOf(listData);
  return (
    <Space wrap style={{ marginBottom: 12 }}>
      <Typography.Text type="secondary" data-testid="linkage-probe">
        requestList 客户主数据：{parties.length} 位（C001 远山资本 / C002 稳健投资 / C003 量化基金）
      </Typography.Text>
      <Tag color="blue">ProForm 复杂联动</Tag>
    </Space>
  );
}

const page: PageConfig = {
  name: 'linkage-demo',
  title: '复杂联动（旧项目移植）',
  request: { url: '/api/linkage/list', method: 'GET' },
  requestList: [{ url: '/api/linkage/parties', method: 'GET' }],
  content: [
    { type: 'node', render: () => <LinkageProbe /> },
    {
      type: 'node',
      render: () => (
        <Typography.Paragraph type="secondary">
          移植自 yhdr 预结算客户名单 / 风险默认参数：ModalForm 双向联动（onValuesChange +
          setFieldsValue + valueEnum(datas)）、fieldProps(form) 条件禁用 / 必填 / 清空、setInitialValues
          行内编辑回填、DownloadExcel 下载前 ProForm 表单。
        </Typography.Paragraph>
      ),
    },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'ModalForm',
          text: '新增客户（双向联动）',
          title: '新增客户 · ProForm 双向联动',
          columns: customerColumns,
          initialValues: { riskLevel: 'R2' },
          request: {
            url: '/api/linkage/save',
            method: 'POST',
            body: (ctx: ActionRequestContext) => ctx.arg,
          },
          onValuesChange: handleCustomerChange,
          refreshOnSuccess: true,
          onSuccess: (result) => {
            const received = (result.data as { received?: { clientName?: string } }).received;
            message.success(`已保存客户：${received?.clientName ?? ''}`);
          },
        },
        {
          type: 'ModalForm',
          text: '默认参数设置（条件联动）',
          title: '风险默认参数 · fieldProps(form) 条件联动',
          columns: riskColumns,
          initialValues: { periodFeePay: '否', dimension: 'ALL' },
          request: {
            url: '/api/linkage/risk',
            method: 'POST',
            body: (ctx: ActionRequestContext) => ctx.arg,
          },
          onSuccess: (result) => {
            message.success(`默认参数已保存：${JSON.stringify((result.data as { received?: unknown }).received)}`);
          },
        },
        {
          type: 'DownloadExcel',
          text: '导出客户名单（下载前表单）',
          columns: [
            {
              dataIndex: 'format',
              title: '导出格式',
              valueType: 'select',
              valueEnum: { csv: 'CSV', xlsx: 'XLSX' },
              initialValue: 'csv',
              fieldProps: { style: { width: '100%' } },
            },
            {
              dataIndex: 'scope',
              title: '导出范围',
              valueType: 'select',
              valueEnum: { all: '全部客户', risk: '仅 R3' },
              initialValue: 'all',
              fieldProps: { style: { width: '100%' } },
            },
          ],
          request: {
            url: '/api/linkage/export',
            method: 'GET',
            query: (ctx: ActionRequestContext) => ctx.arg as Record<string, unknown>,
            responseType: 'blob',
          },
          fileName: (ctx) =>
            `客户名单-${(ctx.arg as { format?: string } | undefined)?.format ?? 'csv'}.csv`,
          onSuccess: () => {
            message.success('客户名单已导出');
          },
        },
      ],
    },
    {
      type: 'table',
      tableKey: 'linkage-table',
      dataKey: 'rows',
      pagination: false,
      onCellChangeRequest: {
        url: '/api/linkage/cell-change',
        method: 'POST',
        body: (ctx: ActionRequestContext) => ctx.arg,
      },
      columns: [
        { dataIndex: 'clientNum', title: '客户号', width: 100 },
        { dataIndex: 'clientName', title: '客户名称' },
        {
          dataIndex: 'riskLevel',
          title: '风险等级',
          width: 120,
          valueEnum: { R1: 'R1 低风险', R2: 'R2 中风险', R3: 'R3 高风险' },
        },
        { dataIndex: 'remark', title: '备注', editable: true, valueType: 'text', required: true },
        {
          dataIndex: '__actions',
          title: '操作',
          width: 160,
          actions: [
            {
              type: 'ModalForm',
              text: '编辑',
              title: '编辑客户 · setInitialValues 回填',
              columns: customerColumns,
              setInitialValues: (_values, ctx) => ({
                ...((ctx.record as Record<string, unknown> | undefined) ?? {}),
              }),
              onValuesChange: handleCustomerChange,
              request: {
                url: '/api/linkage/save',
                method: 'POST',
                body: (ctx: ActionRequestContext) => ctx.arg,
              },
              refreshOnSuccess: true,
              onSuccess: (result) => {
                const received = (result.data as { received?: { remark?: string } }).received;
                message.success(`已更新客户：${received?.remark ?? ''}`);
              },
            },
          ],
        },
        {
          dataIndex: '__proform_edit',
          title: 'ProForm 单元格',
          width: 140,
          cellRenderer: 'BetaSchemaForm',
          cellRendererParams: (ctx) => ({
            title: '单元格内 ProForm 更新',
            trigger: <a>ProForm更新</a>,
            layoutType: 'ModalForm',
            layout: 'horizontal',
            labelCol: { span: 6 },
            wrapperCol: { span: 18 },
            initialValues: ctx.data,
            columns: [
              {
                dataIndex: 'remark',
                title: '备注',
                valueType: 'textarea',
                fieldProps: { maxLength: 100, rows: 3 },
              },
            ],
            onFinish: async (values: Record<string, unknown>) => {
              const result = await executeRequest(
                {
                  url: '/api/linkage/save',
                  method: 'POST',
                  body: { ...ctx.data, ...values },
                },
                ctx.ctx,
                { transport: ctx.ctx.runtime.transport },
              );
              if (!result.ok) {
                message.error(result.message || '更新失败');
                return false;
              }
              ctx.onFinish();
              return true;
            },
          }),
        },
      ],
    },
  ],
};

export const linkageDemo: DemoDefinition = {
  key: 'linkage',
  group: '综合',
  label: '复杂联动（旧项目移植）',
  description:
    '旧 yhdr 项目联动模式：ProForm 双向字段填充、fieldProps(form) 条件禁用/必填/清空、valueEnum(datas)、setInitialValues 编辑回填、下载前表单。',
  page,
};
