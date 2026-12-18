import type {
  ActionRequest,
  ActionRequestContext,
  ExecuteRequestOptions,
  RequestDescriptor,
  RequestOptions,
  RequestResult,
  RequestTransport,
} from './types';

/**
 * 统一请求层：描述对象请求和函数请求都归一化为 RequestResult。
 * - 错误不抛出，统一返回 { ok: false, error, message }，由动作组件决定是否提示；
 * - 所有请求都透传 AbortSignal 与可选的页面级 transport；
 * - 旧 requestPreProcess / requestPostProcess 仅在表单字段适配层兼容。
 */
const defaultTransport: RequestTransport = (url, options) => {
  const { responseType: _responseType, ...init } = options;
  return fetch(url, {
    ...init,
    method: init.method || 'GET',
    body: init.body as BodyInit | undefined,
  });
};

let transport: RequestTransport = defaultTransport;

/** Replace the fetch transport (tests, editor preview, host-specific clients). */
export const setRequestTransport = (next: RequestTransport): void => {
  transport = next;
};

export const getRequestTransport = (): RequestTransport => transport;

export function isRequestResult(value: unknown): value is RequestResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'ok' in value &&
    typeof (value as { ok?: unknown }).ok === 'boolean'
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return '请求失败';
}

function appendQuery(
  url: string,
  query: Record<string, unknown> | undefined,
): string {
  if (!query) return url;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (!qs) return url;
  return `${url}${url.includes('?') ? '&' : '?'}${qs}`;
}

async function parseResponse(
  response: Response,
  responseType: RequestDescriptor['responseType'],
): Promise<unknown> {
  if (responseType === 'blob') return response.blob();
  if (responseType === 'text') return response.text();
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function filenameFromDisposition(value: string | null | undefined): string | undefined {
  // 兼容 filename*=UTF-8''编码名 与普通 filename="..."，供下载组件回退文件名。
  if (!value) return undefined;
  const utf8 = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(value)?.[1];
  const raw = utf8 ?? /filename\s*=\s*"?([^";]+)"?/i.exec(value)?.[1];
  if (!raw) return undefined;
  try {
    return decodeURIComponent(raw.trim());
  } catch {
    return raw.trim();
  }
}

async function executeDescriptor<T>(
  request: RequestDescriptor,
  ctx: ActionRequestContext,
  executeOptions?: ExecuteRequestOptions,
): Promise<RequestResult<T>> {
  // 描述对象请求：URL / query / headers / body 都允许由当前上下文动态生成。
  const url = appendQuery(
    typeof request.url === 'function' ? request.url(ctx) : request.url,
    typeof request.query === 'function' ? request.query(ctx) : request.query,
  );
  const method = (request.method || 'GET').toUpperCase();
  const headers =
    typeof request.headers === 'function'
      ? request.headers(ctx)
      : request.headers || {};
  let body =
    typeof request.body === 'function' ? request.body(ctx) : request.body;

  const init: RequestOptions = {
    method,
    headers: { ...headers },
  };
  if (executeOptions?.signal) init.signal = executeOptions.signal;

  if (method !== 'GET' && method !== 'HEAD' && body !== undefined) {
    if (
      typeof body === 'string' ||
      body instanceof FormData ||
      body instanceof Blob ||
      body instanceof URLSearchParams ||
      body instanceof ArrayBuffer
    ) {
      init.body = body;
    } else {
      init.body = JSON.stringify(body);
      if (!init.headers || !Object.keys(init.headers).some((k) => k.toLowerCase() === 'content-type')) {
        init.headers = { ...(init.headers || {}), 'Content-Type': 'application/json' };
      }
    }
  }

  let response: Response;
  try {
    if (executeOptions?.signal?.aborted) {
      return { ok: false, error: executeOptions.signal.reason ?? new Error('aborted'), message: '已取消' };
    }
    const activeTransport = executeOptions?.transport ?? transport;
    response = await activeTransport(url, init);
  } catch (error) {
    if (executeOptions?.signal?.aborted) {
      return { ok: false, error, message: '已取消' };
    }
    return { ok: false, error, message: errorMessage(error) };
  }

  if (!response.ok) {
    let payload: unknown;
    try {
      const text = await response.text();
      payload = text ? JSON.parse(text) : undefined;
    } catch {
      payload = undefined;
    }
    const messageFromBody =
      typeof payload === 'object' && payload !== null
        ? (payload as { message?: unknown; error?: unknown }).message ??
          (typeof (payload as { error?: unknown }).error === 'string'
            ? (payload as { error?: string }).error
            : undefined)
        : undefined;
    return {
      ok: false,
      error: payload,
      message:
        typeof messageFromBody === 'string'
          ? messageFromBody
          : response.statusText || `HTTP ${response.status}`,
    };
  }

  try {
    let raw = await parseResponse(
      response,
      request.responseType || 'json',
    );
    if (request.responseType === 'blob' && raw instanceof Blob) {
      // blob 响应：把 Content-Disposition 解析出的文件名与原始头挂在 Blob 上。
      const contentDisposition = response.headers?.get?.('content-disposition');
      const filename = filenameFromDisposition(contentDisposition);
      if (contentDisposition) {
        try {
          Object.defineProperty(raw, 'contentDisposition', {
            value: contentDisposition,
            enumerable: true,
            configurable: true,
          });
        } catch {
          // ignore non-extensible blobs
        }
      }
      if (filename) {
        try {
          Object.defineProperty(raw, 'filename', {
            value: filename,
            enumerable: true,
            configurable: true,
          });
        } catch {
          // Some Blob implementations are not extensible; callers can still pass fileName.
        }
      }
    }
    const data = request.transform ? request.transform(raw, ctx) : raw;
    return { ok: true, data: data as T };
  } catch (error) {
    return { ok: false, error, message: errorMessage(error) };
  }
}

/**
 * The single request contract for both object descriptors and function requests.
 * Function requests always receive the complete action context.
 */
export async function executeRequest<T = unknown>(
  request: ActionRequest<T>,
  ctx: ActionRequestContext,
  options?: ExecuteRequestOptions,
): Promise<RequestResult<T>> {
  // 入口先检查取消信号；描述对象走 executeDescriptor，函数请求直接执行并包一层结果。
  try {
    if (options?.signal?.aborted) {
      return { ok: false, error: options.signal.reason ?? new Error('aborted'), message: '已取消' };
    }
    if (typeof request === 'function') {
      const raw = await request(options?.signal ? { ...ctx, signal: options.signal } : ctx);
      return isRequestResult(raw)
        ? (raw as RequestResult<T>)
        : { ok: true, data: raw as T };
    }
    return await executeDescriptor<T>(request, ctx, options);
  } catch (error) {
    return { ok: false, error, message: errorMessage(error) };
  }
}
