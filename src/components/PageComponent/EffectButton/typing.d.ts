import type { ButtonProps } from 'antd';
import type { ReactNode } from 'react';
import type { requestType } from '../QuickRequest';
import type { ParentPropsType } from '../ReportPage/typing';
import type { GridApi } from 'ag-grid-community';

export type EffectButtonProps = {
  // 按钮名称
  text?: ReactNode;
  // 点击后调用的异步函数
  request?: requestType;
  // 传给 requset 的参数
  dataSource?: Record<string, any>;
  // 传给 onFinish 的参数
  formData?: Record<string, any>;
  // requset 函数执行完毕后调用的函数
  onFinish?: (val?: any) => any | Promise<any>;
  // 用作组件的 key
  dataIndex?: string | number;
  key?: string | number;
  // 是否增加确认对话框
  confirm?: boolean;
  // 确认对话框的问题
  confirmText?: ReactNode;
  polling?: { data: any; cancel: () => void; run: () => void };
  parentProps?: ParentPropsType;
  gridApi?: GridApi;
} & Omit<ButtonProps, 'onClick'>;
