import generateUUIDv4 from '../../../utils/generateUUIDv4';
import type { SpaceProps } from 'antd';
import { Divider, Space } from 'antd';
import type { ButtonType } from 'antd/lib/button';
import { isFunction } from 'lodash-es';
import type { ReactNode } from 'react';
import DownloadExcel from '../DownloadExcel';
import type { DownloadExcelProps } from '../DownloadExcel/typing';
import type { DropdownButtonProps } from '../DropdownButton';
import DropdownButton from '../DropdownButton';
import EffectButton from '../EffectButton';
import type { EffectButtonProps } from '../EffectButton/typing';
import ModalButton from '../ModalButton';
import type { ModalButtonType } from '../ModalButton/typing';
import type { ModalFormPropos } from '../ModalForm';
import ModalForm from '../ModalForm';
import type { requestObjType } from '../QuickRequest';
import UploadButton from '../UploadButton';
import type { UploadButtonProps } from '../UploadButton/type';

export type contentType =
  | ({
      type: 'ModalForm';
      key?: string | number;
      request?: ((data: any) => Promise<any>) | requestObjType;
    } & ModalFormPropos)
  | ({
      type: 'EffectButton';
      buttonType?: ButtonType;
      key?: string | number;
      request?:
        | ((dataSource: Record<string, any>) => Promise<any>)
        | requestObjType;
      disabled?: (() => boolean) | boolean;
      loading?:
        | (() => boolean | { delay?: number })
        | (boolean | { delay?: number });
    } & Omit<EffectButtonProps, 'type' | 'request' | 'disabled' | 'loading'>)
  | {
      type: 'ReactNode';
      node?:
        | ReactNode
        | ((
            data: Record<string, any>,
            onFinish: (val?: any) => any | Promise<any>,
          ) => ReactNode);
    }
  | ({
      type: 'ModalButton';
      key?: string | number;
    } & ModalButtonType)
  | ({
      type: 'downloadExcel';
      key?: string | number;
      buttonType?: ButtonType;
    } & Omit<DownloadExcelProps, 'type'>)
  | ({
      type: 'dropdownButton';
      key?: string | number;
    } & DropdownButtonProps)
  | ({
      type: 'UploadButton';
      key?: string | number;
    } & UploadButtonProps)
  | false;

export type OperationType = {
  content: contentType[];
  record: Record<string, any>;
  datas?: any[];
} & Omit<SpaceProps, 'content'>;

export const Operation = (props: OperationType) => {
  const { content, record, datas, ...spaceProps } = props;

  const { onFinish, parentProps, gridApi, polling } = record?.context || {};

  return (
    <Space
      split={<Divider type="vertical" style={{ margin: 0 }} />}
      {...spaceProps}
    >
      {content?.map((item) => {
        if (!item) return <></>;
        if (item?.type === 'EffectButton') {
          const {
            key,
            type,
            buttonType = 'link',
            request,
            disabled,
            loading,
            style,
            ...prams
          } = item;
          return (
            <EffectButton
              key={key || generateUUIDv4()}
              type={buttonType}
              onFinish={onFinish}
              request={request}
              disabled={isFunction(disabled) ? disabled?.() : disabled}
              loading={isFunction(loading) ? loading?.() : loading}
              dataSource={record}
              style={buttonType === 'link' ? { padding: 0, ...style } : style}
              parentProps={parentProps}
              gridApi={gridApi}
              polling={polling}
              {...prams}
            />
          );
        }

        if (item?.type === 'ReactNode') {
          if (isFunction(item.node)) {
            return item.node(record, onFinish);
          }
          return item.node;
        }

        if (item?.type === 'ModalForm') {
          const {
            key,
            type,
            buttonType = 'link',
            buttonProps,
            request,
            ...prams
          } = item;
          return (
            <ModalForm
              key={key || generateUUIDv4()}
              buttonType={buttonType}
              onFinish={onFinish}
              request={request}
              initialValues={record?.data}
              buttonProps={{
                style: buttonType === 'link' ? { padding: 0 } : {},
                ...buttonProps,
              }}
              gridApi={record?.api}
              formData={record?.data}
              parentProps={parentProps}
              datas={datas}
              {...prams}
            />
          );
        }
        if (item?.type === 'ModalButton') {
          const { key, buttonType = 'link', buttonProps, ...prams } = item;
          return (
            <ModalButton
              {...prams}
              key={key || generateUUIDv4()}
              buttonType={buttonType}
              buttonProps={{
                style: buttonType === 'link' ? { padding: 0 } : {},
                ...buttonProps,
              }}
              parentProps={parentProps}
              gridApi={gridApi}
            />
          );
        }
        if (item?.type === 'downloadExcel') {
          const { key, buttonType = 'link', type, ...prams } = item;
          return (
            <DownloadExcel
              key={key || generateUUIDv4()}
              type={buttonType}
              {...prams}
              style={buttonType === 'link' ? { padding: 0 } : {}}
              formData={record?.data}
              dataSource={record}
              parentProps={parentProps}
            />
          );
        }
        if (item?.type === 'dropdownButton') {
          return (
            <DropdownButton
              key={item.key || generateUUIDv4()}
              dataSource={record}
              onFinish={onFinish}
              formData={record?.data}
              parentProps={parentProps}
              gridApi={gridApi}
              {...item}
            />
          );
        }
        if (item?.type === 'UploadButton') {
          const { key, type, ...prams } = item;
          return (
            <UploadButton
              trigger
              key={key || generateUUIDv4()}
              onFinish={onFinish}
              {...prams}
              formData={record?.data}
              dataSource={record}
              parentProps={parentProps}
            />
          );
        }
        return <></>;
      })}
    </Space>
  );
};
