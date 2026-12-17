import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ACTION_TYPES,
  ActionRenderer,
  ActionScopeProvider,
  PageRuntimeProvider,
  RowComponents,
  actionRegistry,
  createPageRuntime,
  usePageActions,
} from '../src/index';
import type { EffectButtonConfig, ModalFormConfig } from '../src/components/actions/types';
import type { ActionRequestContext } from '../src/runtime/types';

function setupRuntime() {
  const runtime = createPageRuntime({
    formData: { keyword: '远山' },
    dataSource: [{ id: 'P001', name: '远山一号' }],
    selectedRowsByTable: { main: [{ id: 'P001', name: '远山一号' }] },
  });
  runtime.refresh = vi.fn(async () => undefined);
  runtime.handles.registerTableApi('main', { id: 'primary-grid-api' } as never);
  return runtime;
}

describe('single action registry', () => {
  it('registers every declared action type', () => {
    expect(Object.keys(actionRegistry).sort()).toEqual([...ACTION_TYPES].sort());
  });
});

describe('unified action context', () => {
  it('EffectButton receives the complete context, and refreshes only after success', async () => {
    const runtime = setupRuntime();
    const fakeGridApi = { id: 'grid-api' };
    runtime.handles.registerTableApi('main', fakeGridApi as never);
    const request = vi.fn(async (_ctx: ActionRequestContext) => ({
      ok: true as const,
      data: { done: true },
    }));
    const onSuccess = vi.fn((_result: unknown, _ctx: ActionRequestContext) => undefined);
    const action: EffectButtonConfig = {
      type: 'EffectButton',
      text: '核对',
      request,
      refreshOnSuccess: true,
      onSuccess,
    };
    render(
      <PageRuntimeProvider runtime={runtime}>
        <ActionScopeProvider record={{ id: 'ROW-9' }} tableKey="main">
          <ActionRenderer action={action} />
        </ActionScopeProvider>
      </PageRuntimeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '核对' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(onSuccess.mock.calls[0][1].arg).toEqual({ id: 'ROW-9' });
    const ctx = request.mock.calls[0][0];
    expect(ctx.arg).toEqual({ id: 'ROW-9' });
    expect(ctx.record).toEqual({ id: 'ROW-9' });
    expect(ctx.formData).toEqual({ keyword: '远山' });
    expect(ctx.dataSource).toEqual([{ id: 'P001', name: '远山一号' }]);
    expect(ctx.selectedRows).toEqual([{ id: 'P001', name: '远山一号' }]);
    expect(ctx.tableKey).toBe('main');
    expect(ctx.gridApi).toBe(fakeGridApi);
    expect(runtime.refresh).toHaveBeenCalledTimes(1);
  });

  it('does not call onSuccess or refresh when the request fails', async () => {
    const runtime = setupRuntime();
    const onSuccess = vi.fn();
    const request = vi.fn(async () => ({
      ok: false as const,
      error: new Error('x'),
      message: '核对失败',
    }));
    const action: EffectButtonConfig = {
      type: 'EffectButton',
      text: '会失败',
      request,
      refreshOnSuccess: true,
      onSuccess,
    };
    render(
      <PageRuntimeProvider runtime={runtime}>
        <ActionRenderer action={action} />
      </PageRuntimeProvider>,
    );
    const button = screen.getByRole('button', { name: '会失败' });
    fireEvent.click(button);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button.className).not.toContain('ant-btn-loading'));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(runtime.refresh).not.toHaveBeenCalled();
  });

  it('does not refresh by default when refreshOnSuccess is omitted', async () => {
    const runtime = setupRuntime();
    const request = vi.fn(async (_ctx: ActionRequestContext) => ({
      ok: true as const,
      data: null,
    }));
    render(
      <PageRuntimeProvider runtime={runtime}>
        <ActionRenderer
          action={{ type: 'EffectButton', text: '只读动作', request }}
        />
      </PageRuntimeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '只读动作' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(request.mock.calls[0][0].arg).toEqual([
        { id: 'P001', name: '远山一号' },
      ]),
    );
    expect(runtime.refresh).not.toHaveBeenCalled();
  });

  it('toolbar and table-cell scope share formData/dataSource; only row scope adds record', async () => {
    const runtime = setupRuntime();
    const toolbarRequest = vi.fn(async (_ctx: ActionRequestContext) => ({
      ok: true as const,
      data: 1,
    }));
    const cellRequest = vi.fn(async (_ctx: ActionRequestContext) => ({
      ok: true as const,
      data: 2,
    }));
    render(
      <PageRuntimeProvider runtime={runtime}>
        <RowComponents
          left={[
            { type: 'EffectButton', text: '工具栏动作', request: toolbarRequest },
          ]}
        />
        <ActionScopeProvider record={{ id: 'P001', name: '远山一号' }} tableKey="main">
          <ActionRenderer
            action={{ type: 'EffectButton', text: '行内动作', request: cellRequest }}
          />
        </ActionScopeProvider>
      </PageRuntimeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '工具栏动作' }));
    fireEvent.click(screen.getByRole('button', { name: '行内动作' }));
    await waitFor(() => expect(toolbarRequest).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(cellRequest).toHaveBeenCalledTimes(1));
    const toolbarCtx = toolbarRequest.mock.calls[0][0];
    const cellCtx = cellRequest.mock.calls[0][0];
    expect(toolbarCtx.record).toBeUndefined();
    expect(cellCtx.record).toEqual({ id: 'P001', name: '远山一号' });
    expect(cellCtx.arg).toEqual({ id: 'P001', name: '远山一号' });
    expect(toolbarCtx.gridApi).toEqual({ id: 'primary-grid-api' });
    expect(toolbarCtx.tableKey).toBeUndefined();
    expect(toolbarCtx.formData).toEqual(cellCtx.formData);
    expect(toolbarCtx.dataSource).toEqual(cellCtx.dataSource);
    expect(toolbarCtx.selectedRows).toEqual(cellCtx.selectedRows);
  });

  it('ModalForm sends form values as arg and applies the same success/refresh policy', async () => {
    const runtime = setupRuntime();
    const request = vi.fn(async (_ctx: ActionRequestContext) => ({
      ok: true as const,
      data: { id: 'L028' },
    }));
    const onSuccess = vi.fn();
    const action: ModalFormConfig = {
      type: 'ModalForm',
      text: '新建台账',
      title: '新建台账',
      columns: [{ name: 'name', label: '台账名称', required: true }],
      request,
      refreshOnSuccess: true,
      onSuccess,
    };
    render(
      <PageRuntimeProvider runtime={runtime}>
        <ActionRenderer action={action} />
      </PageRuntimeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '新建台账' }));
    const input = await screen.findByLabelText('台账名称');
    fireEvent.change(input, { target: { value: '远山策略' } });
    const confirm = screen
      .getAllByRole('button')
      .find((button) => /确\s*定/.test(button.textContent ?? ''));
    expect(confirm).toBeTruthy();
    fireEvent.click(confirm as HTMLElement);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(request.mock.calls[0][0]).toMatchObject({
      arg: { name: '远山策略' },
      formData: { keyword: '远山' },
    });
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(runtime.refresh).toHaveBeenCalledTimes(1);
  });

  it('ModalForm does not refresh or call onSuccess when the request fails', async () => {
    const runtime = setupRuntime();
    const request = vi.fn(async (ctx: ActionRequestContext) => ({
      ok: false as const,
      error: ctx.arg,
      message: '保存失败',
    }));
    const onSuccess = vi.fn();
    const action: ModalFormConfig = {
      type: 'ModalForm',
      text: '新建失败',
      columns: [{ name: 'name', label: '台账名称' }],
      request,
      refreshOnSuccess: true,
      onSuccess,
    };
    render(
      <PageRuntimeProvider runtime={runtime}>
        <ActionRenderer action={action} />
      </PageRuntimeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '新建失败' }));
    const input = await screen.findByLabelText('台账名称');
    fireEvent.change(input, { target: { value: '坏数据' } });
    const confirm = screen
      .getAllByRole('button')
      .find((button) => /确\s*定/.test(button.textContent ?? ''));
    fireEvent.click(confirm as HTMLElement);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(request.mock.calls[0][0].arg).toEqual({ name: '坏数据' }));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(runtime.refresh).not.toHaveBeenCalled();
  });

  it('ModalButton submits the latest nested runtime data instead of the initial dataSource', async () => {
    const runtime = setupRuntime();
    const request = vi.fn(async (_ctx: ActionRequestContext) => ({
      ok: true as const,
      data: null,
    }));
    function NestedDataEditor() {
      const actions = usePageActions();
      return (
        <button
          onClick={() =>
            actions.setDataSource({ id: 'nested-updated', name: '嵌套页改过的数据' })
          }
        >
          更新嵌套数据
        </button>
      );
    }
    render(
      <PageRuntimeProvider runtime={runtime}>
        <ActionRenderer
          action={{
            type: 'ModalButton',
            text: '打开嵌套页',
            title: '嵌套页',
            request,
            page: {
              name: 'nested',
              content: [{ type: 'node', render: () => <NestedDataEditor /> }],
            },
          }}
        />
      </PageRuntimeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '打开嵌套页' }));
    const update = await screen.findByRole('button', { name: '更新嵌套数据' });
    fireEvent.click(update);
    const confirm = screen
      .getAllByRole('button')
      .find((button) => /确\s*定|^OK$/.test((button.textContent ?? '').trim()));
    expect(confirm).toBeTruthy();
    fireEvent.click(confirm as HTMLElement);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(request.mock.calls[0][0].arg).toEqual({
      id: 'nested-updated',
      name: '嵌套页改过的数据',
    });
  });

  it('ModalForm resolves runtime option sources with the action context', async () => {
    const runtime = setupRuntime();
    const options = vi.fn(async (ctx: ActionRequestContext) => [
      { label: `来自${ctx.formData.keyword}的选项`, value: 'from-context' },
    ]);
    render(
      <PageRuntimeProvider runtime={runtime}>
        <ActionRenderer
          action={{
            type: 'ModalForm',
            text: '动态选项表单',
            columns: [
              { name: 'category', label: '类别', valueType: 'select', options },
            ],
            request: { url: '/api/form', method: 'POST' },
          }}
        />
      </PageRuntimeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '动态选项表单' }));
    await waitFor(() => expect(options).toHaveBeenCalledTimes(1));
    expect(options.mock.calls[0][0].formData).toEqual({ keyword: '远山' });
  });

  it('DropdownButton item arg override receives the full action context', async () => {
    const runtime = setupRuntime();
    const request = vi.fn(async (_ctx: ActionRequestContext) => ({
      ok: true as const,
      data: null,
    }));
    render(
      <PageRuntimeProvider runtime={runtime}>
        <ActionRenderer
          action={{
            type: 'DropdownButton',
            text: '更多操作',
            items: [
              {
                key: 'custom',
                label: '自定义参数',
                request,
                arg: (ctx: ActionRequestContext) => ({ keyword: ctx.formData.keyword }),
              },
            ],
          }}
        />
      </PageRuntimeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /更多操作/ }));
    const item = await screen.findByText('自定义参数');
    fireEvent.click(item);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(request.mock.calls[0][0].arg).toEqual({ keyword: '远山' });
  });
});
