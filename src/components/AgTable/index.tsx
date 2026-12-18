import { Pagination, Space, Spin, Typography } from 'antd';
import { BetaSchemaForm } from '@ant-design/pro-components/form';
import type { ColDef, GridApi, GridReadyEvent, ICellRendererParams } from 'ag-grid-community';
import { AllCommunityModule, ModuleRegistry, themeQuartz } from 'ag-grid-community';
import { AgGridReact } from 'ag-grid-react';
import type { FC, ReactNode } from 'react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ActionRenderer } from '../actions/ActionRenderer';
import type { ActionConfig } from '../actions/types';
import { useFeedback } from '../feedback';
import { executeRequest } from '../../runtime/request';
import { DataPathProvider, useOptionalDataLocation } from '../../runtime/dataPool';
import type { AgTableConfig, ColumnConfig } from '../../runtime/pageConfig';
import {
  ActionScopeProvider,
  createActionContext,
  extractRows,
  usePageActions,
  usePageRuntime,
  usePageState,
} from '../../runtime/store';

ModuleRegistry.registerModules([AllCommunityModule]);

type Row = Record<string, unknown>;

/**
 * AgTable：基于 ag-grid 37 的配置式表格。
 * 除 0.3 的 actions / 多表勾选外，兼容旧版 valueEnum、format、request 异步枚举、行内编辑与 BetaSchemaForm 单元格。
 * 勾选状态通过 ActionScope 写入运行时 selectedRowsByTable；首个注册的表格作为工具栏主表。
 */
type OptionEntry = { label: ReactNode; value: unknown };

function normalizeOptions(input: unknown): OptionEntry[] {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input.map((item) => {
      if (item && typeof item === 'object' && 'value' in item) {
        const record = item as { value: unknown; label?: unknown };
        return {
          value: record.value,
          label:
            record.label === undefined || record.label === null
              ? String(record.value ?? '')
              : (record.label as ReactNode),
        };
      }
      return { value: item, label: String(item ?? '') };
    });
  }
  if (input instanceof Map) {
    return Array.from(input.entries()).map(([value, label]) => ({
      value,
      label: label as ReactNode,
    }));
  }
  if (typeof input === 'object') {
    return Object.entries(input as Record<string, unknown>).map(
      ([value, label]) => ({
        value,
        label: label as ReactNode,
      }),
    );
  }
  return [];
}

function lookupEnumLabel(valueEnum: unknown, value: unknown): ReactNode | undefined {
  if (valueEnum === undefined || valueEnum === null) return undefined;
  if (valueEnum instanceof Map) {
    if (valueEnum.has(value)) return valueEnum.get(value) as ReactNode;
    return valueEnum.has(String(value)) ? (valueEnum.get(String(value)) as ReactNode) : undefined;
  }
  if (Array.isArray(valueEnum)) {
    const entry = normalizeOptions(valueEnum).find(
      (option) => option.value === value || String(option.value) === String(value),
    );
    return entry?.label;
  }
  if (typeof valueEnum === 'object') {
    const record = valueEnum as Record<string, unknown>;
    if (value !== undefined && value !== null) {
      const key = String(value);
      if (Object.prototype.hasOwnProperty.call(record, key)) {
        return record[key] as ReactNode;
      }
    }
  }
  return undefined;
}

/** 将原始值按 valueEnum 标签或旧版 format（日期 / 数值 / 百分比 / 货币）格式化为展示文本。 */
function formatCellValue(
  value: unknown,
  format?: string,
  valueEnum?: unknown,
): string {
  const enumLabel = lookupEnumLabel(valueEnum, value);
  if (enumLabel !== undefined) return typeof enumLabel === 'string' ? enumLabel : String(enumLabel ?? '');
  if (value === undefined || value === null || value === '') return '';
  if (format === 'date' || format === 'time' || format === 'dateTime') {
    const date = new Date(value as string | number | Date);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (input: number) => String(input).padStart(2, '0');
    const y = date.getFullYear();
    const m = pad(date.getMonth() + 1);
    const d = pad(date.getDate());
    const hh = pad(date.getHours());
    const mm = pad(date.getMinutes());
    const ss = pad(date.getSeconds());
    if (format === 'date') return `${y}-${m}-${d}`;
    if (format === 'time') return `${hh}:${mm}:${ss}`;
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }
  if (format && /^(N|NK)/.test(format)) {
    const number = Number(value);
    if (Number.isNaN(number)) return String(value);
    const configs: Record<
      string,
      { decimals: number; prefix?: string; suffix?: string; multiply?: number; grouping: boolean }
    > = {
      N: { decimals: 0, grouping: false },
      N2: { decimals: 2, grouping: false },
      N4: { decimals: 4, grouping: false },
      N6: { decimals: 6, grouping: false },
      'N2%': { decimals: 2, suffix: '%', grouping: false },
      'N%100': { decimals: 0, suffix: '%', multiply: 100, grouping: false },
      'N2%100': { decimals: 2, suffix: '%', multiply: 100, grouping: false },
      'N4%100': { decimals: 4, suffix: '%', multiply: 100, grouping: false },
      'N6%100': { decimals: 6, suffix: '%', multiply: 100, grouping: false },
      'N2￥': { decimals: 2, prefix: '￥', grouping: false },
      'N4￥': { decimals: 4, prefix: '￥', grouping: false },
      'N6￥': { decimals: 6, prefix: '￥', grouping: false },
      NK2CNY: { decimals: 2, prefix: 'CNY ', grouping: true },
      NK4CNY: { decimals: 4, prefix: 'CNY ', grouping: true },
      NK6CNY: { decimals: 6, prefix: 'CNY ', grouping: true },
      NK2: { decimals: 2, grouping: true },
      NK4: { decimals: 4, grouping: true },
      NK6: { decimals: 6, grouping: true },
    };
    const config = configs[format];
    if (!config) return String(value);
    const scaled = number * (config.multiply ?? 1);
    const body = new Intl.NumberFormat('zh-CN', {
      minimumFractionDigits: config.decimals,
      maximumFractionDigits: config.decimals,
      useGrouping: config.grouping,
    }).format(scaled);
    return `${config.prefix ?? ''}${body}${config.suffix ?? ''}`;
  }
  return String(value);
}

type ValueCellProps = {
  value?: unknown;
  data?: Row;
  rowIndex?: number;
  render?: ColumnConfig['render'];
  format?: string;
  valueEnum?: unknown;
  datas?: unknown[];
  onFinish?: () => void;
};

function ValueCell({
  value,
  data,
  rowIndex,
  render,
  format,
  valueEnum,
  datas = [],
  onFinish = () => undefined,
}: ValueCellProps) {
  const formatted = formatCellValue(value, format, valueEnum);
  if (render) {
    return (
      <>
        {render(value, {
          record: data ?? {},
          rowIndex: rowIndex ?? 0,
          data: data ?? {},
          formatValue: formatted,
          datas,
          onFinish,
        })}
      </>
    );
  }
  const enumLabel = lookupEnumLabel(valueEnum, value);
  if (enumLabel !== undefined) return <>{enumLabel}</>;
  if (format && formatted) return <>{formatted}</>;
  if (value === undefined || value === null) return null;
  return <>{String(value)}</>;
}

type ActionCellProps = {
  data?: Row;
  actions: ActionConfig[];
  tableKey?: string;
  rowIndex?: number;
  columnIndex?: number;
  rowKeyField?: string;
};

function ActionCell({
  data,
  actions,
  tableKey,
  rowIndex,
  columnIndex = 0,
  rowKeyField = 'id',
}: ActionCellProps) {
  const runtime = usePageRuntime();
  const location = useOptionalDataLocation();
  const basePath = location?.path ?? runtime.path;
  // 行内动作路径带行主键与列/动作下标，保证不同行的 ModalButton 嵌套页在数据树里是不同节点。
  const rowValue = data && rowKeyField ? data[rowKeyField] : undefined;
  const rowSegment = rowValue ?? rowIndex ?? 0;
  return (
    <ActionScopeProvider record={data ?? {}} tableKey={tableKey}>
      <Space size={4} wrap>
        {actions.map((action, index) => (
          <DataPathProvider
            key={`${action.type}-${index}`}
            value={{
              path: `${basePath}/rows[${String(rowSegment)}]/columns[${columnIndex}].actions[${index}]`,
            }}
          >
            <ActionRenderer action={action} />
          </DataPathProvider>
        ))}
      </Space>
    </ActionScopeProvider>
  );
}

type ProFormCellProps = {
  data?: Row;
  params?: ColumnConfig['cellRendererParams'];
  tableKey?: string;
};

/** 旧版 cellRenderer: 'BetaSchemaForm' 单元格；调用方可在 onFinish 内执行请求后调用 ctx.onFinish 刷新。 */
function ProFormCell({ data, params, tableKey }: ProFormCellProps) {
  const runtime = usePageRuntime();
  const listData = usePageState((state) => state.listData);
  const record = data ?? {};
  const refresh = () => runtime.refresh();
  const mapContext = {
    data: record,
    record,
    onFinish: () => {
      void refresh();
    },
    refresh,
    datas: listData,
    ctx: createActionContext(runtime, { record, tableKey }),
    context: {
      onFinish: () => {
        void refresh();
      },
    },
    get gridApi() {
      return runtime.handles.getGridApi(tableKey);
    },
  };
  const config = params?.(mapContext) ?? {};
  const CellForm = BetaSchemaForm as unknown as React.ComponentType<
    Record<string, unknown>
  >;
  return <CellForm {...config} />;
}

function headerText(title: ReactNode, fallback: string): string {
  return typeof title === 'string' || typeof title === 'number'
    ? String(title)
    : fallback;
}

export type AgTableProps = AgTableConfig;

export const AgTable: FC<AgTableProps> = ({
  tableKey: tableKeyProp,
  dataKey,
  columns,
  rowKey = 'id',
  title,
  pagination = true,
  selectable = false,
  height = 400,
  className,
  onCellChangeRequest,
}) => {
  const runtime = usePageRuntime();
  const actions = usePageActions();
  const message = useFeedback();
  const generatedTableKey = useId();
  const tableKey = tableKeyProp ?? generatedTableKey;
  const dataSource = usePageState((state) => state.dataSource);
  const loading = usePageState((state) => state.loading);
  const paginationState = usePageState((state) => state.pagination);
  const totalCount = usePageState((state) => state.totalCount);
  const listData = usePageState((state) => state.listData);
  const [asyncEnums, setAsyncEnums] = useState<Record<string, OptionEntry[]>>({});
  const gridApiRef = useRef<GridApi<Row> | null>(null);

  const rows = useMemo(
    () => extractRows(dataSource, dataKey) as Row[],
    [dataSource, dataKey],
  );

  useEffect(() => {
    // 异步枚举：对列上配置的 request / optionRequest 发起请求，结果合并进 valueEnum 与下拉编辑器。
    const entries = columns
      .map((column) => ({
        key: column.dataIndex,
        request: column.request ?? column.optionRequest,
      }))
      .filter((entry): entry is { key: string; request: NonNullable<typeof entry.request> } =>
        Boolean(entry.request),
      );
    if (!entries.length) return;
    let cancelled = false;
    const load = async () => {
      const updates: Record<string, OptionEntry[]> = {};
      for (const entry of entries) {
        try {
          const result = await executeRequest(
            entry.request,
            createActionContext(runtime, { tableKey }),
            { transport: runtime.transport },
          );
          if (result.ok) {
            updates[entry.key] = normalizeOptions(
              Array.isArray(result.data)
                ? result.data
                : result.data && typeof result.data === 'object' && 'data' in result.data
                  ? (result.data as { data?: unknown }).data
                  : result.data,
            );
          }
        } catch {
          // keep the column without enum labels when its option request fails
        }
      }
      if (!cancelled && Object.keys(updates).length) {
        setAsyncEnums((previous) => ({ ...previous, ...updates }));
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [columns, runtime, tableKey]);

  const columnDefs = useMemo<ColDef<Row>[]>(
    () =>
      columns.map((column, index) => {
        if (column.actions?.length) {
          return {
            colId: `__actions_${index}`,
            headerName: headerText(column.title, '操作'),
            width: column.width ?? Math.max(140, column.actions.length * 76),
            sortable: false,
            filter: false,
            resizable: false,
            cellRenderer: ActionCell,
            cellRendererParams: {
              actions: column.actions,
              tableKey,
              columnIndex: index,
              rowKeyField: rowKey,
            } as unknown as ICellRendererParams<Row>,
          };
        }
        if (column.cellRenderer === 'BetaSchemaForm') {
          return {
            colId: column.dataIndex,
            field: column.dataIndex,
            headerName: headerText(column.title, column.dataIndex),
            width: column.width,
            sortable: false,
            filter: false,
            resizable: false,
            cellRenderer: ProFormCell,
            cellRendererParams: {
              params: column.cellRendererParams,
              tableKey,
            } as unknown as ICellRendererParams<Row>,
          };
        }
        const effectiveEnum = asyncEnums[column.dataIndex] ?? column.valueEnum;
        const enumEntries = normalizeOptions(effectiveEnum);
        const editableValue =
          typeof column.editable === 'function'
            ? (params: { data?: Row; value?: unknown }) =>
                (column.editable as (ctx: { data: Row; value: unknown }) => boolean)({
                  data: params.data ?? {},
                  value: params.value,
                })
            : column.editable;
        const cellEditor =
          column.valueType === 'select'
            ? 'agSelectCellEditor'
            : column.valueType === 'number'
              ? 'agNumberCellEditor'
              : column.valueType === 'date'
                ? 'agDateStringCellEditor'
                : undefined;
        return {
          colId: column.dataIndex,
          field: column.dataIndex,
          headerName: headerText(column.title, column.dataIndex),
          width: column.width,
          sortable:
            column.width !== undefined ||
            column.format !== undefined ||
            Boolean(effectiveEnum),
          resizable: true,
          editable: editableValue,
          cellEditor,
          cellEditorParams:
            column.valueType === 'select' ? { values: enumEntries.map((entry) => entry.value) } : undefined,
          cellStyle: column.align ? { textAlign: column.align } : undefined,
          valueFormatter: (params) =>
            formatCellValue(params.value, column.format, effectiveEnum),
          cellRenderer: ValueCell,
          cellRendererParams: {
            render: column.render,
            format: column.format,
            valueEnum: effectiveEnum,
            datas: listData,
            gridApi: gridApiRef.current,
            onFinish: () => {
              void runtime.refresh();
            },
          } as unknown as ICellRendererParams<Row>,
        };
      }),
    [columns, tableKey, asyncEnums, listData, runtime],
  );

  useEffect(() => {
    return () => {
      runtime.handles.registerTableApi(tableKey, null);
      gridApiRef.current = null;
    };
  }, [runtime, tableKey]);

  useEffect(() => {
    const api = gridApiRef.current;
    if (!api) return;
    api.deselectAll();
    actions.setSelectedRows(tableKey, []);
  }, [actions, rows, tableKey]);

  const onGridReady = (event: GridReadyEvent<Row>) => {
    gridApiRef.current = event.api;
    runtime.handles.registerTableApi(tableKey, event.api);
    if (selectable) actions.setSelectedRows(tableKey, event.api.getSelectedRows());
  };

  const onSelectionChanged = () => {
    const api = gridApiRef.current;
    if (api) actions.setSelectedRows(tableKey, api.getSelectedRows());
  };

  // 行内编辑：readOnlyEdit=true 时 ag-grid 不在本地直接改值，而是交给这里提交并按结果刷新。
  const onCellEditRequest = async (event: {
    data?: Row;
    oldValue?: unknown;
    newValue?: unknown;
    colDef: { field?: string | null; colId?: string };
  }) => {
    const field = event.colDef.field ?? event.colDef.colId ?? '';
    const column = columns.find((item) => item.dataIndex === field);
    if (
      column?.required &&
      (event.newValue === undefined ||
        event.newValue === null ||
        event.newValue === '')
    ) {
      message.error(`${headerText(column.title, field)}必填`);
      return;
    }
    if (
      !onCellChangeRequest ||
      event.oldValue === event.newValue ||
      (event.oldValue == null && event.newValue == null)
    ) {
      return;
    }
    try {
      const result = await executeRequest(
        onCellChangeRequest,
        {
          ...createActionContext(runtime, { tableKey }),
          arg: {
            data: event.data,
            field,
            newValue: event.newValue,
            oldValue: event.oldValue,
          },
        },
        { transport: runtime.transport },
      );
      if (!result.ok) {
        message.error(`更新失败: ${headerText(column?.title, field)}`);
        return;
      }
      await runtime.refresh();
    } catch {
      message.error(`更新失败: ${headerText(column?.title, field)}`);
    }
  };

  return (
    <Spin spinning={loading}>
      <div style={{ width: '100%' }}>
        {title ? (
          <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
            {title}
          </Typography.Text>
        ) : null}
        <div className={className} style={{ width: '100%', height }}>
          <AgGridReact<Row>
            rowData={rows}
            columnDefs={columnDefs}
            theme={themeQuartz}
            animateRows={false}
            getRowId={(params) => {
              const value = params.data?.[rowKey] ?? params.data?.id;
              return value === undefined ? JSON.stringify(params.data) : String(value);
            }}
            rowSelection={
              selectable
                ? {
                    mode: 'multiRow',
                    checkboxes: true,
                    headerCheckbox: true,
                    enableClickSelection: false,
                  }
                : undefined
            }
            onGridReady={onGridReady}
            onSelectionChanged={onSelectionChanged}
            readOnlyEdit={Boolean(onCellChangeRequest)}
            onCellEditRequest={onCellEditRequest as never}
          />
        </div>
        {pagination ? (
          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8 }}>
            <Pagination
              size="small"
              showSizeChanger
              showQuickJumper
              current={paginationState.page + 1}
              pageSize={paginationState.pageSize}
              total={totalCount}
              pageSizeOptions={['10', '20', '50', '100']}
              showTotal={(total) => `共 ${total} 条`}
              onChange={(page, pageSize) => {
                void runtime.changePage(
                  pageSize !== paginationState.pageSize ? 0 : page - 1,
                  pageSize,
                );
              }}
            />
          </div>
        ) : null}
      </div>
    </Spin>
  );
};
