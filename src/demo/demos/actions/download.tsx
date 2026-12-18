import { Typography, message } from 'antd';
import type { ActionRequestContext, PageConfig } from '../../../index';
import type { DemoDefinition } from '../../types';

const page: PageConfig = {
  name: 'download-demo',
  title: '导出与下拉菜单',
  content: [
    {
      type: 'node',
      render: () => (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
          演示显式 fileName 下载、Content-Disposition 默认文件名下载、DropdownButton 的命令 / 自定义 arg / 下载菜单项。
        </Typography.Paragraph>
      ),
    },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'DownloadExcel',
          text: '导出（显式 fileName）',
          request: { url: '/api/demo/download-explicit', method: 'GET', responseType: 'blob' },
          fileName: 'explicit-export.csv',
          onSuccess: () => {
            message.success('显式文件名下载完成');
          },
        },
        {
          type: 'DownloadExcel',
          text: '导出（读取响应头文件名）',
          request: { url: '/api/demo/download', method: 'GET', responseType: 'blob' },
          onSuccess: () => {
            message.success('响应头文件名下载完成');
          },
        },
        {
          type: 'DropdownButton',
          text: '更多操作',
          items: [
            {
              key: 'ping',
              label: '命令：发送默认参数',
              request: {
                url: '/api/demo/echo',
                method: 'POST',
                body: (ctx: ActionRequestContext) => ({ cmd: 'ping', formData: ctx.formData }),
              },
              onSuccess: (result) => {
                message.success(`命令结果：${JSON.stringify((result.data as { received?: unknown }).received)}`);
              },
            },
            {
              key: 'custom-arg',
              label: '命令：自定义 arg 覆盖',
              arg: (ctx: ActionRequestContext) => ({
                custom: '来自 arg 覆盖',
                dataSourceIsArray: Array.isArray(ctx.dataSource),
              }),
              request: {
                url: '/api/demo/echo',
                method: 'POST',
                body: (ctx: ActionRequestContext) => ctx.arg,
              },
              onSuccess: (result) => {
                message.success(`自定义参数结果：${JSON.stringify((result.data as { received?: unknown }).received)}`);
              },
            },
            {
              key: 'download',
              label: '下载：响应头文件名',
              request: { url: '/api/demo/download', method: 'GET', responseType: 'blob' },
              action: 'download',
            },
          ],
        },
      ],
    },
    {
      type: 'descriptions',
      fields: [
        { label: '显式文件名', value: () => 'DownloadExcel 的 fileName 优先于响应头' },
        { label: '响应头回退', value: () => '未给 fileName 时使用 Content-Disposition 中的 filename* 解码结果' },
        { label: '下拉菜单', value: () => 'action=command 走 onSuccess；action=download 自动下载；item.arg 可覆盖主参数' },
      ],
    },
  ],
};

export const downloadDemo: DemoDefinition = {
  key: 'download',
  group: '动作组件',
  label: '导出与下拉菜单',
  description:
    'DownloadExcel（显式文件名 / Content-Disposition 回退）与 DropdownButton（命令、自定义 arg、下载菜单项）。',
  page,
};
