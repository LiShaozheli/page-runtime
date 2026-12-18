import { PageContainer } from '@ant-design/pro-components/layout';
import { ConfigProvider, Tabs } from 'antd';
import type { TabsProps } from 'antd';
import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useStore } from 'zustand';
import {
  attachPageRuntime,
  createPageDataPool,
  PageDataPoolProvider,
  registerPageNode,
  unregisterPageNode,
  useOptionalDataLocation,
  useOptionalPageDataPool,
} from '../../runtime/dataPool';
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
 * 页面容器：每个 ReportPage 创建独立 PageRuntime，使用 ProComponents PageContainer 渲染面包屑与内容；
 * 支持单页、Tabs 多页（切换时 resetPageData）、显式 dataSource / dataKey 与页面级 transport。
 * 同时它是 PageDataPool 数据树上的一个节点：根页面创建数据池与 root 节点，嵌套页面按 UI 路径注册为子节点，
 * 页面自己的完整状态住在该节点里，并通过 runtime.dataPool / ctx.dataPool 暴露给任意层级读写。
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
      initialValues,
      dataPool: explicitDataPool,
      nodeKey,
    },
    ref,
  ) {
    const parentRuntime = useOptionalPageRuntime();
    const parentLocation = useOptionalDataLocation();
    const parentPool = useOptionalPageDataPool();
    const fallbackId = useId().replace(/:/g, '');
    const pages = useMemo(
      () => (Array.isArray(page) ? page.filter(Boolean) : [page]),
      [page],
    );
    // 根 ReportPage 创建数据池；嵌套 ReportPage 自动继承父级运行时的数据池，显式 dataPool 优先。
    const [dataPool] = useState(
      () => explicitDataPool ?? parentRuntime?.dataPool ?? parentPool ?? createPageDataPool(),
    );
    // 路径即 UI 树位置：嵌套页由父级 DataLocation 给出精确路径；根页面默认 root。
    const path = parentRuntime
      ? parentLocation?.path ?? `${parentRuntime.path}/nested-${fallbackId}`
      : nodeKey ?? 'root';
    const nodeKind = parentRuntime ? parentLocation?.kind ?? 'nested' : 'root';
    const initialTitle = parentLocation?.title ?? pages[0]?.title;
    const [runtime] = useState(() =>
      createPageRuntime(
        {
          pagination: { page: 0, pageSize: firstPageSize(pages[0]) },
        },
        {
          transport: transport ?? parentRuntime?.transport,
          dataPool,
          path,
          parentPath: parentRuntime?.path ?? null,
          kind: nodeKind,
          title: initialTitle,
          pageName: pages[0]?.name,
          values: initialValues,
          autoRegister: false,
        },
      ),
    );
    const mountTokenRef = useRef(0);
    useLayoutEffect(() => {
      // 在 layout effect 注册节点：不在 render 期间 setState，避免 “Cannot update a component while rendering”；
      // 所有 layout effect 会在任何 passive 数据请求之前完成，子组件先注册时会由 registerNode 自动回挂到父节点。
      if (!dataPool.getState().nodes[path]) {
        registerPageNode(dataPool, {
          path,
          parentPath: parentRuntime?.path ?? null,
          kind: nodeKind,
          title: initialTitle,
          pageName: pages[0]?.name,
          state: runtime.store.getState(),
          values: initialValues,
        });
      }
      attachPageRuntime(dataPool, path, runtime);
      const token = ++mountTokenRef.current;
      return () => {
        // 延后到微任务再注销：React StrictMode 的 setup → cleanup → setup 不会误删节点；真正卸载才从树里移除。
        queueMicrotask(() => {
          if (
            mountTokenRef.current === token &&
            dataPool.getRuntime(path) === runtime
          ) {
            unregisterPageNode(dataPool, path);
          }
        });
      };
    }, [dataPool, path, runtime]);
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
    useEffect(() => {
      dataPool.update((draft) => {
        const node = draft.nodes[path];
        if (!node) return;
        node.title = title ? title.join(' / ') : currentPage?.title;
        node.pageName = currentPage?.name;
      });
    }, [dataPool, path, title, currentPage?.title, currentPage?.name]);
    const externalDataSource = useMemo(
      () => sliceDataSource(dataSource, dataKey),
      [dataSource, dataKey],
    );
    const breadcrumb =
      title && title.length > 0
        ? { items: title.map((item) => ({ path: '', title: item })) }
        : undefined;

    return (
      <PageDataPoolProvider value={dataPool}>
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
      </PageDataPoolProvider>
    );
  },
);

export default ReportPage;
