import { Breadcrumb, Tabs, Typography } from 'antd';
import type { TabsProps } from 'antd';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import { useStore } from 'zustand';
import type { AgTableConfig, PageConfig, ReportPageProps } from '../../runtime/pageConfig';
import {
  createPageRuntime,
  PageRuntimeProvider,
  sliceDataSource,
  useOptionalPageRuntime,
} from '../../runtime/store';
import type { PageRuntime } from '../../runtime/types';
import Report from '../Report';

function firstPageSize(page: PageConfig): number {
  const table = page.content.find(
    (item): item is { type: 'table' } & AgTableConfig => item.type === 'table',
  );
  return table?.defaultPageSize ?? 20;
}

/**
 * Owns one page-scoped runtime. Nested pages render their own ReportPage and
 * never read the parent store; the explicit dataSource prop is the only entry.
 */
export const ReportPage = forwardRef<PageRuntime, ReportPageProps>(
  function ReportPage({ title, page, dataSource, dataKey, tabProps, pageStyle, transport }, ref) {
    const parentRuntime = useOptionalPageRuntime();
    const pages = useMemo(
      () => (Array.isArray(page) ? page.filter(Boolean) : [page]),
      [page],
    );
    const [runtime] = useState(() =>
      createPageRuntime({
        pagination: { page: 0, pageSize: firstPageSize(pages[0]) },
      }, { transport: transport ?? parentRuntime?.transport }),
    );
    useEffect(() => {
      runtime.transport = transport ?? parentRuntime?.transport;
    }, [runtime, transport, parentRuntime]);
    useImperativeHandle(ref, () => runtime, [runtime]);

    const activeTabKey = useStore(runtime.store, (state) => state.activeTabKey);
    const currentIndex = Math.min(
      Math.max(0, Number(activeTabKey) || 0),
      Math.max(0, pages.length - 1),
    );
    const currentPage = pages[currentIndex] ?? pages[0];
    const externalDataSource = useMemo(
      () => sliceDataSource(dataSource, dataKey),
      [dataSource, dataKey],
    );

    return (
      <PageRuntimeProvider runtime={runtime}>
        <div
          className="page-runtime-container"
          style={{
            background: '#fff',
            padding: '16px 24px',
            borderRadius: 12,
            ...pageStyle,
          }}
        >
          {title && title.length > 0 ? (
            <Breadcrumb
              style={{ marginBottom: 8 }}
              items={title.map((item) => ({ title: item }))}
            />
          ) : null}
          <Typography.Title level={4} style={{ marginTop: 0, marginBottom: 16 }}>
            {title?.[0] ?? currentPage?.title ?? ''}
          </Typography.Title>
          {Array.isArray(page) && pages.length > 1 ? (
            <Tabs
              {...(tabProps as TabsProps | undefined)}
              activeKey={activeTabKey}
              onChange={(key) => runtime.actions.resetPageData({ activeTabKey: key })}
              items={pages.map((item, index) => ({
                key: String(index),
                label: item.title ?? `页签 ${index + 1}`,
              }))}
            />
          ) : null}
          {currentPage ? (
            <Report
              key={`${activeTabKey}-${currentPage.name ?? currentIndex}`}
              page={currentPage}
              externalDataSource={externalDataSource}
            />
          ) : null}
        </div>
      </PageRuntimeProvider>
    );
  },
);

export default ReportPage;
