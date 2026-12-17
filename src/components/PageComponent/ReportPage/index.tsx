import { isQiankunSlave } from '../../../utils/authority';
import { PageContainer } from '@ant-design/pro-components';
import { ConfigProvider, Tabs } from 'antd';
import { isArray, isFunction } from 'lodash-es';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import Report from './report';
import type { PageModelType, pageRefType, PageType } from './typing';
import { createPageStore, PageStoreProvider } from '../StoreContext';

const ReportPage = forwardRef<pageRefType, PageModelType>((props, ref) => {
  const {
    title,
    page,
    tabProps,
    pageStyle,
    dataSource,
    dataIndex,
    key,
    parentProps,
  } = props;

  const [activeTabKey, setTabKey] = useState('0');
  const [newDataSource, setNewDataSource] = useState(dataSource);
  const pageRef = useRef<pageRefType>({} as pageRefType); // 默认值避免空引用
  const [store] = useState(() => createPageStore({ activeTabKey: '0' }));

  // 使用 useMemo 优化计算
  const pages = useMemo(() => {
    return isArray(page) ? page.filter((item) => item) : [];
  }, [page]);

  const breadcrumb = useMemo(() => {
    return (
      title && {
        items: title.map((item) => ({ path: '', title: item })),
      }
    );
  }, [title]);

  const pageData: PageType = useMemo(() => {
    if (isArray(page)) {
      const index = Number(activeTabKey);
      const currentPage = pages[index];
      return currentPage;
    }
    return page;
  }, [pages, activeTabKey]);

  // 提取 Tabs.items 生成逻辑
  const tabItems = useMemo(() => {
    return pages.map((item, index) => ({
      key: `${index}`,
      label: isFunction(item.title)
        ? item.title({ dataSource, parentProps })
        : item.title,
      ...item,
    }));
  }, [pages, dataSource, parentProps]);

  useEffect(() => {
    const index = Number(activeTabKey);
    const dataIndexFromPage = pages[index]?.dataIndex;
    let data = dataSource;

    if (
      typeof dataIndexFromPage === 'number' ||
      typeof dataIndexFromPage === 'string'
    ) {
      data = dataSource?.[dataIndexFromPage] || dataSource;
    }

    setNewDataSource(data);
  }, [dataSource, activeTabKey, pages]);

  useImperativeHandle(ref, () => ({
    ...pageRef.current,
    setTabKey,
  }));

  const handleTabChange = (key: string) => {
    store.actions.setActiveTabKey(key);
    store.actions.resetPageData({ activeTabKey: key });
    setTabKey(key);
  };

  return (
    <ConfigProvider>
      <PageStoreProvider store={store}>
        <PageContainer
        key={key || dataIndex || 'default-key'} // 避免 key 为 undefined
        className="customized-app"
        style={{
          background: '#fff',
          ...(isQiankunSlave() ? { margin: '0 -24px' } : {}),
          ...pageStyle,
        }}
        header={{ breadcrumb, title: null }}
      >
        {pages.length > 0 && (
          <Tabs
            defaultActiveKey="0"
            {...tabProps}
            items={tabItems}
            onChange={handleTabChange}
            size="large"
          />
        )}
          <Report
            pageData={{ dataSource: newDataSource, parentProps, ...pageData }}
            key={activeTabKey}
            ref={pageRef}
          />
        </PageContainer>
      </PageStoreProvider>
    </ConfigProvider>
  );
});

export default ReportPage;
