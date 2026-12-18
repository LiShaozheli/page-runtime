import { BetaSchemaForm } from '@ant-design/pro-components/form';
import type { ProFormInstance } from '@ant-design/pro-components/form';
import { Button } from 'antd';
import type { FC } from 'react';
import { useId, useRef, useState } from 'react';
import type { FormColumnConfig } from '../../runtime/pageConfig';
import { useActionContext } from '../../runtime/store';
import type { ActionRequestContext } from '../../runtime/types';
import { useFeedback } from '../feedback';
import { useProFormColumns } from '../forms/formSchema';
import { actionErrorText, downloadBlob, runAction } from './shared';
import type { DownloadExcelConfig } from './types';

/**
 * 导出动作：支持普通按钮与“下载前 ProForm 表单”两种模式。
 * 表单值 / beforeDownload 返回值成为本次 ctx.arg；文件名优先级：显式 fileName → getFilename → Content-Disposition；
 * preview=true 时新窗口打开，否则触发浏览器下载。
 */
export const DownloadExcel: FC<DownloadExcelConfig> = ({
  text = '导出',
  request,
  buttonType = 'link',
  fileName,
  columns,
  mode,
  formProps,
  modalTitle,
  modalProps,
  buttonProps,
  disabled,
  beforeDownload,
  getFilename,
  preview = false,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [loading, setLoading] = useState(false);
  const formRef = useRef<ProFormInstance>(undefined);
  const formName = `download-form-${useId().replace(/:/g, '')}`;
  const rawColumns =
    columns ??
    ((formProps as { columns?: FormColumnConfig[] } | undefined)?.columns ?? []);
  const hasForm = mode === 'ModalForm' || rawColumns.length > 0;
  const proColumns = useProFormColumns(rawColumns, { variant: 'modal' });
  const disabledValue =
    typeof disabled === 'function' ? disabled(ctx) : disabled;

  const download = async (
    formValues?: Record<string, unknown>,
  ): Promise<boolean> => {
    let arg: unknown = formValues ?? ctx.record ?? ctx.dataSource;
    if (beforeDownload) {
      const next = await beforeDownload(ctx, arg);
      if (next === false || next === null || next === undefined) return false;
      if (
        typeof next === 'object' &&
        next !== null &&
        'arg' in next
      ) {
        arg = (next as { arg: unknown }).arg;
      } else if (
        typeof next === 'object' &&
        next !== null &&
        'param' in next
      ) {
        arg = (next as { param: unknown }).param;
      } else {
        arg = next;
      }
    }
    setLoading(true);
    try {
      const result = await runAction(request, ctx, arg, {
        refreshOnSuccess,
        onSuccess,
      });
      if (!result.ok) {
        message.error(actionErrorText(result));
        return false;
      }
      const effectiveCtx: ActionRequestContext = { ...ctx, arg };
      let nameOverride =
        typeof fileName === 'function' ? fileName(effectiveCtx) : fileName;
      if (!nameOverride && getFilename && result.data instanceof Blob) {
        const raw = (result.data as Blob & { contentDisposition?: string })
          .contentDisposition;
        if (raw) nameOverride = getFilename(raw);
      }
      const saved = downloadBlob(result.data, nameOverride, effectiveCtx, {
        preview,
      });
      if (!saved) {
        message.error('导出结果不是文件数据');
        return false;
      }
      return true;
    } finally {
      setLoading(false);
    }
  };

  if (hasForm) {
    const { columns: _ignoredColumns, ...restFormProps } =
      (formProps as Record<string, unknown> | undefined) ?? {};
    return (
      <BetaSchemaForm
        layoutType="ModalForm"
        layout="horizontal"
        name={formName}
        formRef={formRef}
        {...restFormProps}
        onFinish={async (values: Record<string, unknown>) => await download(values)}
        {...(modalProps as Record<string, unknown> | undefined)}
        modalProps={{
          destroyOnHidden: true,
          ...(modalProps || {}),
          title: modalTitle ?? '导出Excel',
        }}
        trigger={
          <Button
            {...buttonProps}
            type={buttonType}
            loading={loading}
            disabled={disabledValue}
          >
            {text}
          </Button>
        }
        width={(formProps?.width as number | undefined) ?? 500}
        labelCol={{ span: 6 }}
        wrapperCol={{ span: 18 }}
        columns={proColumns}
      />
    );
  }

  return (
    <Button
      {...buttonProps}
      type={buttonType}
      loading={loading}
      disabled={disabledValue}
      onClick={() => {
        void download();
      }}
    >
      {text}
    </Button>
  );
};

export default DownloadExcel;
