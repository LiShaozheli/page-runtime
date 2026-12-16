import type { FormSchema } from '../typings';
import type { ColDef, GridOptions, GridReadyEvent } from 'ag-grid-community';
import type { AgGridReactProps } from 'ag-grid-react';
import type { ButtonProps, PopconfirmProps, SelectProps } from 'antd';
import type { CSSProperties, ReactNode } from 'react';
import type { BatchHandlingType } from '../BatchHandling/index';
import type { EffectButtonProps } from '../EffectButton/typing';
import type { ModalButtonType } from '../ModalButton/typing';
import type { contentType, OperationType } from '../Operation';
import type { requestType } from '../QuickRequest';
import type { ParentPropsType } from '../ReportPage/typing';
import type { FormatType, ValueFormatterType } from './utils';

export type pageSizeType = 10 | 20 | 50 | 100 | 5000 | 1000000;

export type ColumnType = {
  title?: string;
  dataIndex?: string;
  valueEnum?: Record<string, any>;
  align?: 'left' | 'right' | 'center';
  render?: (
    value: any,
    option: {
      data: Record<string, any>;
      formatValue: string;
      record: Record<string, any>;
      gridRef: AgGridReactProps;
      onFinish: (val?: any) => any;
      datas: any[];
      valueFormatter: ValueFormatterType;
    },
  ) => ReactNode;
  content?: contentType[];
  children?: ColumnType[];
  format?: FormatType;
  valueType?: 'date' | 'select' | 'number';
  /** 用于异步请求 valueEnum，适用与label与value不同，且数据量较少的情况 */
  request?: requestType<SelectProps['options']>;
  /** 用于异步请求 select 组件内部的 option，适用与label与value相同，数据量较大时的情况，可优化第一次加载页面的速度 */
  optionRequest?: requestType<SelectProps['options']>;
  /** 用于传递可编辑表格的字段属性 */
  fieldProps?: Record<string, any>;
  /** 是否必填 */
  required?: boolean;
} & (
  | {
      cellRenderer?: 'ModalButton';
      cellRendererParams?: (record: Record<string, any>) => ModalButtonType;
    }
  | {
      cellRenderer?: 'EffectButton';
      cellRendererParams?: (record: Record<string, any>) => EffectButtonProps;
    }
  | {
      cellRenderer?: 'BetaSchemaForm';
      cellRendererParams?: (record: Record<string, any>) => FormSchema;
    }
  | {
      cellRenderer?: 'Button';
      cellRendererParams?: (record: Record<string, any>) => ButtonProps;
    }
  | {
      cellRenderer?: 'Popconfirm';
      cellRendererParams?: (record: Record<string, any>) => PopconfirmProps;
    }
  | {
      cellRenderer?: 'BatchHandling';
      cellRendererParams?: (record: Record<string, any>) => BatchHandlingType;
    }
  | {
      cellRenderer?: 'Operation';
      cellRendererParams?: (record: Record<string, any>) => OperationType;
    }
) &
  Omit<ColDef, 'headerName' | 'field' | 'cellRenderer' | 'cellRendererParams'>;

export type detailCellRendererParams = {
  detailGridOptions?: {
    columns?: ColumnType[];
    defaultColDef?: ColDef;
    selectTable?: boolean;
  } & Record<string, any>;
  /** 回调函数，可通过参数来设置嵌套表格的数据 */
  getDetailRowData?: (params: {
    /** 回调函数，用来设置嵌套表格的数据 */
    successCallback: (data: Record<string, any>[]) => void;
    /** 父级表格的该行的数据 */
    data: Record<string, any>;
  }) => void;
} & Record<string, any>;

export type AgTableProps = {
  columns: ColumnType[];
  rowData?: Record<string, any>[];
  onGridReady?: (event: GridReadyEvent) => void;
  gridOptions?: GridOptions;
  defaultColDef?: ColDef;
  /** 是否为选择表格 */
  selectTable?: boolean;
  paginationParams?: {
    page: number;
    pageSize: pageSizeType;
  };
  pageChanged?: (cur: number, size: pageSizeType) => void;
  noTop?: boolean;
  tableHeight?: string | number;
  refreshView?: boolean;
  tableStyleProps?: CSSProperties;
  pageSizeOption?: string[];
  loading?: boolean;
  totalCount?: number;
  onFinish: (val?: any) => any | Promise<any>;
  fetchData?: () => any;
  /** 是否分页，默认为 true, 若为 false 则不分页，为 inTable 时开启前端分页 */
  pagination?: boolean | 'inTable';
  detailCellRendererParams?: detailCellRendererParams;
  onCellChangeRequest?: requestType;
  parentProps?: ParentPropsType;
  polling?: { data?: any; cancel: () => void; run: () => void };
  datas?: any[];
  className?: string;
} & Omit<
  GridOptions,
  | 'pagination'
  | 'rowData'
  | 'gridOptions'
  | 'defaultColDef'
  | 'paginationParams'
  | 'isFlex'
  | 'pageSizeOption'
  | 'refreshView'
  | 'onGridReady'
  | 'detailCellRendererParams'
>;
