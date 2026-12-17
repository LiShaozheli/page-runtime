import { Descriptions, Divider } from 'antd';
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

function isTableContent(
  item: ContentConfig,
): item is ({ type: 'table' } & AgTableConfig) {
  return item.type === 'table';
}

function ContentDescriptions({ config }: { config: DescriptionsConfig }) {
  const dataSource = usePageState((state) => state.dataSource);
  const formData = usePageState((state) => state.formData);
  const scoped = sliceDataSource(dataSource, config.dataKey);
  return (
    <Descriptions
      title={config.title}
      column={2}
      size="small"
      style={{ marginBottom: 16 }}
      items={config.fields.map((field, index) => ({
        key: index,
        label: field.label,
        children: field.value({ dataSource: scoped, formData }),
      }))}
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

export type ReportProps = {
  page: PageConfig;
  /** Explicit external data entry, only when the host passed one. */
  externalDataSource?: unknown;
};

/**
 * Page controller + content renderer. Data and handles stay in the runtime:
 * children read them through hooks, never through a prop chain.
 */
export const Report: FC<ReportProps> = ({ page, externalDataSource }) => {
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
      runtime.configure(null);
    };
  }, [runtime, controller, actions, externalDataSource]);

  const onDataRef = useRef(page.polling?.onData);
  onDataRef.current = page.polling?.onData;

  useEffect(() => {
    const polling = page.polling;
    if (!polling?.request || polling.enabled === false) {
      runtime.handles.setPollingHandle(undefined);
      return;
    }
    const activePolling = polling;

    let cancelled = false;
    let running = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function run(): Promise<void> {
      if (cancelled || running) return;
      running = true;
      handle.running = true;
      const result = await executeRequest(
        activePolling.request,
        createActionContext(runtime, { arg: runtime.store.getState().formData }),
      );
      running = false;
      handle.running = false;
      if (cancelled) return;
      if (result.ok) {
        handle.data = result.data;
        onDataRef.current?.(result.data, createActionContext(runtime, { arg: result.data }));
      } else {
        actions.setError(result.message || '轮询请求失败');
      }
    }

    const handle: PollingHandle = {
      data: undefined,
      running: false,
      run: () => {
        void run();
      },
      cancel: () => {
        cancelled = true;
        if (timer) clearInterval(timer);
        running = false;
        handle.running = false;
        if (runtime.handles.polling === handle) runtime.handles.setPollingHandle(undefined);
      },
    };

    runtime.handles.setPollingHandle(handle);
    void run();
    timer = setInterval(() => {
      void run();
    }, activePolling.intervalMs ?? 3000);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      running = false;
      if (runtime.handles.polling === handle) runtime.handles.setPollingHandle(undefined);
    };
  }, [runtime, page.polling, actions]);

  const renderContent = (item: ContentConfig, index: number): ReactNode => {
    switch (item.type) {
      case 'form': {
        const { type: _type, ...props } = item;
        return <SearchForm key={index} {...props} />;
      }
      case 'table': {
        const { type: _type, ...props } = item;
        return <AgTable key={index} {...props} />;
      }
      case 'rowComponents': {
        const { type: _type, ...props } = item;
        return <RowComponents key={index} {...props} />;
      }
      case 'gridLayout': {
        const { type: _type, ...props } = item;
        return <GridLayout key={index} {...props} />;
      }
      case 'newCollapse': {
        const { type: _type, ...props } = item;
        return <NewCollapse key={index} {...props} />;
      }
      case 'descriptions': {
        const { type: _type, ...props } = item;
        return <ContentDescriptions key={index} config={props} />;
      }
      case 'divider':
        return <Divider key={index} />;
      case 'node':
        return <NodeContent key={index} render={item.render} />;
    }
  };

  return <>{page.content.map(renderContent)}</>;
};

export default Report;
