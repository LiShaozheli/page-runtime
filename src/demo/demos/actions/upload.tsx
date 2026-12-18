import { Space, Typography, message } from 'antd';
import { executeRequest } from '../../../index';
import type { ActionRequestContext, PageConfig } from '../../../index';
import type { DemoDefinition } from '../../types';

async function uploadFile(ctx: ActionRequestContext) {
  const arg = ctx.arg as File | File[] | undefined;
  const files = Array.isArray(arg) ? arg : arg ? [arg] : [];
  if (!files.length) {
    return { ok: false as const, error: null, message: '请先选择文件' };
  }
  const formData = new FormData();
  for (const file of files) formData.append('file', file, file.name);
  return executeRequest<{ uploaded: boolean; name: string; size: number }>(
    { url: '/api/demo/upload', method: 'POST', body: formData },
    ctx,
  );
}

async function uploadFileWithForm(ctx: ActionRequestContext) {
  const arg = ctx.arg as
    | { file?: File; fieldsValue?: Record<string, unknown> }
    | undefined;
  const file = arg?.file;
  if (!file) {
    return { ok: false as const, error: null, message: '请先选择文件' };
  }
  const formData = new FormData();
  formData.append('file', file, file.name);
  const batchName = arg?.fieldsValue?.batchName;
  if (batchName !== undefined) formData.append('batchName', String(batchName));
  return executeRequest<{ uploaded: boolean; name: string; size: number; batchName?: string }>(
    { url: '/api/demo/upload', method: 'POST', body: formData },
    ctx,
  );
}

async function uploadFileWithPolling(ctx: ActionRequestContext) {
  const arg = ctx.arg as File | File[] | undefined;
  const file = Array.isArray(arg) ? arg[0] : arg;
  if (!file) {
    return { ok: false as const, error: null, message: '请先选择文件' };
  }
  const formData = new FormData();
  formData.append('file', file, file.name);
  return executeRequest<{ uploaded: boolean; name: string; size: number; taskId: string }>(
    { url: '/api/demo/upload-start', method: 'POST', body: formData },
    ctx,
  );
}

const page: PageConfig = {
  name: 'upload-demo',
  title: '文件上传 UploadButton',
  content: [
    {
      type: 'node',
      render: () => (
        <Space orientation="vertical" style={{ marginBottom: 12 }}>
          <Typography.Text type="secondary">
            演示 accept（csv / txt）、maxSizeMB=1 大小校验、模板下载、FormData 上传与成功回显。
          </Typography.Text>
        </Space>
      ),
    },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'UploadButton',
          text: '上传文件',
          title: '上传文件（模板 / 大小校验）',
          accept: ['csv', 'txt'],
          maxSizeMB: 1,
          templates: [
            {
              text: '下载导入模板',
              request: { url: '/api/demo/template', method: 'GET', responseType: 'blob' },
            },
          ],
          uploadRequest: uploadFile,
          onSuccess: (result) => {
            const data = result.data as { name?: string; size?: number };
            message.success(`上传成功：${data.name ?? ''}（${data.size ?? 0} 字节）`);
          },
        },
        {
          type: 'UploadButton',
          text: '带批次信息上传',
          title: '上传文件（ProForm 附加表单）',
          accept: ['csv', 'txt'],
          schemaForm: {
            columns: [
              {
                dataIndex: 'batchName',
                title: '批次名称',
                fieldProps: { placeholder: '例如：2026-12 批次' },
                formItemProps: {
                  rules: [{ required: true, message: '请填写批次名称' }],
                },
              },
            ],
          },
          confirmRequest: {
            url: '/api/demo/upload-confirm',
            method: 'POST',
            body: (ctx: ActionRequestContext) => ctx.arg,
          },
          confirmRequestTitle: '上传前二次确认',
          uploadRequest: uploadFileWithForm,
          onSuccess: (result) => {
            const data = result.data as { name?: string; batchName?: string };
            message.success(`上传成功（带表单）：${data.name ?? ''} / ${data.batchName ?? ''}`);
          },
        },
        {
          type: 'UploadButton',
          text: '上传并轮询进度',
          title: '上传文件（进度轮询）',
          accept: ['csv', 'txt'],
          uploadRequest: uploadFileWithPolling,
          polling: {
            request: { url: '/api/demo/upload-progress', method: 'GET' },
            intervalMs: 300,
          },
          onSuccess: (result) => {
            const data = result.data as { success?: number; total?: number };
            message.success(`上传任务完成：${data.success ?? 0}/${data.total ?? 0}`);
          },
        },
      ],
    },
    {
      type: 'descriptions',
      fields: [
        { label: 'accept', value: () => '只接受 .csv / .txt' },
        { label: 'maxSizeMB', value: () => '超过 1 MB 在提交前拦截并提示错误' },
        { label: 'templates', value: () => '模板下载使用 Content-Disposition 返回的 upload-template.csv' },
      ],
    },
  ],
};

export const uploadDemo: DemoDefinition = {
  key: 'upload',
  group: '动作组件',
  label: '文件上传 UploadButton',
  description:
    'UploadButton：accept / maxSizeMB 校验、模板下载、FormData 上传到 mock transport、成功 / 失败提示（不含进度条）。',
  page,
};
