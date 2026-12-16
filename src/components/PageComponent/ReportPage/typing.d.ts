import type { ProDescriptionsProps, ProFormInstance} from '@ant-design/pro-components';
import type { GridApi } from 'ag-grid-community';
import type { TabsProps } from 'antd';
import type { ButtonType } from 'antd/lib/button';
import type { MessageInstance } from 'antd/lib/message/interface';
import type { CSSProperties, MutableRefObject, ReactNode } from 'react';
import type { RequestOptions } from '../QuickRequest';
import type { AgTableProps, ColumnType } from '../AgTable/typing';
import type { DownloadExcelProps } from '../DownloadExcel/typing';
import type { GridLayoutProps } from '../GridLayout';
import type { NewCollapseProps } from '../NewCollapse/typing';
import type { requestType } from '../QuickRequest';
import type { RowProps } from '../RowComponents';
import type { SearchFormPorps } from '../searchForm';
import type { UploadButtonProps } from '../UploadButton/type';

export type ParentPropsType = {
  dataSource?: Record<string, any> | Record<string, any>[];
  gridApi?: GridApi;
  formData?: Record<string, any>;
  formRef?: ProFormInstance;
  onFinish?: (val?: any) => any | Promise<any>;
  datas?: Record<string, any> | Record<string, any>[];
}[];

export interface ReturnValueType {
  data?: Record<string, any> & {
    page?: Record<string, any>[];
    totalCount?: number;
  };
  error: boolean;
}

export interface DownloadValueType {
  data: { data: Blob; response: Response };
  error: boolean;
}

export type DowlondRequestType = (
  formData: {
    page?: number;
    pageSize?: number;
  } & Record<string, any>,
  option: RequestOptions,
) => Promise<DownloadValueType>;

export type RequestType = (
  formData: {
    page?: number;
    pageSize?: number;
  } & Record<string, any>,
) => Promise<ReturnValueType>;

export interface HeaderTitleType extends Omit<DownloadExcelProps, 'type'> {
  /** 组件类型，目前仅支持 downloadExcel 组件 */
  type: 'downloadExcel';
  buttonType?: ButtonType;
  key?: string | number;
}

export interface TableType
  extends Omit<
    AgTableProps,
    | 'loading'
    | 'rowData'
    | 'onGridReady'
    | 'totalCount'
    | 'paginationParams'
    | 'pageChanged'
    | 'onFinish'
  > {
  type: 'table';
  /** 外部传入的表格数据 */
  dataSource?: Record<string, any>;
  /** 表格默认条数 */
  defaultPageSize?: 10 | 20 | 50 | 100 | 5000 | 1000000;
  /** 主键，用于有外部数据传入时，从对象中获取对应的数据 */
  dataIndex?: string | number;
  /** 表格额外的标题行 */
  title?: ReactNode;
}

export interface pageRefType {
  /** 设置搜索表单数据 */
  setFormData: (data: Record<string, any>) => void;
  /** 发起搜索请求 */
  fetchData: (data: Record<string, any>) => void;
  /** 设置表格列 */
  setCustomerCols: (coloums: ColumnType[]) => void;
  /** 表单搜索数据 */
  searchFormData: Record<string, any>;
  /** 页面数据 */
  dataSource: Record<string, any> | Record<string, any>[];
}

export type pollingrequestType = {
  /** 轮询的异步函数 */
  request: requestType;
  /** 轮询间隔，单位为毫秒。如果值大于 0，则启动轮询模式。 */
  pollingInterval?: number;
  /** 在页面隐藏时，是否继续轮询。如果设置为 false，在页面隐藏时会暂时停止轮询，页面重新显示时继续上次轮询。 */
  pollingWhenHidden?: boolean;
  /** 轮询错误重试次数。如果设置为 -1，则无限次 */
  pollingErrorRetryCount?: number;
  /** 如果设置 manual = true，则初始化不会启动轮询，需要通过 run/runAsync 触发开始。 */
  manual?: boolean;
  /** 轮询函数每次返回数据后触发 */
  onChange?: (polling: {
    data: any;
    cancel: () => void;
    run: () => void;
    setDataSource: (data: any) => void;
    setLoading?: any;
    gridLayoutApi?: MutableRefObject<pageRefType[]>;
    parentProps?: ParentPropsType;
    onFinish?: () => void;
    message?: MessageInstance; // 使用typeof获取message实例类型
    /** 设置回执文件名，只在上传组件中有 */
    setResFileName?: (resFileName: string) => void;
  }) => any;
};

export interface PageType {
  /** tabs 形式中的小标题 */
  title?: string | ((params: Record<string, any>) => string);
  name?: string;
  /** 页面请求数据的函数，第一次进入页面会自动发送请求，请求到的数据存放在 dataSource 内 */
  request?: requestType;
  requestList?: requestType[];
  pollingrequest?: pollingrequestType;
  /** 主键，用于有外部数据传入时，从对象中获取对应的数据 */
  dataIndex?: string | number;
  /** 外部传入的数据 */
  dataSource?: Record<string, any> | Record<string, any>[];
  /** 自定义 ref */
  pageRef?: React.MutableRefObject<pageRefType | undefined>;
  parentProps?: ParentPropsType;
  content: (
    | ({
        /** 描述列表组件 */
        type: 'descriptions';
        dataIndex?: string | number;
      } & ProDescriptionsProps)
    | /** 折叠面板组件，内部可嵌套 page 组件 */ NewCollapseProps
    | ({
        /** 行组件 */
        type: 'rowComponents';
      } & Omit<RowProps, 'formData' | 'onFinish' | 'gridApi'>)
    | /** 简单栅格布局组件 */ GridLayoutProps
    | /** 表格组件的参数 */ TableType
    | /** 搜索表单组件的参数 */ SearchFormPorps
    | {
        type: 'divider';
        dataIndex?: string | number;
      }
    | ({
        type: 'UploadButton';
        key?: string | number;
      } & UploadButtonProps)
    | {
        type: 'node';
        node:
          | ReactNode
          | ((data: Record<string, any> | Record<string, any>[]) => ReactNode);
      }
  )[];
}

export interface PageModelType {
  /** 页面标题 */
  title?: string[];
  /** 页面内容，为数组时会变成 tabs 页面 */
  page: PageType | PageType[];
  /** page 为数组时生效，传递 tabs 组件的参数 */
  tabProps?: TabsProps;
  /** 控制页面样式 */
  pageStyle?: CSSProperties;
  /** 主键，用于有外部数据传入时，从对象中获取相应的数据 */
  dataIndex?: string | number;
  /** 页面数据，为数组时将直接传递给表格，为对象时，页面中的各个组件可通过各自的 dataIndex 获取相应的数据 */
  dataSource?: Record<string, any> | Record<string, any>[];
  key?: string | number;
  parentProps?: ParentPropsType;
}
