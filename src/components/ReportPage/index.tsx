import { PageContainer } from '@ant-design/pro-components/layout';
import { ConfigProvider, Tabs } from 'antd';
import type { TabsProps } from 'antd';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import { useStore } from 'zustand';
import { createSharedStore, SharedStoreProvider, useOptionalSharedStore } from '../../runtime/shared';
import type { PageSharedStore } from '../../runtime/shared';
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
/**
 * 页面容器：每个 ReportPage 创建独立 PageRuntime，使用 ProComponents PageContainer 渲染面包屑与内容；
 * 支持单页、Tabs 多页（切换时 resetPageData）、显式 dataSource / dataKey 与页面级 transport。
 * 通过 ref 暴露 PageRuntime，供嵌套弹窗读取其最新 store.dataSource。
 */
export const ReportPage = forwardRef<PageRuntime, ReportPageProps>(
  function ReportPage(
    {
      title,
      page,
      dataSource,
      dataKey,
      tabProps,
      pageStyle,
      transport,
      sharedState,
      sharedStore,
    },
    ref,
  ) {
    const parentRuntime = useOptionalPageRuntime();
    const parentShared = useOptionalSharedStore();
    const pages = useMemo(
      () => (Array.isArray(page) ? page.filter(Boolean) : [page]),
      [page],
    );
    // 根 ReportPage 创建共享 store；嵌套 ReportPage 自动继承父级共享 store，显式 sharedStore 优先。
    const [shared] = useState<PageSharedStore>(
      () => sharedStore ?? parentShared ?? createSharedStore(sharedState),
    );
    const [runtime] = useState(() =>
      createPageRuntime(
        {
          pagination: { page: 0, pageSize: firstPageSize(pages[0]) },
        },
        { transport: transport ?? parentRuntime?.transport, shared },
      ),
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
    const breadcrumb =
      title && title.length > 0
        ? { items: title.map((item) => ({ path: '', title: item })) }
        : undefined;

    return (
      <SharedStoreProvider value={shared}>
        <PageRuntimeProvider runtime={runtime}>
          <ConfigProvider>
          <PageContainer
            className="page-runtime-container customized-app"
            style={{ background: '#fff', borderRadius: 12, ...pageStyle }}
            header={{
              breadcrumb,
              title: title ? null : currentPage?.title ?? false,
            }}
          >
            {Array.isArray(page) && pages.length > 1 ? (
              <Tabs
                {...(tabProps as TabsProps | undefined)}
                activeKey={activeTabKey}
                onChange={(key) => runtime.actions.resetPageData({ activeTabKey: key })}
                items={pages.map((item, index) => ({
                  key: String(index),
                  label: item.title ?? `页签 ${index + 1}`,
                }))}
                size="large"
              />
            ) : null}
            {currentPage ? (
              <Report
                key={`${activeTabKey}-${currentPage.name ?? currentIndex}`}
                page={currentPage}
                externalDataSource={externalDataSource}
              />
            ) : null}
          </PageContainer>
          </ConfigProvider>
        </PageRuntimeProvider>
      </SharedStoreProvider>
    );
  },
);

export default ReportPage;
