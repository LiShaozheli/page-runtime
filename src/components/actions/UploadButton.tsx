import { UploadOutlined } from '@ant-design/icons';
import { BetaSchemaForm } from '@ant-design/pro-components/form';
import type { ProFormInstance } from '@ant-design/pro-components/form';
import { Button, Modal, Upload } from 'antd';
import type { UploadFile } from 'antd';
import type { FC } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { useFeedback } from '../feedback';
import { useProFormColumns } from '../forms/formSchema';
import { actionErrorText, downloadBlob, runAction } from './shared';
import type { UploadButtonConfig } from './types';

type TemplateEntry = {
  text: string;
  fileName?: string;
  request: UploadButtonConfig['uploadRequest'];
};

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
  };

  const openModal = () => {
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
        onOk={submit}
        onCancel={() => setOpen(false)}
        okText="上传"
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
        {resultPreview}
      </Modal>
    </>
  );
};

export default UploadButton;
