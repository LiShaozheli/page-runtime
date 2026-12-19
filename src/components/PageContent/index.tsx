import { ProDescriptions } from '@ant-design/pro-components/descriptions';
import { Alert, Divider } from 'antd';
import type { FC, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type {
  AgTableConfig,
  ContentConfig,
  DescriptionsConfig,
  PageConfig,
} from '../../runtime/pageConfig';
import type { PollingHandle, PageController } from '../../runtime/types';
import { executeRequest } from '../../runtime/request';
import { DataPathProvider } from '../../runtime/dataPool';
import {
  createActionContext,
  extractTotalCount,
  sliceDataSource,
  usePageActions,
  usePageRuntime,
  usePageState,
} from '../../runtime/store';
import { AgTable } from '../AgTable';
import { GridLayout } from '../GridLayout';
import { NewCollapse } from '../NewCollapse';
import { SearchForm } from '../SearchForm';
import { RowComponents } from '../RowComponents';

/** 页面级错误条：订阅运行时 state.error，用户关闭时清空错误。 */
function PageErrorBanner() {
  const error = usePageState((state) => state.error);
  const actions = usePageActions();
  if (!error) return null;
  return (
    <Alert
      type="error"
      showIcon
      closable={{ onClose: () => actions.setError(null) }}
      title={error}
      style={{ marginBottom: 12 }}
      data-testid="page-runtime-error"
    />
  );
}

function isTableContent(
  item: ContentConfig,
): item is ({ type: 'table' } & AgTableConfig) {
  return item.type === 'table';
}

function ContentDescriptions({ config }: { config: DescriptionsConfig }) {
  const dataSource = usePageState((state) => state.dataSource);
  const formData = usePageState((state) => state.formData);
  const scoped = sliceDataSource(dataSource, config.dataKey);
  const { dataKey: _dataKey, fields, columns, ...proProps } = config;
  const mappedColumns = [
    ...(columns ?? []),
    ...(fields ?? []).map((field, index) => ({
      key: `field-${index}`,
      title: field.label,
      render: () => field.value({ dataSource: scoped, formData }),
    })),
  ];
  return (
    <ProDescriptions
      {...proProps}
      dataSource={scoped as Record<string, unknown> | undefined}
      columns={mappedColumns as never}
      column={proProps.column ?? 2}
      size={proProps.size ?? 'small'}
      style={{ marginBottom: 16, ...(proProps.style as object | undefined) }}
    />
  );
}

function NodeContent({
  render,
}: {
  render: (ctx: {
    dataSource: unknown;
    formData: Record<string, unknown>;
  }) => ReactNode;
}) {
  const dataSource = usePageState((state) => state.dataSource);
  const formData = usePageState((state) => state.formData);
  return <>{render({ dataSource, formData })}</>;
}

export type PageContentProps = {
  page: PageConfig;
  /** Explicit external data entry, only when the host passed one. */
  externalDataSource?: unknown;
};

/**
 * Page controller + content renderer. Data and handles stay in the runtime:
 * children read them through hooks, never through a prop chain.
 */
/**
 * 页面控制器与内容渲染器：
 * - 把页面配置转换成 PageController 交给运行时，负责请求 / 轮询的启动与按身份释放；
 * - 各内容项从 runtime hooks 取数渲染（ProDescriptions、SearchForm、AgTable、布局与动作）；
 * - 页面请求、requestList、轮询的取消和竞态保护由运行时统一处理。
 */
export const PageContent: FC<PageContentProps> = ({ page, externalDataSource }) => {
  const runtime = usePageRuntime();
  const actions = usePageActions();

  const tableConfig = useMemo(
    () => page.content.find(isTableContent) as ({ type: 'table' } & AgTableConfig) | undefined,
    [page.content],
  );
  const defaultPageSize = tableConfig?.defaultPageSize ?? 20;
  const usePagination = tableConfig ? tableConfig.pagination !== false : true;

  const controller = useMemo<PageController>(
    () => ({
      request: page.request,
      requestList: page.requestList,
      polling: page.polling,
      defaultPageSize,
      usePagination,
    }),
    [page.request, page.requestList, page.polling, defaultPageSize, usePagination],
  );

  useLayoutEffect(() => {
    runtime.configure(controller);
  }, [runtime, controller]);

  useEffect(() => {
    if (externalDataSource !== undefined) {
      actions.setDataSource(externalDataSource);
      actions.setTotalCount(extractTotalCount(externalDataSource));
    }
    void runtime.refresh({ reloadList: true });
    return () => {
      runtime.releaseController(controller);
    };
  }, [runtime, controller, actions, externalDataSource]);

  const onDataRef = useRef(page.polling?.onData);
  onDataRef.current = page.polling?.onData;

  useEffect(() => {
    const polling = page.polling;
    if (!polling?.request || polling.enabled === false) {
      actions.setPollingState({ running: false });
      runtime.handles.setPollingHandle(undefined);
      return;
    }
    const activePolling = polling;

    let cancelled = false;
    let running = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const abort = new AbortController();

    const handle: PollingHandle = {
      get data() {
        return runtime.store.getState().pollingData;
      },
      set data(value) {
        actions.setPollingState({ data: value });
      },
      get running() {
        return runtime.store.getState().pollingRunning;
      },
      set running(value) {
        actions.setPollingState({ running: value });
      },
      run: () => {
        void run();
      },
      cancel: () => {
        cancelled = true;
        abort.abort();
        if (timer) clearInterval(timer);
        running = false;
        handle.running = false;
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
        if (runtime.handles.polling === handle) runtime.handles.setPollingHandle(undefined);
      },
    };

    async function run(): Promise<void> {
      if (cancelled || running) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      running = true;
      handle.running = true;
      const result = await executeRequest(
        activePolling.request,
        createActionContext(runtime, { arg: runtime.store.getState().formData }),
        { signal: abort.signal, transport: runtime.transport },
      );
      running = false;
      handle.running = false;
      if (cancelled || abort.signal.aborted) return;
      if (result.ok) {
        handle.data = result.data;
        onDataRef.current?.(result.data, createActionContext(runtime, { arg: result.data }));
      } else if (result.message !== '已取消') {
        actions.setError(result.message || '轮询请求失败');
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void run();
    };

    runtime.handles.setPollingHandle(handle);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    void run();
    timer = setInterval(() => {
      void run();
    }, activePolling.intervalMs ?? 3000);

    return () => {
      cancelled = true;
      abort.abort();
      if (timer) clearInterval(timer);
      running = false;
      actions.setPollingState({ running: false });
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      if (runtime.handles.polling === handle) runtime.handles.setPollingHandle(undefined);
    };
  }, [runtime, page.polling, actions]);

  const renderContent = (item: ContentConfig, index: number): ReactNode => {
    let rendered: ReactNode;
    switch (item.type) {
      case 'form': {
        const { type: _type, ...props } = item;
        rendered = <SearchForm {...props} />;
        break;
      }
      case 'table': {
        const { type: _type, ...props } = item;
        rendered = <AgTable {...props} />;
        break;
      }
      case 'rowComponents': {
        const { type: _type, ...props } = item;
        rendered = <RowComponents {...props} />;
        break;
      }
      case 'gridLayout': {
        const { type: _type, ...props } = item;
        rendered = <GridLayout {...props} />;
        break;
      }
      case 'newCollapse': {
        const { type: _type, ...props } = item;
        rendered = <NewCollapse {...props} />;
        break;
      }
      case 'descriptions': {
        const { type: _type, ...props } = item;
        rendered = <ContentDescriptions config={props} />;
        break;
      }
      case 'divider':
        rendered = <Divider />;
        break;
      case 'node':
        rendered = <NodeContent render={item.render} />;
        break;
    }
    // 每个内容项对应数据池里的一个 UI 位置：嵌套 PageView 会以这里为路径前缀继续拼出节点路径。
    return (
      <DataPathProvider
        key={index}
        value={{ path: `${runtime.path}/content[${index}]` }}
      >
        {rendered}
      </DataPathProvider>
    );
  };

  return (
    <>
      <PageErrorBanner />
      {page.content.map(renderContent)}
    </>
  );
};

export default PageContent;
