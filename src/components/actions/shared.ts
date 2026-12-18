import type { ActionRequest, ActionRequestContext, RequestResult } from '../../runtime/types';
import { executeRequest } from '../../runtime/request';
import type { ActionBehavior } from './types';

/**
 * Run an action request and apply the unified success policy:
 * onSuccess only after ok, refresh only when explicitly requested.
 */
export async function runAction<T = unknown>(
  request: ActionRequest<T>,
  ctx: ActionRequestContext,
  arg: unknown,
  behavior: Pick<ActionBehavior<T>, 'refreshOnSuccess' | 'onSuccess'> = {},
): Promise<RequestResult<T>> {
  const effectiveCtx: ActionRequestContext = { ...ctx, arg };
  const result = await executeRequest<T>(request, effectiveCtx, {
    transport: ctx.runtime.transport,
  });
  if (!result.ok) return result;
  await behavior.onSuccess?.(result, effectiveCtx);
  if (behavior.refreshOnSuccess) await effectiveCtx.refresh();
  return result;
}

export function actionErrorText(result: Extract<RequestResult, { ok: false }>): string {
  return result.message || '操作失败';
}

export function downloadBlob(
  data: unknown,
  fileName?: string | ((ctx: ActionRequestContext) => string),
  ctx?: ActionRequestContext,
  options?: { preview?: boolean },
): string | null {
  let blob: Blob | undefined;
  let inferredName = 'download';
  if (data instanceof Blob) {
    blob = data;
    const attached = (data as { filename?: unknown }).filename;
    if (typeof attached === 'string' && attached) inferredName = attached;
  } else if (
    typeof data === 'object' &&
    data !== null &&
    (data as { blob?: unknown }).blob instanceof Blob
  ) {
    blob = (data as { blob: Blob }).blob;
    const name = (data as { filename?: unknown }).filename;
    if (typeof name === 'string') inferredName = name;
  }
  if (!blob) return null;
  const name =
    (typeof fileName === 'function' ? (ctx ? fileName(ctx) : inferredName) : fileName) ||
    inferredName;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  if (options?.preview) {
    anchor.target = '_blank';
  } else {
    anchor.download = name;
  }
  anchor.click();
  URL.revokeObjectURL(url);
  return name;
}
