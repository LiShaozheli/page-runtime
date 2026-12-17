import { ProDescriptions } from '@ant-design/pro-components';
import type { ProFormInstance } from '@ant-design/pro-components';
import type { GridApi } from 'ag-grid-community';
import { useRequest } from 'ahooks';
import { Divider, message } from 'antd';
import {
  find,
  findIndex,
  isArray,
  isEmpty,
  isEqual,
  isFunction,
  isNumber,
  isString,
  omit,
} from 'lodash-es';
import {
  Fragment,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { GridLayout, NewCollapse, RowComponents } from '..';
import AgTable from '../AgTable';
import { quickRquest } from '../QuickRequest';
import type { SearchFormPorps } from '../searchForm';
import SearchForm from '../searchForm';
import UploadButton from '../UploadButton';
import type { pageRefType, PageType, TableType } from './typing';
import { usePageStore, usePageStoreActions } from '../StoreContext';

export const PAGE_SIZE = 20;

const Report = forwardRef<pageRefType, { pageData: PageType }>((props, ref) => {
  const { pageData } = props;
  const searchFormRef = useRef<ProFormInstance>();
  const {
    dataSource: defaultData,
    name: pageName,
    request,
    content,
    pollingrequest,
    parentProps,
    requestList,
  } = pageData;

  const [messageApi, contextHolder] = message.useMessage();

  let form: SearchFormPorps = null;
  let table: TableType = null;

  content?.forEach((item) => {
    if (item?.type === 'form') form = item;
    if (item?.type === 'table') table = item;
  });

  const {
    defaultPageSize = PAGE_SIZE,
    dataIndex: tableDataIndex,
    pagination = true,
  } = table || {};
  const pageState = usePageStore((state) => state);
  const actions = usePageStoreActions();
  const { setDataSource, setDatas, setLoading, setTotalCount, setGridApi } =
    actions;
  const setPaginationParams = actions.setPagination;
  const setSearchFormData = actions.setSearchFormData;
  const dataSource =
    pageState.dataSource !== undefined ? pageState.dataSource : defaultData;
  const { datas, totalCount, loading, gridApi, searchFormData } = pageState;
  const paginationParams = useMemo(
    () =>
      pageState.paginationParams ?? {
        page: 0,
        pageSize: defaultPageSize,
      },
    [pageState.paginationParams, defaultPageSize],
  );
  const [customerCols, setCustomerCols] = useState([]);
  const [voidFormdatas, setVoidFormdata] = useState({});
  const gridColApi = useRef();
  const gridLayoutApi = useRef<pageRefType[]>();
  const usePagination = table && pagination === true;

  useEffect(() => {
    if (pageState.dataSource === undefined && defaultData !== undefined) {
      actions.setDataSource(defaultData);
    }
  }, [actions, defaultData, pageState.dataSource]);

  const polling = useRequest(
    () =>
      pollingrequest?.request
        ? quickRquest(pollingrequest.request, undefined, { parentProps })
        : Promise.resolve(undefined),
    { ...(pollingrequest || {}), ready: Boolean(pollingrequest?.request) },
  );

  const fetchDataList = async () => {
    if (!requestList) return;
    try {
      const requestListData = await Promise.all(
        requestList.map((item) =>
          quickRquest(item, undefined, { parentProps, searchFormRef }),
        ),
      );
      setDatas(requestListData);
    } catch (error) {
      messageApi.error('请求列表数据失败');
    }
  };

  useEffect(() => {
    fetchDataList();
  }, []);

  const onFinish = async () => {
    setLoading(true);
    setPaginationParams((data) => ({
      ...(data || { page: 0, pageSize: defaultPageSize }),
      page: 0,
    }));
  };

  useEffect(() => {
    if (polling?.data) {
      try {
        pollingrequest?.onChange?.({
          data: polling.data,
          run: polling.run,
          cancel: polling.cancel,
          setDataSource,
          setLoading,
          gridLayoutApi,
          parentProps,
          message: messageApi,
          onFinish,
        });
      } catch (error) {
        messageApi.error('轮询回调异常');
      }
    }
  }, [polling.data]);

  useEffect(() => {
    return () => {
      if (polling.cancel) polling.cancel();
    };
  }, [pollingrequest]);

  const fetchData = async () => {
    if (!request) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const formData = searchFormRef?.current?.getFieldsFormatValue() || {};

    if (!isEqual(formData, searchFormData)) {
      setSearchFormData(formData);
    }

    const requestData = usePagination
      ? { ...paginationParams, ...formData }
      : formData;

    const { data, error } = await quickRquest(request, requestData, {
      parentProps,
      formData,
      paginationParams,
    });

    if (error) {
      setLoading(false);
      return;
    }

    setDataSource(data?.page ?? data?.content ?? data ?? []);
    setTotalCount(
      (isNumber(data?.totalCount) ? data.totalCount : 0) ||
        (isNumber(data?.totalElements) ? data?.totalElements : 0),
    );
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [paginationParams, request, searchFormRef]);

  useImperativeHandle(ref, () => ({
    setFormData: searchFormRef?.current?.setFieldsValue,
    fetchData,
    fetchDataList,
    setCustomerCols,
    searchFormData,
    dataSource,
    formRef: searchFormRef,
    gridApi,
    gridColApi,
    polling,
  }));

  useEffect(() => {
    const voidFormdata = {};
    form?.columns?.forEach((item) => {
      if (isString(item.dataIndex)) voidFormdata[item.dataIndex] = null;
    });
    setVoidFormdata(voidFormdata);
  }, [form]);

  const setCusCols = async (cols) => {
    const cusCols = table?.columns
      ?.sort((a, b) => {
        const aIndex = findIndex(
          cols,
          (item: any) => item.colId === a.dataIndex,
        );
        const bIndex = findIndex(
          cols,
          (item: any) => item.colId === b.dataIndex,
        );
        return aIndex - bIndex;
      })
      .map((col) => ({
        hide: false,
        pinned: false,
        ...col,
        ...omit(
          find(cols, (item) => item.colId === col.dataIndex),
          'colId',
        ),
      }));
    setCustomerCols(cusCols);
  };

  useEffect(() => {
    setCustomerCols(table?.columns);
  }, [pageName]);

  const pageChanged = (current, pageSize) => {
    const clampedPage = Math.max(0, current); // 转换为0-based索引
    setPaginationParams({ page: clampedPage, pageSize });
  };

  const onGridReady = useCallback((e) => {
    gridColApi.current = e.columnApi;
    setGridApi(e.api);
  }, []);

  const getDataSorce = useMemo(
    () =>
      isArray(dataSource?.[tableDataIndex] || dataSource)
        ? dataSource?.[tableDataIndex] || dataSource
        : [],
    [dataSource],
  );

  const onReset = () => {
    setLoading(true);
    setPaginationParams({ page: 0, pageSize: defaultPageSize });
    fetchData();
  };

  const getPolling = useMemo(
    () => ({ data: polling.data, run: polling.run, cancel: polling.cancel }),
    [polling.data],
  );

  useEffect(() => {
    actions.setPolling(getPolling);
  }, [actions, getPolling]);

  return (
    <>
      {contextHolder}
      {content?.map((item, index) => {
        if (item?.type === 'form') {
          return (
            <SearchForm
              loading={loading}
              key={item.dataIndex || index}
              {...item}
              {...form}
              onFinish={onFinish}
              formRef={searchFormRef}
              onReset={onReset}
              omitNil={true}
              datas={datas}
            />
          );
        }

        if (item?.type === 'table' && customerCols.length) {
          return (
            <Fragment key={item.dataIndex || `table-${index}`}>
              <div>{table.title}</div>
              <AgTable
                {...item}
                loading={loading}
                columns={customerCols}
                rowData={getDataSorce}
                onGridReady={onGridReady}
                pagination={pagination}
                totalCount={totalCount}
                paginationParams={paginationParams as any}
                pageChanged={pageChanged}
                onFinish={searchFormRef?.current?.submit || onFinish}
                fetchData={() => fetchData()}
                parentProps={parentProps}
                polling={polling}
                datas={datas}
              />
            </Fragment>
          );
        }

        if (item?.type === 'descriptions') {
          return (
            <ProDescriptions
              key={item.dataIndex || `desc-${index}`}
              dataSource={dataSource?.[item.dataIndex] || dataSource}
              style={{ marginBottom: 20 }}
              {...item}
            />
          );
        }

        if (item?.type === 'gridLayout') {
          return (
            <GridLayout
              {...item}
              key={item.dataIndex || `grid-${index}`}
              parentProps={parentProps}
              onFinish={onFinish}
              formData={{ ...paginationParams, ...searchFormData }}
              dataSource={dataSource}
              datas={datas}
              gridApi={gridApi}
              formRef={searchFormRef.current}
              ref={gridLayoutApi}
            />
          );
        }

        if (item?.type === 'newCollapse') {
          return (
            <NewCollapse
              dataSource={dataSource?.[item.dataIndex] || dataSource}
              {...item}
              key={item.dataIndex || `collapse-${index}`}
            />
          );
        }

        if (item?.type === 'rowComponents') {
          return (
            <RowComponents
              {...item}
              key={item.dataIndex || `row-${index}`}
              left={item?.left || []}
              right={item?.right || []}
              onFinish={onFinish}
              formRef={searchFormRef.current}
              parentProps={parentProps}
              gridLayoutApi={gridLayoutApi}
            />
          );
        }

        if (item?.type === 'UploadButton') {
          const { key, type, ...prams } = item;
          return (
            <UploadButton
              key={key || `upload-${index}`}
              onFinish={onFinish}
              {...prams}
              formData={{ ...paginationParams, ...searchFormData }}
              dataSource={dataSource}
              formRef={searchFormRef.current}
            />
          );
        }

        if (item?.type === 'divider') {
          return (
            <Divider
              key={item.dataIndex || `divider-${index}`}
              style={{ marginTop: 0, backgroundColor: '#f0f0f0' }}
            />
          );
        }

        if (item?.type === 'node') {
          return (
            <Fragment key={(item as any).dataIndex || `node-${index}`}>
              {isFunction(item.node) ? item.node(dataSource) : item.node}
            </Fragment>
          );
        }
        return <Fragment key={item?.dataIndex || `unrendered-${index}`} />;
      })}
    </>
  );
});

export default memo(Report);
