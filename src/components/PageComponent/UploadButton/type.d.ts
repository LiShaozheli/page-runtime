import type { ButtonProps, ColProps, ModalProps } from 'antd';
import type {
  RcFile,
  ShowUploadListInterface,
  UploadChangeParam,
  UploadFile,
} from 'antd/lib/upload/interface';
import type { ProFormColumnsType, ProFormInstance } from '@ant-design/pro-components';
import type { RequestOptions } from '../QuickRequest';
import type { requestObjType } from '../QuickRequest';
import type {
  ParentPropsType,
  pageRefType,
  pollingrequestType,
} from '../ReportPage/typing';
import type { MutableRefObject, ReactNode } from 'react';

export type apiConfigType = {
  /** 上传请求的 http method */
  method?: string;
  /** 上传的地址 */
  url: string;
  /** 上传的地址前缀 */
  prefix?: string;
  /** 上传文件额外的参数 */
  params?: Record<any, any>;
  /** 是否直接使用获取的参数用于接口传参 */
  useParam?: boolean;
};

export type downloadTemplatesType = {
  /** 模板文件名 */
  title?: string;
  /** 模板下载地址 */
  downloadUrl: string;
};

export type templateListType = {
  /** 模板文件名 */
  fileName?: string;
  getFilename?: (contentDisposition: string) => string;
  /** 模板下载函数的参数 */
  formdata?: Record<string, any>;
  /** 模板下载函数 */
  request:
    | ((
        data: Record<string, any>,
        option: RequestOptions,
      ) => Promise<{ error: boolean; data: BlobPart }>)
    | requestObjType;
};

export type SchemaFormType = {
  /** 表单的定义，一般是 json 对象，与 SchemaForm 的参数相同 */
  columns: ProFormColumnsType[];
  /** label 标签布局 */
  labelCol?: ColProps;
  /** 用法同 labelCol */
  wrapperCol?: ColProps;
  /** 表单的默认值 */
  value?: Record<string, any>;
  /**
   * 可在上传前获取上传的参数，当返回值为对象时，可改变上传的参数，无返回值时，可仅获取参数
   */
  processingParams?: (params: Record<string, any>) => Record<any, any> | void;
};

export type UploadsProps = {
  mode?: 'noModal';
  /** 文件上传参数及上传地址 */
  apiConfig?: apiConfigType;
  /**
   * 文件上传完成后的回调函数
   * @default 导入报表
   */
  onUploadSuccess?: (
    fielList: UploadChangeParam['fileList'],
    fiel: UploadFile<any>,
    onFinish: (val?: any) => any | Promise<any>,
  ) => void;
  /**
   * 内部上传按钮文字
   * @default 上传文件
   */
  uploadTitle?: string;
  /**
   * 文件上传限制类型
   * @default ['xls', 'xlsx']
   */
  mimeTypes?: string[];
  /**
   * 支持上传的最大文件数
   * @default 1
   */
  maxCount?: number;
  /**
   * 是否展示文件列表, 可设为一个对象，用于单独设定 showPreviewIcon, showRemoveIcon 和 showDownloadIcon
   * @default false
   */
  showUploadList?: boolean | ShowUploadListInterface;
  /**
   * 上传时是否显示 loading
   * @default true
   */
  isShowLoading?: boolean;
  /** 模板下载参数 */
  templateList?: templateListType[];
  /** 额外的表单 */
  schemaForm?: SchemaFormType;
  /** 钩子函数 */
  onFinish?: (val?: any) => any | Promise<any>;
  /** 自定义上传函数 */
  uploadRequest?:
    | ((option: {
        file: RcFile;
        onFinish: (val?: any) => any | Promise<any>;
        formData?: Record<string, any>;
        dataSource?: Record<string, any>;
        pageFormRef?: ProFormInstance;
      }) => Promise<{ error: boolean; data?: any; resFileName?: string }>)
    | requestObjType<{ error: boolean; data?: any; resFileName?: string }>;
  formData?: Record<string, any>;
  dataSource?: Record<string, any>;
  formRef?: ProFormInstance;
  modalVisible?: boolean;
  setModalVisible?: (visible: boolean) => void;
  pollingrequest?: pollingrequestType;
  /** 上传前进行弹窗确认 */
  confirmBeforeUpload?: boolean;
  confirmRequest?:
    | ((option: {
        file: RcFile;
        formData?: Record<string, any>;
        dataSource?: Record<string, any>;
        pageFormRef?: ProFormInstance;
      }) => Promise<{
        error: boolean;
        data: ReactNode;
        disabled?: boolean;
      }>)
    | requestObjType<{
        error: boolean;
        data: ReactNode;
        disabled?: boolean;
      }>;
  confirmWidth?: number;
  confirmTitle?: string;
  confirmRequestTitle?: string;
  /** 显示操作说明，默认为 true */
  showOperationInstructions?: boolean;
  /** 显示信息框，默认为 false */
  showInfoBox?: boolean;
  parentProps?: ParentPropsType;
  gridLayoutApi?: MutableRefObject<pageRefType[]>;
  resFileRequest?: requestObjType;
};

type tabsType = ({ title: string; key: string } & UploadsProps)[];

export type UploadButtonProps = {
  /** 对话框标题 */
  modalTitle?: string;
  /** 对话框宽度 */
  modalWidth?: string | number;
  /**
   * 上传按钮文字
   * @default 导入报表
   */
  text?: string;
  /** 触发按钮是否为 a 链接形式 */
  trigger?: boolean;
  tabs?: tabsType;
  ModalProps?: ModalProps;
  mode?: 'noModal';
  buttonType?: ButtonProps['type'];
  buttonProps?: Omit<ButtonProps, 'type'>;
  parentProps?: ParentPropsType;
  gridLayoutApi?: MutableRefObject<pageRefType[]>;
} & UploadsProps;
