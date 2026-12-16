import type {
  ProFormInstance,
  ProFormColumnsType,
} from '@ant-design/pro-components';
import type { FormSchema } from '../typings';
import type { ButtonProps, ModalProps } from 'antd';
import type { ReactNode } from 'react';
import type { RequestOptions } from '../QuickRequest';
import type { DownloadValueType, ParentPropsType } from '../ReportPage/typing';
import type { requestObjType } from '../QuickRequest';

export type DowlondRequestType = (
  formData: {
    page?: number;
    pageSize?: number;
  } & Record<string, any>,
  option: RequestOptions,
) => Promise<DownloadValueType>;

type beforeDownloadParam =
  | {
      param: Record<string, any>;
      option: RequestOptions;
    }
  | false;

export type DownloadExcelProps = Omit<
  ButtonProps,
  'loading' | 'onClick' | 'disabled'
> & {
  request: DowlondRequestType | requestObjType;
  formData?: Record<string, any>;
  mode?: 'Button' | 'ModalForm';
  formProps?: { columns: ProFormColumnsType[] } & Omit<
    FormSchema,
    'layoutType' | 'onFinish' | 'columns'
  >;
  text?: ReactNode;
  modalTitle?: React.ReactNode;
  modalProps?: Omit<ModalProps, 'title' | 'open'>;
  fileName?: string | ((formData: Record<string, any>) => string);
  dataSource?: Record<string, any>;
  formRef?: ProFormInstance;
  /** 为 true 时文件只预览不打开 */
  preview?: boolean;
  disabled?: boolean | ((formData: any) => boolean);
  /**
   * 文件下载前对参数进行处理
   */
  beforeDownload?: (
    formData: {
      page?: number;
      pageSize?: number;
    } & Record<string, any>,
    option: RequestOptions,
    pageFormRef: ProFormInstance,
    modalFormData?: Record<string, any>,
  ) => Promise<beforeDownloadParam> | beforeDownloadParam;
  getFilename?: (contentDisposition: string) => string;
  parentProps?: ParentPropsType;
};
