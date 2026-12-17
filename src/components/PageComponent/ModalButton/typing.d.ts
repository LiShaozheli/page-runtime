import type { ButtonProps, DrawerProps, ModalProps, TabsProps } from 'antd';
import type { CSSProperties, ReactNode } from 'react';
import type { PageType } from '../ReportPage/typing';
import type { GridApi } from 'ag-grid-community';
import type { requestType } from '../QuickRequest';
import type { MessageInstance } from 'antd/es/message/interface';

export type ModelButtonProps = Omit<ButtonProps, 'onClick' | 'type'>;

export type ModalModalProps = Omit<ModalProps, 'open' | 'onCancel' | 'title'>;

export type ModalDrawerProps = Omit<DrawerProps, 'open' | 'onClose' | 'title'>;

export type ModalPageType = PageType | PageType[];

export type ModalButtonType = (
  | {
      shellType: 'modal';
      modalProps?: ModalModalProps;
    }
  | {
      shellType: 'drawer';
      modalProps?: ModalDrawerProps;
    }
) & {
  text: ReactNode;
  modalTitle?: ReactNode;
  buttonType?: ButtonProps['type'];
  buttonProps?: ModelButtonProps;
  page: ModalPageType;
  tabProps?: TabsProps;
  pageStyle?: CSSProperties;
  dataIndex?: string | number;
  key?: string | number;
  dataSource?: Record<string, any> | Record<string, any>[];
  gridApi?: GridApi;
  formData?: Record<string, any>;
  onFinish?: (val?: any) => any | Promise<any>;
  beforeOpen?: (
    props: Record<string, any>,
    message: MessageInstance,
  ) => { open: boolean; data?: any } | Promise<{ open: boolean; data?: any }>;
  request?: requestType;
};
