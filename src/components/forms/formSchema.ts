import type { ProFormColumnsType } from '@ant-design/pro-components/form';
import { useEffect, useMemo, useState } from 'react';
import type {
  FormColumnConfig,
  FormFieldConfig,
  FormFieldOption,
} from '../../runtime/pageConfig';
import { useActionContext } from '../../runtime/store';
import type { ActionRequest, ActionRequestContext } from '../../runtime/types';
import { executeRequest } from '../../runtime/request';
import { useFeedback } from '../feedback';

/**
 * 表单 Schema 适配层：把 0.3 简写字段与旧版 ProForm 列统一成 ProFormColumnsType。
 * 简写字段的 options 函数在挂载及 ctx.formData / ctx.listData / dataSource / record 变化时重新解析；
 * ProForm 列的 valueEnum(datas) 默认接收 ctx.listData；字段 request 兼容函数、新 descriptor 和旧对象。
 */
export function isSimpleFormField(
  column: FormColumnConfig,
): column is FormFieldConfig {
  const candidate = column as Record<string, unknown>;
  return (
    typeof candidate.name === 'string' &&
    candidate.label !== undefined &&
    !('dataIndex' in candidate) &&
    !('title' in candidate) &&
    !('valueEnum' in candidate) &&
    !('fieldProps' in candidate) &&
    !('formItemProps' in candidate) &&
    !('request' in candidate) &&
    !('dependencies' in candidate)
  );
}

function normalizeOptionData(data: unknown): FormFieldOption[] {
  if (Array.isArray(data)) return data as FormFieldOption[];
  if (data && typeof data === 'object') {
    if (Array.isArray((data as { data?: unknown }).data)) {
      return (data as { data: FormFieldOption[] }).data;
    }
    return Object.entries(data as Record<string, unknown>).map(
      ([value, label]) => ({
        value,
        label: typeof label === 'boolean' || typeof label === 'number'
          ? label
          : String(label),
      }),
    );
  }
  return [];
}

/**
 * Adapt an old-style field request ({url, requestPreProcess, requestPostProcess})
 * or a service function / new ActionRequest into a ProForm options loader.
 */
/** 把旧式字段请求 / 业务函数 / 新 ActionRequest 适配为 ProForm options 加载器，失败降级为空选项。 */
function wrapFieldRequest(
  request: unknown,
  ctx: ActionRequestContext,
  message: ReturnType<typeof useFeedback> | undefined,
): (params: Record<string, unknown>, props: Record<string, unknown>) => Promise<unknown> {
  if (typeof request === 'function') {
    return async (params, props) => {
      try {
        const result = await (request as (p: Record<string, unknown>, props: Record<string, unknown>) => Promise<unknown>)(
          params,
          props,
        );
        if (
          result &&
          typeof result === 'object' &&
          'error' in result &&
          !Array.isArray(result)
        ) {
          const envelope = result as { error?: unknown; data?: unknown };
          return envelope.error ? [] : normalizeOptionData(envelope.data);
        }
        return result;
      } catch {
        return [];
      }
    };
  }
  if (!request || typeof request !== 'object') {
    return async () => [];
  }
  const legacy = request as Record<string, unknown>;
  if (typeof legacy.url !== 'string') {
    // New ActionRequest function is handled above; anything else is invalid.
    return async () => [];
  }
  return async (params) => {
    try {
      const postProps = {
        params,
        formData: ctx.formData,
        dataSource: ctx.dataSource,
        record: ctx.record,
        arg: ctx.arg,
      };
      const preProcess =
        typeof legacy.requestPreProcess === 'function'
          ? (legacy.requestPreProcess as (
              p: Record<string, unknown>,
              props: Record<string, unknown>,
              msg: typeof message,
            ) => unknown)
          : undefined;
      const pre = preProcess?.(params, postProps, message);
      if (pre && typeof pre === 'object' && (pre as { error?: unknown }).error) {
        return [];
      }
      const method = String(legacy.method || (pre ? 'POST' : 'GET')).toUpperCase();
      let body: unknown;
      let query: Record<string, unknown> | undefined;
      if (
        pre &&
        typeof pre === 'object' &&
        'body' in pre &&
        'params' in pre
      ) {
        body = (pre as { body: unknown }).body;
        query = (pre as { params: Record<string, unknown> }).params;
      } else if (method === 'GET') {
        query = (pre ?? params) as Record<string, unknown>;
      } else {
        body = pre ?? params;
      }
      const descriptor: ActionRequest = {
        url: legacy.url as string,
        method,
        headers: legacy.headers as
          | Record<string, string>
          | ((context: ActionRequestContext) => Record<string, string>)
          | undefined,
        query:
          typeof query === 'object' && query
            ? query
            : undefined,
        body,
        responseType: legacy.responseType as 'json' | 'text' | 'blob' | undefined,
      };
      const result = await executeRequest(descriptor, ctx, {
        transport: ctx.runtime.transport,
      });
      const envelope = result.ok
        ? { error: false, data: result.data }
        : { error: true, data: result.error, message: result.message };
      const postProcess =
        typeof legacy.requestPostProcess === 'function'
          ? (legacy.requestPostProcess as (
              data: unknown,
              arg: unknown,
              msg: typeof message,
            ) => unknown)
          : undefined;
      const processed = postProcess
        ? postProcess(envelope, { params }, message)
        : envelope;
      if (
        processed &&
        typeof processed === 'object' &&
        'error' in processed &&
        !Array.isArray(processed)
      ) {
        const out = processed as { error?: unknown; data?: unknown };
        if (out.error) return [];
        return normalizeOptionData(out.data);
      }
      return Array.isArray(processed)
        ? processed
        : normalizeOptionData(processed);
    } catch {
      return [];
    }
  };
}

export type UseProFormColumnsOptions = {
  variant?: 'search' | 'modal';
  /** Old `valueEnum(datas)` receives this; defaults to ctx.listData. */
  datas?: unknown[];
};

/**
 * Resolve simplified 0.3 FormFieldConfig entries and legacy ProForm columns
 * into real ProForm schema columns. The returned hook is safe to call inside
 * SearchForm / ModalForm (they live under a PageRuntimeProvider).
 */
/** 解析简写字段与旧式 ProForm 列，输出交给 BetaSchemaForm；必须在 PageRuntimeProvider 内调用。 */
export function useProFormColumns(
  columns: FormColumnConfig[],
  options: UseProFormColumnsOptions = {},
): ProFormColumnsType<any, any>[] {
  const ctx = useActionContext();
  const message = useFeedback();
  const [resolved, setResolved] = useState<Record<string, FormFieldOption[]>>({});
  const simpleFields = columns.filter(isSimpleFormField);
  const resolverFields = simpleFields.filter(
    (field): field is FormFieldConfig & {
      options: (requestCtx: ActionRequestContext) => FormFieldOption[] | Promise<FormFieldOption[]>;
    } => typeof field.options === 'function',
  );
  const signature = resolverFields.map((field) => field.name).join('|');

  // Re-run option resolvers when submitted form values or requestList data change.
  // (These are stable state slices from the Zustand runtime.)
  useEffect(() => {
    if (!resolverFields.length) return;
    let cancelled = false;
    void (async () => {
      for (const field of resolverFields) {
        try {
          const next = await field.options(ctx);
          if (!cancelled) {
            setResolved((previous) => ({
              ...previous,
              [field.name]: Array.isArray(next) ? next : [],
            }));
          }
        } catch {
          if (!cancelled) {
            setResolved((previous) => ({ ...previous, [field.name]: [] }));
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signature, ctx.formData, ctx.listData, ctx.dataSource, ctx.record]);

  return useMemo(() => {
    const datas = options.datas ?? ctx.listData;
    const defaultStyle =
      options.variant === 'search' ? { minWidth: 200 } : { width: '100%' };
    const built = columns.map((column) => {
      if (isSimpleFormField(column)) {
        const staticOptions =
          typeof column.options === 'function'
            ? resolved[column.name] ?? []
            : column.options;
        const valueType =
          column.valueType === 'number'
            ? 'digit'
            : column.valueType === 'select'
              ? 'select'
              : 'text';
        return {
          dataIndex: column.name,
          title: column.label,
          valueType,
          initialValue: column.initialValue,
          fieldProps: {
            ...(staticOptions ? { options: staticOptions } : {}),
            ...(column.placeholder ? { placeholder: column.placeholder } : {}),
            style: { ...defaultStyle },
          },
          formItemProps: column.required
            ? {
                rules: [
                  {
                    required: true,
                    message: `请填写${
                      typeof column.label === 'string' ? column.label : column.name
                    }`,
                  },
                ],
              }
            : undefined,
        } as ProFormColumnsType<any, any>;
      }
      const pro = { ...(column as ProFormColumnsType<any, any>) };
      if (typeof pro.valueEnum === 'function') {
        pro.valueEnum = (pro.valueEnum as (input: unknown[]) => unknown)(datas) as typeof pro.valueEnum;
      }
      if (pro.request !== undefined) {
        pro.request = wrapFieldRequest(pro.request, ctx, message) as typeof pro.request;
      }
      if (pro.fieldProps && typeof pro.fieldProps === 'object') {
        const fieldProps = pro.fieldProps as Record<string, unknown>;
        pro.fieldProps = {
          ...defaultStyle,
          ...fieldProps,
          style: {
            ...defaultStyle,
            ...((fieldProps.style as Record<string, unknown> | undefined) ?? {}),
          },
        };
      } else if (pro.fieldProps === undefined) {
        pro.fieldProps = { ...defaultStyle };
      }
      return pro;
    });
    return built;
  }, [columns, options.variant, options.datas, ctx, resolved]);
}
