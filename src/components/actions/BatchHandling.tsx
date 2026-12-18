import { Button, Modal, Progress } from 'antd';
import type { FC, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { executeRequest } from '../../runtime/request';
import { useActionContext } from '../../runtime/store';
import type { ActionRequestContext } from '../../runtime/types';
import { useFeedback } from '../feedback';
import { actionErrorText, runAction } from './shared';
import type { BatchHandlingConfig } from './types';

type ProgressInfo = {
  total?: number;
  success?: number;
  fail?: number;
  status?: string;
  errors?: unknown[];
};

/**
 * 批量处理动作：确认 → 可选 validate 警告确认 → 启动请求 → 可选进度轮询 → 完成刷新。
 * 没有 polling 时保持“一次请求 + onSuccess/refreshOnSuccess”；有 polling 时兼容直接对象或 { data: {...} } 信封。
 */
function unwrapProgress(data: unknown): ProgressInfo {
  if (data && typeof data === 'object' && 'data' in data) {
    const nested = (data as { data?: unknown }).data;
    if (nested && typeof nested === 'object') return nested as ProgressInfo;
  }
  return (data && typeof data === 'object' ? data : {}) as ProgressInfo;
}

export const BatchHandling: FC<BatchHandlingConfig> = ({
  text = '批量处理',
  title,
  modalTitle,
  buttonType = 'link',
  request,
  questionsTitle,
  validate,
  polling,
  refreshOnSuccess = false,
  onSuccess,
  onFinish,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [confirmModal, confirmContextHolder] = Modal.useModal();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<'confirm' | 'polling' | 'done'>('confirm');
  const [progress, setProgress] = useState<ProgressInfo | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stoppedRef = useRef(false);
  const count = ctx.selectedRows.length;
  const selectedRowsRef = useRef<unknown[]>(ctx.selectedRows);
  selectedRowsRef.current = ctx.selectedRows;
  const ctxRef = useRef<ActionRequestContext>(ctx);
  ctxRef.current = ctx;

  const stopPolling = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(
    () => () => {
      stoppedRef.current = true;
      stopPolling();
    },
    [],
  );

  const close = () => {
    stopPolling();
    stoppedRef.current = true;
    setOpen(false);
    setLoading(false);
    setPhase('confirm');
  };

  const openModal = () => {
    if (count === 0) {
      message.info('请先勾选数据');
      return;
    }
    stoppedRef.current = false;
    setPhase('confirm');
    setProgress(null);
    setOpen(true);
  };

  const checkValidate = async (): Promise<boolean> => {
    if (!validate) return true;
    const result = await runAction(validate, ctxRef.current, selectedRowsRef.current);
    if (!result.ok) {
      message.error(actionErrorText(result));
      return false;
    }
    const warnings = Array.isArray(result.data)
      ? result.data
      : result.data &&
          typeof result.data === 'object' &&
          Array.isArray((result.data as { data?: unknown }).data)
        ? ((result.data as { data: unknown[] }).data)
        : [];
    if (!warnings.length) return true;
    return await new Promise<boolean>((resolve) => {
      confirmModal.confirm({
        title: '处理前请确认',
        content: (
          <div data-testid="batch-warnings">
            {warnings.map((warning, index) => (
              <p key={index} style={{ margin: 0 }}>
                {typeof warning === 'string' ? warning : JSON.stringify(warning)}
              </p>
            ))}
          </div>
        ),
        okText: '继续处理',
        cancelText: '取消',
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });
  };

  const start = async () => {
    if (selectedRowsRef.current.length === 0) {
      message.info('请先勾选数据');
      return;
    }
    if (!(await checkValidate())) return;

    if (!polling) {
      setLoading(true);
      const result = await runAction(
        request,
        ctxRef.current,
        selectedRowsRef.current,
        { refreshOnSuccess, onSuccess },
      );
      setLoading(false);
      if (!result.ok) {
        message.error(actionErrorText(result));
        return;
      }
      setOpen(false);
      await onFinish?.();
      return;
    }

    setLoading(true);
    const startResult = await runAction(
      request,
      ctxRef.current,
      selectedRowsRef.current,
    );
    setLoading(false);
    if (!startResult.ok) {
      message.error(actionErrorText(startResult));
      return;
    }
    const rows = selectedRowsRef.current;
    setPhase('polling');
    setProgress({ total: rows.length, success: 0, fail: 0, status: 'SENDING' });
    let consecutiveErrors = 0;
    let finished = false;

    const pollOnce = async (): Promise<void> => {
      // 单次轮询：取消检查 → 请求 → 连续 3 次失败停止 → 更新进度 → 完成时触发 onSuccess / refresh / onFinish。
      if (stoppedRef.current) return;
      const effectiveCtx: ActionRequestContext = {
        ...ctxRef.current,
        arg: rows,
      };
      const result = await executeRequest(polling.request, effectiveCtx, {
        transport: ctxRef.current.runtime.transport,
      });
      if (stoppedRef.current) return;
      if (!result.ok) {
        consecutiveErrors += 1;
        if (consecutiveErrors >= 3) {
          stopPolling();
          setPhase('confirm');
          message.error(actionErrorText(result));
        }
        return;
      }
      consecutiveErrors = 0;
      const info = unwrapProgress(result.data);
      const total = Number(info.total ?? rows.length);
      const success = Number(info.success ?? 0);
      const fail = Number(info.fail ?? 0);
      const normalized: ProgressInfo = {
        ...info,
        total,
        success,
        fail,
      };
      setProgress(normalized);
      polling.onData?.(result.data, effectiveCtx);
      const done =
        info.status === 'SUCCESS' ||
        info.status === 'FAILED' ||
        (total > 0 && success + fail >= total);
      if (!done) return;
      finished = true;
      stopPolling();
      setPhase('done');
      const finalResult = { ok: true as const, data: result.data };
      await onSuccess?.(finalResult as never, effectiveCtx);
      if (refreshOnSuccess) await effectiveCtx.refresh();
      await onFinish?.();
    };

    await pollOnce();
    if (!stoppedRef.current && !finished) {
      timerRef.current = setInterval(() => {
        void pollOnce();
      }, polling.intervalMs ?? 1000);
    }
  };

  const percent = progress
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            (((progress.success ?? 0) + (progress.fail ?? 0)) /
              Math.max(1, progress.total ?? count)) *
              100,
          ),
        ),
      )
    : 0;
  const titleText = modalTitle ?? title ?? '批量处理';
  const question: ReactNode =
    typeof questionsTitle === 'function'
      ? questionsTitle(ctx.selectedRows)
      : questionsTitle ?? `确认处理选中的 ${count} 条数据？`;

  return (
    <>
      {confirmContextHolder}
      <Button type={buttonType} disabled={count === 0} onClick={openModal}>
        {text}
      </Button>
      <Modal
        title={titleText}
        open={open}
        confirmLoading={loading}
        okButtonProps={{ disabled: phase === 'polling' }}
        onOk={() => {
          if (phase === 'confirm') {
            void start();
          } else if (phase === 'done') {
            close();
          }
        }}
        onCancel={close}
        okText="确定"
        cancelText="取消"
        destroyOnHidden
      >
        {phase === 'confirm' && !progress ? (
          question
        ) : (
          <div data-testid="batch-progress">
            <Progress
              percent={percent}
              status={progress?.status === 'FAILED' ? 'exception' : undefined}
            />
            <p style={{ marginTop: 12, marginBottom: 6 }}>
              发送条数：{progress?.total ?? 0}　成功条数：{progress?.success ?? 0}　失败条数：
              {progress?.fail ?? 0}
            </p>
            {progress?.errors?.length ? (
              <div
                style={{
                  maxHeight: 140,
                  overflowY: 'auto',
                  background: '#F0F2F5',
                  padding: '4px 11px',
                }}
              >
                {progress.errors.map((error, index) => (
                  <p key={index} style={{ margin: 0 }}>
                    {index + 1}. {typeof error === 'string' ? error : JSON.stringify(error)}
                  </p>
                ))}
              </div>
            ) : null}
            {phase === 'done' ? (
              <p style={{ marginTop: 8 }} data-testid="batch-done">
                批量处理完成
              </p>
            ) : null}
          </div>
        )}
      </Modal>
    </>
  );
};

export default BatchHandling;
