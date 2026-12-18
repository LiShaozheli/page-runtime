import { Pagination, Space, Spin, Typography } from 'antd';
import { BetaSchemaForm } from '@ant-design/pro-components/form';
import type { ColDef, GridApi, GridReadyEvent, ICellRendererParams } from 'ag-grid-community';
import { AllCommunityModule, ModuleRegistry, themeQuartz } from 'ag-grid-community';
import { AgGridReact } from 'ag-grid-react';
import type { FC, ReactNode } from 'react';
import { useEffect, useId, useMemo, useRef } from 'react';
import { ActionRenderer } from '../actions/ActionRenderer';
import type { ActionConfig } from '../actions/types';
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

type ValueCellProps = {
  value?: unknown;
  data?: Row;
  rowIndex?: number;
  render?: ColumnConfig['render'];
};

function ValueCell({ value, data, rowIndex, render }: ValueCellProps) {
  if (render) {
    return <>{render(value, { record: data ?? {}, rowIndex: rowIndex ?? 0 })}</>;
  }
  if (value === undefined || value === null) return null;
  return <>{String(value)}</>;
}

type ActionCellProps = {
  data?: Row;
  actions: ActionConfig[];
  tableKey?: string;
};

function ActionCell({ data, actions, tableKey }: ActionCellProps) {
  return (
    <ActionScopeProvider record={data ?? {}} tableKey={tableKey}>
      <Space size={4} wrap>
        {actions.map((action, index) => (
          <ActionRenderer key={`${action.type}-${index}`} action={action} />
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
}) => {
  const runtime = usePageRuntime();
  const actions = usePageActions();
  const generatedTableKey = useId();
  const tableKey = tableKeyProp ?? generatedTableKey;
  const dataSource = usePageState((state) => state.dataSource);
  const loading = usePageState((state) => state.loading);
  const paginationState = usePageState((state) => state.pagination);
  const totalCount = usePageState((state) => state.totalCount);
  const gridApiRef = useRef<GridApi<Row> | null>(null);

  const rows = useMemo(
    () => extractRows(dataSource, dataKey) as Row[],
    [dataSource, dataKey],
  );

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
        return {
          colId: column.dataIndex,
          field: column.dataIndex,
          headerName: headerText(column.title, column.dataIndex),
          width: column.width,
          sortable: column.width !== undefined,
          resizable: true,
          cellStyle: column.align ? { textAlign: column.align } : undefined,
          cellRenderer: ValueCell,
          cellRendererParams: {
            render: column.render,
          } as unknown as ICellRendererParams<Row>,
        };
      }),
    [columns, tableKey],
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
            suppressRowClickSelection
            onGridReady={onGridReady}
            onSelectionChanged={onSelectionChanged}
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
