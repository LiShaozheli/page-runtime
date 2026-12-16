import { LoadingOutlined } from '@ant-design/icons';
import { BetaSchemaForm } from '@ant-design/pro-components';
import 'ag-grid-community/dist/styles/ag-grid.min.css';
import 'ag-grid-community/dist/styles/ag-theme-balham.min.css';
import type { AgGridReactProps } from 'ag-grid-react';
import { AgGridReact } from 'ag-grid-react';
import { useEventListener } from 'ahooks';
import {
  Affix,
  Button,
  message,
  Pagination,
  Popconfirm,
  Row,
  Spin,
} from 'antd';
import BigNumber from 'bignumber.js';
import classnames from 'classnames';
import { debounce } from 'lodash-es';
import type { FC, ReactNode as RNode } from 'react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ModalButton, quickRquest } from '..';
import BatchHandling from '../BatchHandling';
import { Operation } from '../Operation';
import styles from './index.module.less';
import type { AgTableProps } from './typing';
import { handleColumns } from './utils';

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100, 5000, 1000000];

const otherHeight = 280;

const agGridTheme = {
  light: 'ag-theme-balham',
  dark: 'ag-theme-balham-dark',
};

const ReactNode = (props: { ReactNode: RNode }) => <>{props.ReactNode}</>;

const localeText = {
  // 过滤
  selectAll: '（选择全部）',
  searchOoo: '请输入...',
  blanks: '（空白）',
  // 菜单
  pinColumn: '固定列',
  pinLeft: '固定在左侧',
  pinRight: '固定在右侧',
  noPin: '不固定',
  autosizeThiscolumn: '此列自适应',
  autosizeAllColumns: '所有列自适应',
  resetColumns: '重置列',
  expandAll: '展开所有行',
  collapseAll: '收起所有行',
  copy: '复制',
  copyWithHeaders: '复制（包含表头）',
  copyWithGroupHeaders: '复制（包含分组表头）',
  cut: '剪切',
  paste: '粘贴',
  export: '导出',
  csvExport: '导出为 CSV',
  excelExport: '导出为 Excel',
  // 列工具面板
  rowGroupColumnsEmptyMessage: '拖拽到此处以设置分组',
  // 其他
  noRowsToShow: '暂无数据',
  loadingOoo: '加载中',
  loadingError: '错误',
  groupBy: '分组',
  ungroupBy: '取消分组',
  // 过滤器
  equals: '等于',
  notEqual: '不等于',
  lessThan: '小于',
  lessThanOrEqual: '小于等于',
  greaterThan: '大于',
  greaterThanOrEqual: '大于等于',
  inRange: '在范围内',
  blank: '空白',
  notBlank: '非空白',
};

const frameworkComponents = {
  Popconfirm,
  Button,
  ModalButton,
  BetaSchemaForm,
  ReactNode,
  Operation,
  BatchHandling,
};

const antIcon = <LoadingOutlined style={{ fontSize: 24 }} spin />;

const AgTable: FC<AgTableProps> = memo((props) => {
  const {
    columns: columnDefs,
    rowData = [],
    onGridReady,
    gridOptions,
    defaultColDef,
    pagination = true,
    paginationParams = {
      page: 1,
      pageSize: 20,
    },
    pageChanged,
    noTop,
    tableHeight,
    tableStyleProps,
    pageSizeOption = PAGE_SIZE_OPTIONS,
    loading,
    totalCount,
    onFinish,
    context,
    selectTable,
    detailCellRendererParams = {},
    onCellChangeRequest,
    parentProps,
    fetchData,
    polling,
    datas,
    className,
    ...rest
  } = props;

  const gridRef = useRef<AgGridReactProps>();
  const boxRef = useRef<HTMLDivElement>(null);

  const [total, setTotal] = useState(totalCount);
  const [paginationObj, setPaginationObj] = useState(paginationParams);
  const [detailColumn, setDetailColumn] = useState([]);

  const getColumn = async () => {
    try {
      const columns = await handleColumns(
        columnDefs,
        {
          defaultColDef,
          gridRef: gridRef.current,
          onFinish,
          datas,
        },
        selectTable,
      );

      // 确保先清除旧列再设置新列
      if (gridRef.current?.api) {
        gridRef.current.api.setColumnDefs(columns);
      }
    } catch (error) {
      console.error('Failed to load columns:', error);
      message.error('加载列配置失败');
    }
  };

  useEffect(() => {
    if (columnDefs && gridRef.current?.api) {
      getColumn();
    }
  }, [columnDefs, gridRef.current, datas]);

  const getDetailColumn = async () => {
    try {
      const { detailGridOptions = {} } = detailCellRendererParams;
      const columns = await handleColumns(
        detailGridOptions?.column || [],
        {
          defaultColDef,
          gridRef: gridRef.current,
          onFinish,
          datas,
        },
        detailGridOptions?.selectTable,
      );
      setDetailColumn(columns);
    } catch (error) {
      console.error('Failed to load detail columns:', error);
      message.error('加载明细列配置失败');
    }
  };

  useEffect(() => {
    if (detailCellRendererParams?.detailGridOptions?.column) {
      getDetailColumn();
      // 当主列表列变化时触发子表格列更新
      // const timer = setTimeout(() => {
      //   autoSizeColumns({
      //     api: gridRef.current?.api,
      //     columnApi: gridRef.current?.columnApi,
      //   });
      //   console.log('执行列宽调整200');
      // }, 200);
      // return () => clearTimeout(timer);
    }
  }, [detailCellRendererParams?.detailGridOptions?.column]);

  useEffect(() => {
    if (!pagination) {
      gridRef.current?.api?.paginationSetPageSize(rowData?.length || 1000000);
    }

    if (pagination === 'inTable') {
      setTotal(rowData?.length);
      gridRef.current?.api?.paginationGoToPage(paginationParams?.page);
      gridRef.current?.api?.paginationSetPageSize(paginationParams?.pageSize);
    } else {
      setTotal(totalCount);
      setPaginationObj(paginationParams);
      gridRef.current?.api?.paginationSetPageSize(paginationParams.pageSize);
    }

    // 数据更新后延迟执行列宽调整
    const timer = setTimeout(() => {
      autoSizeColumns({
        api: gridRef.current?.api,
        columnApi: gridRef.current?.columnApi,
      });
    }, 500);

    return () => clearTimeout(timer);
  }, [rowData, totalCount, gridRef.current, paginationParams, pagination]);

  const handleResize = (params) => {
    const container = boxRef.current;
    if (!gridRef.current?.api) return;

    // 强制重置布局
    Promise.resolve().then(() => {
      // 强制更新容器高度
      if (container) {
        if (tableHeight) {
          container.style.height = `${tableHeight || 230}px`;
        } else {
          container.style.height = `calc(100vh - ${
            container.offsetTop + otherHeight
          }px)`;
        }
      }
    });
  };

  useEventListener('resize', handleResize);

  // 添加防抖函数
  const debouncedAutoSize = useRef(
    debounce((params) => {
      autoSizeColumns(params);
    }, 80),
  ).current;

  const autoSizeColumns = useCallback((params) => {
    if (!params?.api) return;

    handleResize(params);
    // 取消之前的防抖调用
    debouncedAutoSize.cancel();

    // 先根据内容调整列宽
    params.columnApi.autoSizeAllColumns();

    // 添加微任务延迟执行占满宽度计算
    Promise.resolve().then(() => {
      const containerWidth = boxRef.current?.clientWidth || 0;
      const totalColumnWidth = params.columnApi
        .getColumnState()
        .reduce((sum, col) => sum + col.width, 0);

      if (containerWidth > 0 && totalColumnWidth < containerWidth) {
        params.api.sizeColumnsToFit();
      }
    });
  }, []);

  const getMainMenuItems = useCallback((params) => {
    const finalMenuItem = [];
    const itemsToExclude = ['rowGroup'];
    params.defaultItems.forEach((item) => {
      if (
        itemsToExclude.indexOf(item) < 0 ||
        params.column.colDef.enableRowGroup
      ) {
        finalMenuItem.push(item);
      }
    });
    return finalMenuItem;
  }, []);

  const setPage = (cur, size) => {
    if (!gridRef.current?.api) {
      console.error('Grid API not available');
      return;
    }

    if (pagination === 'inTable') {
      setPaginationObj({
        page: cur,
        pageSize: size,
      });
      gridRef.current.api.paginationGoToPage(cur);
      gridRef.current.api.paginationSetPageSize(size);
      return;
    }
    pageChanged(cur, size);
  };

  const aggFuncs = useMemo(
    () => ({
      sum: (params) => {
        let sum = 0;
        params.values.forEach((value) => {
          sum = new BigNumber(sum).plus(value || 0).toNumber();
        });
        return sum;
      },
    }),
    [],
  );

  const getDefaultColDef = useMemo(
    () => ({
      initialWidth: 108,
      minWidth: 50,
      maxWidth: 500, // 添加最大宽度限制
      resizable: true,
      sortable: true,
      flex: 1, // 添加flex属性实现自动扩展
      cellStyle: {
        lineHeight: '28px',
        whiteSpace: 'nowrap', // 防止内容换行
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
      ...defaultColDef,
    }),
    [defaultColDef],
  );

  const contexts = useMemo(
    () => ({
      rowData,
      onFinish,
      parentProps,
      gridRef: gridRef.current,
      polling,
      ...context,
    }),
    [rowData, onFinish, context, parentProps, gridRef.current, polling],
  );

  const sideBar = useMemo(
    () => ({
      toolPanels: [
        {
          id: 'columns',
          labelDefault: '列设置',
          labelKey: 'columns',
          iconKey: 'columns',
          toolPanel: 'agColumnsToolPanel',
          toolPanelParams: {
            suppressRowGroups: true,
            suppressValues: true,
            suppressPivots: true,
            suppressPivotMode: true,
          },
        },
      ],
    }),
    [],
  );

  const tableStyle = useMemo(
    () => ({
      width: '100%',
      // 使用最小高度作为后备方案并修复动态计算
      minHeight: tableHeight || 230,
      height: `calc(100vh - ${boxRef.current?.offsetTop + otherHeight}px)`,
      transition: 'height 0.3s ease-in-out',
      ...tableStyleProps,
    }),
    [tableHeight, tableStyleProps],
  );

  const onCellEditingStopped = useCallback((e) => {
    e.node.setData(e.data);
    // 编辑完成后重新调整列宽
    setTimeout(() => {
      autoSizeColumns({
        api: gridRef.current?.api,
        columnApi: gridRef.current?.columnApi,
      });
    }, 100);
  }, []);

  const onCellEditRequest = useCallback(
    async (event) => {
      const { data, newValue, oldValue } = event;
      const { field, required, headerName } = event.colDef;
      if (
        required &&
        (newValue === undefined || newValue === null || newValue === '')
      ) {
        message.error(`${headerName}必填`);
        return;
      }
      if (
        !onCellChangeRequest ||
        oldValue === newValue ||
        (oldValue == null && newValue == null)
      )
        return;

      try {
        const { error } = await quickRquest(onCellChangeRequest, undefined, {
          data,
          field,
          newValue,
          event,
          gridRef: gridRef.current,
        });

        if (error) {
          console.error('Cell edit request failed:', error);
          message.error(`更新失败: ${headerName}`);
          return;
        }

        if (fetchData) {
          await fetchData();
        }
      } catch (err) {
        console.error('Unexpected error during cell edit:', err);
        message.error(`系统错误: ${headerName}`);
      }
    },
    [rowData, fetchData],
  );

  const detailCellRenderer = useMemo(() => {
    const { detailGridOptions = {} } = detailCellRendererParams;
    return {
      ...detailCellRendererParams,
      detailGridOptions: {
        headerHeight: 32,
        rowHeight: 30,
        localeText,
        detailRowHeight: 240,
        defaultColDef: {
          flex: 1, // 保持flex属性一致
          minWidth: 50,
          maxWidth: 500,
          resizable: true,
          sortable: true,
          cellStyle: {
            lineHeight: '28px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          },
        },
        ...detailGridOptions,
        columnDefs: detailColumn,
        components: frameworkComponents,
      },
    };
  }, [detailCellRendererParams, detailColumn]);

  useEffect(() => {
    return () => {
      // 清理防抖函数
      debouncedAutoSize.cancel();
    };
  }, []);

  const render = () => (
    <Spin indicator={antIcon} spinning={loading}>
      <div
        className={classnames(agGridTheme.light, styles['ag-grid'], className)}
        style={tableStyle}
        ref={boxRef}
      >
        <AgGridReact
          ref={gridRef as any}
          suppressPaginationPanel={true}
          pagination={true}
          rowData={rowData}
          headerHeight={32}
          rowHeight={30}
          onGridReady={onGridReady}
          onFirstDataRendered={autoSizeColumns}
          onRowDataChanged={autoSizeColumns}
          onRowDataUpdated={autoSizeColumns}
          onBodyScrollEnd={autoSizeColumns}
          localeText={localeText}
          multiSortKey="ctrl"
          context={contexts}
          defaultColDef={getDefaultColDef}
          enterMovesDown
          enterMovesDownAfterEdit
          animateRows
          gridOptions={gridOptions}
          maintainColumnOrder
          allowDragFromColumnsToolPanel
          getMainMenuItems={getMainMenuItems}
          aggFuncs={aggFuncs}
          sideBar={sideBar}
          suppressRowClickSelection
          rowSelection="multiple"
          onCellEditingStopped={onCellEditingStopped}
          detailCellRendererParams={detailCellRenderer}
          onCellEditRequest={onCellEditRequest}
          components={frameworkComponents}
          {...rest}
        />
      </div>
      {pagination ? (
        <Row
          justify="end"
          style={{
            padding: '15px 0',
          }}
        >
          <Pagination
            size="small"
            showSizeChanger
            showQuickJumper
            showTotal={(totals, range) =>
              `${range[0]}-${range[1]} 共 ${totals} 项`
            }
            current={paginationObj.page + 1}
            pageSize={paginationObj.pageSize}
            total={total}
            pageSizeOptions={pageSizeOption}
            onChange={(cur, size) => {
              if (size !== paginationObj.pageSize) return;
              setPage(cur - 1, size);
            }}
            onShowSizeChange={(cur, size) => setPage(0, size)}
          />
        </Row>
      ) : null}
    </Spin>
  );

  return noTop ? render() : <Affix>{render()}</Affix>;
});

export default AgTable;
