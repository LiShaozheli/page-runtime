import { message } from 'antd';
import type { MessageInstance } from 'antd/lib/message/interface';
import { isFunction } from 'lodash-es';

/**
 * Minimal request options understood by the runtime. This is intentionally a
 * superset of fetch options so hosts can pass extra metadata through.
 */
export type RequestOptions = {
  method?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  [key: string]: any;
};

export type RequestResult<T = any> = { error: boolean; data?: T; message?: string };

export type requestFunType<T> = (
  params: any,
  option?: RequestOptions,
  message?: MessageInstance,
) => Promise<T>;

export type requestObjType<T = { error: boolean; data?: any }> = {
  /** Request URL. Can be absolute or relative to the current origin. */
  url: string;
  /** Optional path / query suffix builder. */
  pathParams?: (
    params: Record<string, any>,
    props: Record<string, any>,
    message: MessageInstance,
  ) => string;
  /** Transform the payload before sending. Return { error: true } to skip the request. */
  requestPreProcess?: (
    params: Record<string, any>,
    props: Record<string, any>,
    message: MessageInstance,
  ) => { body: any; params: any } | Record<string, any> | { error: boolean; data: any };
  /** Transform the response after receiving it. */
  requestPostProcess?: (
    data: any,
    arg: any,
    message: MessageInstance,
  ) => { error: boolean; data?: any } | T | any;
} & RequestOptions;

export type requestType<T = { error: boolean; data?: any }> = requestFunType<T> | requestObjType<T>;

/** A transport function can be swapped by the host (e.g. axios, tRPC, mock). */
export type RequestTransport = (
  url: string,
  options: RequestOptions & { data?: any; params?: any },
) => Promise<{ error: boolean; data?: any; message?: string }>;

const defaultTransport: RequestTransport = async (url, options) => {
  const { method = 'POST', headers = {}, data, params, ...rest } = options;
  let finalUrl = url;
  if (params && typeof params === 'object') {
    const usp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      if (Array.isArray(v)) v.forEach((item) => usp.append(k, String(item)));
      else usp.append(k, String(v));
    });
    const qs = usp.toString();
    if (qs) finalUrl += (finalUrl.includes('?') ? '&' : '?') + qs;
  }
  const isGet = String(method || 'GET').toUpperCase() === 'GET';
  const body = isGet || data === undefined ? undefined : (typeof data === 'string' || data instanceof FormData) ? data : JSON.stringify(data);
  const res = await fetch(finalUrl, {
    method: String(method || 'GET').toUpperCase(),
    headers: { 'Content-Type': 'application/json', ...headers },
    body,
    ...rest,
  });
  const text = await res.text();
  let payload: any = text;
  try { payload = text ? JSON.parse(text) : undefined; } catch { /* keep text */ }
  if (!res.ok) {
    return { error: true, data: payload, message: payload?.message || `HTTP ${res.status}` };
  }
  // If the backend already returns { error, data }, keep that envelope.
  if (payload && typeof payload === 'object' && 'error' in payload) return payload;
  return { error: false, data: payload };
};

let transport: RequestTransport = defaultTransport;
/** Replace the default fetch transport with your own client. */
export const setRequestTransport = (next: RequestTransport) => { transport = next; };
/** Read the current transport (useful for previews/tests that temporarily swap it). */
export const getRequestTransport = (): RequestTransport => transport;

export type quickRquestType = <T = { error: boolean; data?: any }>(
  request: requestType<T>,
  /** Payload passed to a function request, or to a config request's pre-processor. */
  params?: any,
  /** Extra context passed to pre/post processors. */
  postRequestParams?: any,
  option?: RequestOptions,
) => Promise<T>;

export const quickRquest = async <T = { error: boolean; data?: any }>(
  request: requestType<T>,
  arg?: any,
  postRequestParams?: any,
  option?: RequestOptions,
): Promise<T> => {
  if (isFunction(request)) {
    return await request(arg, option, message);
  }

  const {
    method = 'POST',
    url,
    requestPreProcess,
    requestPostProcess,
    pathParams,
    ...options
  } = request;

  const urlParams = pathParams?.(arg, postRequestParams, message);
  const newUrl = urlParams ? `${url}${urlParams}` : url;

  const raw = requestPreProcess?.(arg, postRequestParams, message);
  const requestData: any = raw;
  if (requestData && 'error' in requestData && requestData.error) return requestData as T;

  let data: any = undefined;
  let params: any = undefined;
  if (requestData && 'body' in requestData && 'params' in requestData) {
    data = requestData.body;
    params = requestData.params;
  } else if (String(method).toUpperCase() === 'POST') {
    data = requestData || arg;
  } else {
    params = requestData || arg;
  }

  const mergedHeaders = {
    'Content-Type': 'application/json',
    ...((option?.headers as Record<string, string>) || {}),
    ...((options?.headers as Record<string, string>) || {}),
  };
  const results: any = await transport(newUrl, {
    method,
    data,
    params,
    ...(option || {}),
    ...(options || {}),
    headers: mergedHeaders,
  });

  if (results?.error) return results as T;
  return (requestPostProcess?.(results, { params: arg, postRequestParams, requestData }, message) || results) as T;
};

/** Correctly spelled alias; quickRquest stays for backwards compatibility with the original SDK. */
export const quickRequest = quickRquest;
