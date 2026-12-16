import { formatNumber } from '../../../utils/format';
import type { ColDef } from 'ag-grid-community';
import 'ag-grid-community/dist/styles/ag-grid.min.css';
import 'ag-grid-community/dist/styles/ag-theme-alpine.min.css';
import type { AgGridReactProps } from 'ag-grid-react';
import type { SelectProps } from 'antd';
import dayjs from 'dayjs';
import { indexOf, isEmpty, isFunction, isObject } from 'lodash-es';
import { quickRquest } from '../QuickRequest';
import AgDatePickerEditor from './ag-date-picker-editor';
import AgNumberEditor from './ag-number-editor';
import AgSelectEditor from './ag-select-editor';
import type { ColumnType } from './typing';

export type ValueFormatterType = (
  value: string | number,
  format?: FormatType,
  valueEnum?: Record<string, any>,
) => string;

type FormatConfigBase = {
  decimalPlaces: number | null;
  groupSeparator?: string;
  suffix?: string;
  multiplier?: number;
  prefix?: string;
};

const formatConfigs = {
  N: {
    groupSeparator: '',
    decimalSeparator: '.',
  },
  N2: {
    decimalPlaces: 2,
    groupSeparator: '',
    decimalSeparator: '.',
  },
  N4: {
    decimalPlaces: 4,
    groupSeparator: '',
    decimalSeparator: '.',
  },
  N6: {
    decimalPlaces: 6,
    groupSeparator: '',
    decimalSeparator: '.',
  },
  'N2%': {
    decimalPlaces: 2,
    groupSeparator: '',
    suffix: '%',
    decimalSeparator: '.',
  },
  'N%100': {
    decimalPlaces: null,
    decimalSeparator: '.',
    groupSeparator: '',
    suffix: '%',
    multiplier: 100,
  },
  'N2%100': {
    decimalPlaces: 2,
    groupSeparator: '',
    decimalSeparator: '.',
    suffix: '%',
    multiplier: 100,
  },
  'N4%': {
    decimalPlaces: 4,
    groupSeparator: '',
    decimalSeparator: '.',
    suffix: '%',
  },
  'N4%100': {
    decimalPlaces: 4,
    groupSeparator: '',
    decimalSeparator: '.',
    suffix: '%',
    multiplier: 100,
  },
  'N6%': {
    decimalPlaces: 6,
    groupSeparator: '',
    decimalSeparator: '.',
    suffix: '%',
  },
  'N6%100': {
    decimalPlaces: 6,
    groupSeparator: '',
    decimalSeparator: '.',
    suffix: '%',
    multiplier: 100,
  },
  'N2￥': { decimalPlaces: 2, prefix: '￥', decimalSeparator: '.' },
  'N4￥': { decimalPlaces: 4, prefix: '￥', decimalSeparator: '.' },
  'N6￥': { decimalPlaces: 6, prefix: '￥', decimalSeparator: '.' },
  NK2CNY: {
    decimalPlaces: 2,
    prefix: 'CNY ',
    groupSeparator: ',',
    decimalSeparator: '.',
    groupSize: 3,
  },
  NK4CNY: {
    decimalPlaces: 4,
    prefix: 'CNY ',
    groupSeparator: ',',
    decimalSeparator: '.',
    groupSize: 3,
  },
  NK6CNY: {
    decimalPlaces: 6,
    prefix: 'CNY ',
    groupSeparator: ',',
    decimalSeparator: '.',
    groupSize: 3,
  },
  NK2: { decimalPlaces: 2 },
  NK4: { decimalPlaces: 4 },
  NK6: { decimalPlaces: 6 },
};

export type FormatType =
  | keyof typeof formatConfigs
  | 'date'
  | 'time'
  | 'dateTime';
export const valueFormatter: ValueFormatterType = (
  value,
  format,
  valueEnum,
) => {
  if (!format && (!valueEnum || (!isObject(valueEnum) && isEmpty(valueEnum))))
    return value;

  if (valueEnum && !isEmpty(valueEnum)) {
    return valueEnum?.[value] ?? value;
  }

  if (format === 'date') {
    return value
      ? dayjs(value).isValid()
        ? dayjs(value).format('YYYY-MM-DD')
        : ''
      : null;
  }

  if (format === 'time') {
    return value
      ? dayjs(value).isValid()
        ? dayjs(value).format('HH:mm:ss')
        : ''
      : null;
  }

  if (format === 'dateTime') {
    return value
      ? dayjs(value).isValid()
        ? dayjs(value).format('YYYY-MM-DD HH:mm:ss')
        : ''
      : null;
  }

  if (format in formatConfigs) {
    const { decimalPlaces, multiplier, ...config } = formatConfigs[
      format
    ] as FormatConfigBase;
    return formatNumber(
      value,
      decimalPlaces,
      isEmpty(config) ? undefined : config,
      multiplier,
    );
  }
  return value ?? ''; // 替代直接返回value，避免undefined/null导致后续错误
};

const cellEditorMap = {
  date: AgDatePickerEditor,
  select: AgSelectEditor,
  number: AgNumberEditor,
};

const selectColumn = {
  checkboxSelection: true,
  headerCheckboxSelection: true,
  suppressColumnsToolPanel: true,
  pinned: 'left',
  lockPosition: true,
  minWidth: 52,
  maxWidth: 52,
};

export const handleColumns: (
  cols: ColumnType[],
  param: {
    defaultColDef: ColDef;
    gridRef: AgGridReactProps;
    onFinish: (val?: any) => any;
    datas: any[];
  },
  select?: boolean,
) => Promise<ColDef[]> = async (cols, param, select = false) => {
  if (select && indexOf(cols, selectColumn) < 0) {
    cols.unshift(selectColumn);
  }
  const { gridRef, defaultColDef, onFinish, datas } = param;

  return Promise.all(
    cols
      ?.filter((item) => item)
      ?.map(async (item) => {
        let childrenCols = [];
        let options: SelectProps['options'];
        let asyncValueEnum = {};

        const {
          title,
          dataIndex,
          align,
          format,
          valueEnum,
          render,
          content,
          editable,
          valueType,
          request,
          children,
          ...columnsProps
        } = item;

        if (children) {
          childrenCols = await handleColumns(children, param, select);
        }
        if (item.request) {
          options = await quickRquest(item.request);
          asyncValueEnum = Object.fromEntries(
            options.map((curr) => [curr.value, curr.label]),
          );
        }

        return {
          headerName: title,
          field: dataIndex,
          editable,
          cellStyle: isFunction(defaultColDef?.cellStyle)
            ? (params) => {
                return {
                  textAlign: align,
                  ...(typeof defaultColDef.cellStyle === 'function'
                    ? defaultColDef.cellStyle(params)
                    : defaultColDef.cellStyle || {}),
                };
              }
            : {
                textAlign: align,
                ...(defaultColDef?.cellStyle || {}),
              },
          ...(render
            ? {
                cellRenderer: 'ReactNode',
                cellRendererParams: (record) => ({
                  ReactNode: render(record.value, {
                    data: record.data,
                    formatValue: valueFormatter(
                      record.value,
                      format,
                      valueEnum || asyncValueEnum,
                    ),
                    record,
                    gridRef,
                    onFinish,
                    datas,
                    valueFormatter,
                  }),
                }),
              }
            : {}),
          ...(content
            ? {
                cellRenderer: 'Operation',
                cellRendererParams: (record) => ({
                  record,
                  content,
                  datas,
                }),
              }
            : {}),
          valueFormatter: (record) =>
            valueFormatter(record.value, format, valueEnum || asyncValueEnum),
          filter: true,
          filterParams: {
            valueFormatter:
              item.valueFormatter ||
              ((record) =>
                valueFormatter(
                  record.value,
                  format,
                  valueEnum || asyncValueEnum,
                )),
          },
          enableRowGroup: true,
          // @ts-ignore
          filterValueGetter: (params) => params.data[dataIndex],
          sortable: true,
          comparator: (valueA, valueB) => {
            const numA = Number(valueA);
            const numB = Number(valueB);
            if (isNaN(numA) || isNaN(numB)) {
              return valueA > valueB ? 1 : -1;
            }
            return numA - numB;
          },
          cellClassRules: {
            'ag-cell-editable': (params) => {
              const editableValue = isFunction(editable)
                ? (params) => {
                    // 直接使用params对象，确保包含column属性
                    return editable({
                      ...params,
                      column: params.column || { colId: '' },
                    });
                  }
                : editable ?? defaultColDef?.editable;
              return typeof editableValue === 'boolean' ? editableValue : false;
            },
            ...(item.cellClassRules || {}),
          },
          ...(valueType
            ? {
                cellEditor: cellEditorMap[valueType],
                cellEditorParams: {
                  controlProps: {
                    optionRequest: item.optionRequest,
                    options:
                      options ||
                      (valueEnum &&
                        Object.keys(valueEnum).map((key) => ({
                          value: key,
                          label: valueEnum[key],
                        }))),
                    ...item.fieldProps,
                  },
                  ...item.cellEditorParams,
                },
              }
            : {}),
          ...columnsProps,
          ...(item?.children ? { children: childrenCols } : {}),
        };
      }),
  );
};
