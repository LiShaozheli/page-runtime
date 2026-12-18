import { UploadOutlined } from '@ant-design/icons';
import { BetaSchemaForm } from '@ant-design/pro-components/form';
import type { ProFormInstance } from '@ant-design/pro-components/form';
import { Button, Modal, Progress, Upload } from 'antd';
import type { UploadFile } from 'antd';
import type { FC } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { useFeedback } from '../feedback';
import { useProFormColumns } from '../forms/formSchema';
import { executeRequest } from '../../runtime/request';
import { actionErrorText, downloadBlob, runAction } from './shared';
import type { UploadButtonConfig } from './types';

type TemplateEntry = {
  text: string;
  fileName?: string;
  request: UploadButtonConfig['uploadRequest'];
};

/**
 * 上传按钮流程：选文件 → 类型/大小校验 → 简单确认 → ProForm 附加表单校验 → confirmRequest 二次确认
 * → 上传 → 可选 polling 进度轮询 → 完成/失败提示。
 * schemaForm 模式下 ctx.arg 为 { file, files, fieldsValue, ...fieldsValue }；有 polling 时上传成功后保持弹窗直到轮询完成。
 */
type UploadProgressInfo = {
  total?: number;
  success?: number;
  fail?: number;
  status?: string;
  errors?: unknown[];
};

function unwrapUploadProgress(data: unknown): UploadProgressInfo {
  if (data && typeof data === 'object' && 'data' in data) {
    const nested = (data as { data?: unknown }).data;
    if (nested && typeof nested === 'object') return nested as UploadProgressInfo;
  }
  return (data && typeof data === 'object' ? data : {}) as UploadProgressInfo;
}

export const UploadButton: FC<UploadButtonConfig> = ({
  text = '导入文件',
  title,
  modalTitle,
  modalWidth,
  buttonType = 'link',
  accept,
  mimeTypes,
  multiple = false,
  maxCount,
  maxSizeMB,
  templates = [],
  templateList = [],
  uploadTitle = '选择文件',
  schemaForm,
  confirmBeforeUpload = false,
  confirmTitle,
  confirmRequest,
  confirmRequestTitle,
  confirmWidth,
  polling,
  showInfoBox = false,
  trigger = false,
  buttonProps,
  modalProps,
  uploadRequest,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [confirmModal, confirmContextHolder] = Modal.useModal();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [infoResult, setInfoResult] = useState<unknown>();
  const [phase, setPhase] = useState<'confirm' | 'polling' | 'done'>('confirm');
  const [progress, setProgress] = useState<UploadProgressInfo | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stoppedRef = useRef(false);
  const formRef = useRef<ProFormInstance>(undefined);
  const allowed = accept ?? mimeTypes ?? [];
  const isMultiple = multiple || (maxCount !== undefined && maxCount > 1);
  const proColumns = useProFormColumns(schemaForm?.columns ?? [], {
    variant: 'modal',
  });

  useEffect(() => {
    if (open && schemaForm?.value) {
      formRef.current?.setFieldsValue(schemaForm.value);
    }
  }, [open, schemaForm?.value]);

  useEffect(
    () => () => {
      stoppedRef.current = true;
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    },
    [],
  );

  const stopPolling = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const closeModal = () => {
    stopPolling();
    stoppedRef.current = true;
    setOpen(false);
    setLoading(false);
    setPhase('confirm');
    setProgress(null);
  };

  const allTemplates: TemplateEntry[] = [
    ...templates.map((item) => ({
      text: item.text,
      fileName: item.fileName,
      request: item.request,
    })),
    ...templateList.map((item) => ({
      text: item.fileName,
      fileName: item.fileName,
      request: item.request,
    })),
  ];

  const validateFile = (file: File): boolean => {
    if (allowed.length) {
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      const normalized = allowed.map((item) =>
        item.replace(/^\./, '').toLowerCase(),
      );
      if (!normalized.includes(extension)) {
        message.error(`文件上传只支持${allowed.join(',')}类型`);
        return false;
      }
    }
    if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
      message.error(`文件大小不能超过 ${maxSizeMB} MB`);
      return false;
    }
    return true;
  };

  const confirmUpload = async (file: File): Promise<boolean> => {
    if (!confirmBeforeUpload) return true;
    return await new Promise<boolean>((resolve) => {
      confirmModal.confirm({
        title: confirmTitle ?? '请确认上传文件',
        content: `《${file.name}》`,
        okText: '确认',
        cancelText: '取消',
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });
  };

  const submit = async () => {
    type UploadFileObject = NonNullable<(typeof fileList)[number]['originFileObj']>;
    const files = fileList
      .map((item) => item.originFileObj)
      .filter((item): item is UploadFileObject => item !== undefined);
    if (!files.length) {
      message.info('请先选择文件');
      return;
    }
    for (const file of files) {
      if (!validateFile(file)) return;
    }
    const file = files[0];
    if (!(await confirmUpload(file))) return;

    let fieldsValue: Record<string, unknown> | undefined;
    if (schemaForm) {
      try {
        await formRef.current?.validateFields();
      } catch {
        return;
      }
      const rawValues = formRef.current?.getFieldsValue() as
        | Record<string, unknown>
        | undefined;
      const merged = { ...(schemaForm.value ?? {}), ...(rawValues ?? {}) };
      fieldsValue = schemaForm.processingParams?.(merged) ?? merged;
    }

    const arg = schemaForm
      ? {
          ...(fieldsValue ?? {}),
          fieldsValue,
          file,
          files,
        }
      : isMultiple
        ? files
        : file;
    if (confirmRequest) {
      const confirmResult = await runAction(confirmRequest, ctx, {
        file,
        files,
        fieldsValue,
        ...(fieldsValue ?? {}),
      });
      if (!confirmResult.ok) {
        message.error(actionErrorText(confirmResult));
        return;
      }
      const payload = confirmResult.data as
        | { data?: React.ReactNode; disabled?: boolean }
        | React.ReactNode;
      let content: React.ReactNode;
      let disabled = false;
      if (
        payload &&
        typeof payload === 'object' &&
        !Array.isArray(payload) &&
        ('data' in payload || 'disabled' in payload)
      ) {
        const wrapped = payload as { data?: React.ReactNode; disabled?: boolean };
        content = wrapped.data;
        disabled = Boolean(wrapped.disabled);
      } else {
        content = payload as React.ReactNode;
      }
      const confirmed = await new Promise<boolean>((resolve) => {
        confirmModal.confirm({
          title: confirmRequestTitle ?? '请确认上传文件',
          content,
          width: confirmWidth,
          okText: '确认',
          cancelText: '取消',
          okButtonProps: { disabled },
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });
      if (!confirmed) return;
    }

    const effectiveCtx = { ...ctx, arg };
    if (!polling) {
      setLoading(true);
      const result = await runAction(uploadRequest, ctx, arg, {
        refreshOnSuccess,
        onSuccess,
      });
      setLoading(false);
      if (!result.ok) {
        setInfoResult(result.error ?? result.message);
        message.error(actionErrorText(result));
        return;
      }
      setOpen(false);
      setFileList([]);
      setInfoResult(undefined);
      return;
    }

    setLoading(true);
    const uploadResult = await runAction(uploadRequest, ctx, arg, {});
    setLoading(false);
    if (!uploadResult.ok) {
      setInfoResult(uploadResult.error ?? uploadResult.message);
      message.error(actionErrorText(uploadResult));
      return;
    }
    stoppedRef.current = false;
    setPhase('polling');
    setProgress({ total: 0, success: 0, fail: 0, status: 'SENDING' });
    let finished = false;
    let consecutiveErrors = 0;
    const pollOnce = async (): Promise<void> => {
      // 上传任务轮询：连续 3 次失败停止并提示；status 为 SUCCESS/FAILED 或成功+失败达到总数即完成。
      if (stoppedRef.current) return;
      const result = await executeRequest(polling.request, effectiveCtx, {
        transport: ctx.runtime.transport,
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
      const info = unwrapUploadProgress(result.data);
      const total = Number(info.total ?? 0);
      const success = Number(info.success ?? 0);
      const fail = Number(info.fail ?? 0);
      setProgress({ ...info, total, success, fail });
      polling.onData?.(result.data, effectiveCtx);
      const done =
        info.status === 'SUCCESS' ||
        info.status === 'FAILED' ||
        (total > 0 && success + fail >= total);
      if (!done) return;
      finished = true;
      stopPolling();
      setPhase('done');
      await onSuccess?.(
        { ok: true, data: result.data } as never,
        effectiveCtx,
      );
      if (refreshOnSuccess) await effectiveCtx.refresh();
    };
    await pollOnce();
    if (!stoppedRef.current && !finished) {
      timerRef.current = setInterval(() => {
        void pollOnce();
      }, polling.intervalMs ?? 800);
    }
  };

  const openModal = () => {
    stoppedRef.current = false;
    setPhase('confirm');
    setProgress(null);
    setFileList([]);
    setInfoResult(undefined);
    setOpen(true);
  };

  const triggerButton = trigger ? (
    <a onClick={openModal}>{text}</a>
  ) : (
    <Button {...buttonProps} type={buttonType} onClick={openModal}>
      {text}
    </Button>
  );

  const resultPreview =
    infoResult !== undefined && showInfoBox ? (
      <div
        data-testid="upload-info-box"
        style={{
          marginTop: 14,
          width: '100%',
          maxHeight: 150,
          overflowY: 'auto',
          backgroundColor: '#F0F2F5',
          padding: '4px 11px',
        }}
      >
        {Array.isArray(infoResult)
          ? infoResult.map((item, index) => (
              <p key={index} style={{ margin: 0 }}>
                {typeof item === 'string' ? item : JSON.stringify(item)}
              </p>
            ))
          : typeof infoResult === 'object' && infoResult !== null
            ? Object.entries(infoResult as Record<string, unknown>).map(
                ([key, value]) => (
                  <p key={key} style={{ margin: 0 }}>
                    {key}:{' '}
                    {typeof value === 'string' ? value : JSON.stringify(value)}
                  </p>
                ),
              )
            : (
                <p style={{ margin: 0 }}>{String(infoResult)}</p>
              )}
      </div>
    ) : null;

  return (
    <>
      {confirmContextHolder}
      {triggerButton}
      <Modal
        title={title ?? modalTitle ?? '导入文件'}
        open={open}
        confirmLoading={loading}
        okButtonProps={{ disabled: phase === 'polling' }}
        onOk={() => {
          if (phase === 'done') {
            setOpen(false);
            setFileList([]);
            setInfoResult(undefined);
            setPhase('confirm');
            setProgress(null);
          } else {
            void submit();
          }
        }}
        onCancel={closeModal}
        okText={phase === 'done' ? '完成' : '上传'}
        cancelText="取消"
        width={modalWidth}
        destroyOnHidden
        {...(modalProps as Record<string, unknown> | undefined)}
      >
        {schemaForm ? (
          <BetaSchemaForm
            layoutType="Form"
            layout="horizontal"
            formRef={formRef}
            columns={proColumns}
            submitter={false}
            labelCol={schemaForm.labelCol ?? { span: 6 }}
            wrapperCol={schemaForm.wrapperCol ?? { span: 18 }}
            initialValues={schemaForm.value}
          />
        ) : null}
        {allTemplates.length ? (
          <div style={{ marginBottom: 12 }}>
            {allTemplates.map((template) => (
              <Button
                key={template.text}
                type="link"
                size="small"
                onClick={async () => {
                  const result = await runAction(
                    template.request,
                    ctx,
                    ctx.dataSource,
                  );
                  if (!result.ok) {
                    message.error(actionErrorText(result));
                    return;
                  }
                  if (!downloadBlob(result.data, template.fileName, ctx)) {
                    message.error('模板结果不是文件数据');
                  }
                }}
              >
                {template.text}
              </Button>
            ))}
          </div>
        ) : null}
        <Upload
          accept={allowed.map((ext) => `.${ext.replace(/^\./, '')}`).join(',')}
          maxCount={isMultiple ? maxCount ?? undefined : 1}
          multiple={isMultiple}
          fileList={fileList}
          beforeUpload={() => false}
          onChange={({ fileList: next }) => setFileList(next)}
        >
          <Button icon={<UploadOutlined />}>{uploadTitle}</Button>
        </Upload>
        {phase !== 'confirm' ? (
          <div data-testid="upload-progress" style={{ marginTop: 12 }}>
            <Progress
              percent={
                progress && progress.total
                  ? Math.min(
                      100,
                      Math.round(
                        (((progress.success ?? 0) + (progress.fail ?? 0)) /
                          progress.total) *
                          100,
                      ),
                    )
                  : 0
              }
              status={progress?.status === 'FAILED' ? 'exception' : undefined}
            />
            <p style={{ margin: '6px 0' }}>
              上传任务：成功 {progress?.success ?? 0} / 失败 {progress?.fail ?? 0} / 共{' '}
              {progress?.total ?? 0} 条
            </p>
            {progress?.errors?.length ? (
              <div style={{ maxHeight: 100, overflowY: 'auto', background: '#F0F2F5', padding: '4px 11px' }}>
                {progress.errors.map((error, index) => (
                  <p key={index} style={{ margin: 0 }}>
                    {index + 1}. {typeof error === 'string' ? error : JSON.stringify(error)}
                  </p>
                ))}
              </div>
            ) : null}
            {phase === 'done' ? <p data-testid="upload-done">上传任务完成</p> : null}
          </div>
        ) : null}
        {resultPreview}
      </Modal>
    </>
  );
};

export default UploadButton;
