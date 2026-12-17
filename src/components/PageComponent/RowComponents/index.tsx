import type { GridApi } from 'ag-grid-community';
import type { ButtonType } from 'antd/lib/button';
import { isFunction } from 'lodash-es';
import type { FC, MutableRefObject, ReactNode } from 'react';
import React, { memo, useState } from 'react';
import DownloadExcel from '../DownloadExcel';
import type { DownloadExcelProps } from '../DownloadExcel/typing';
import EffectButton from '../EffectButton';
import type { EffectButtonProps } from '../EffectButton/typing';
import UploadButton from '../UploadButton';
import type { UploadButtonProps } from '../UploadButton/type';
import type { ModalFormPropos } from '../ModalForm';
import ModalForm from '../ModalForm';
import type { ProFormInstance } from '@ant-design/pro-components';
import type { AlertProps, SwitchProps } from 'antd';
import { Alert, Checkbox, Space, Switch } from 'antd';
import type { BatchHandlingType } from '../BatchHandling';
import BatchHandling from '../BatchHandling';
import ModalButton from '../ModalButton';
import type { ModalButtonType } from '../ModalButton/typing';
import type { CheckboxGroupProps } from 'antd/lib/checkbox';
import type { requestObjType } from '../QuickRequest';
import { quickRquest } from '../QuickRequest';
import type { DropdownButtonProps } from '../DropdownButton';
import DropdownButton from '../DropdownButton';
import type { ParentPropsType, pageRefType } from '../ReportPage/typing';
import generateUUIDv4 from '../../../utils/generateUUIDv4';
import { useOptionalPageStoreSelector } from '../StoreContext';

export type RowType =
  | ({
      type: 'downloadExcel';
      buttonType?: ButtonType;
      key?: string | number;
    } & Omit<DownloadExcelProps, 'type'>)
  | ({
      type: 'EffectButton';
      buttonType?: ButtonType;
      key?: string | number;
      request?:
        | ((
            dataSource: Record<string, any>,
            gridApi: GridApi,
            formData: Record<string, any>,
            formRef: ProFormInstance,
            polling: { data: any; cancel: () => void; run: () => void },
          ) => Promise<any>)
        | requestObjType;
      disabled?:
        | ((polling: {
            data: any;
            cancel: () => void;
            run: () => void;
          }) => boolean)
        | boolean;
      loading?:
        | ((polling: {
            data: any;
            cancel: () => void;
            run: () => void;
          }) => boolean | { delay?: number })
        | (boolean | { delay?: number });
    } & Omit<EffectButtonProps, 'type' | 'request' | 'disabled' | 'loading'>)
  | ({
      type: 'UploadButton';
      key?: string | number;
    } & UploadButtonProps)
  | {
      type: 'ReactNode';
      node?:
        | ReactNode
        | ((
            data: Record<string, any>,
            formData: Record<string, any>,
            onFinish: (val?: any) => any | Promise<any>,
          ) => ReactNode);
    }
  | ({
      type: 'ModalForm';
      key?: string | number;
      request?:
        | ((
            data: any,
            gridApi: GridApi,
            formData: Record<string, any>,
          ) => Promise<any>)
        | requestObjType;
    } & ModalFormPropos)
  | ({
      type: 'BatchHandling';
      key?: string | number;
    } & Omit<BatchHandlingType, 'gridApi'>)
  | ({
      type: 'ModalButton';
      key?: string | number;
    } & ModalButtonType)
  | ({
      type: 'Checkbox';
    } & Omit<CheckboxGroupProps, 'value' | 'onChange'>)
  | ({ type: 'dropdownButton'; key?: string | number } & DropdownButtonProps)
  | ({
      type: 'alert';
      key?: string | number;
      alertType?: 'success' | 'info' | 'warning' | 'error';
    } & Omit<AlertProps, 'type'>)
  | ({
      type: 'Switch';
      key?: string | number;
      label?: ReactNode;
      dataIndex?: string;
      request?: ((formData: any) => Promise<any>) | requestObjType;
    } & Omit<SwitchProps, 'value' | 'onChange'>);

export type RowProps = {
  left?: RowType[];
  right?: RowType[];
  gridApi?: GridApi;
  formRef?: ProFormInstance;
  formData?: Record<string, any>;
  onFinish?: (val?: any) => any | Promise<any>;
  dataSource?: Record<string, any>;
  datas?: any[];
  dataIndex?: string | number;
  style?: React.CSSProperties;
  polling?: { data: any; cancel: () => void; run: () => void };
  parentProps?: ParentPropsType;
  gridLayoutApi?: MutableRefObject<pageRefType[]>;
};

const RowComponents: FC<RowProps> = memo((props) => {
  const {
    left = [],
    right = [],
    formData: formDataProp,
    onFinish,
    gridApi: gridApiProp,
    dataSource: dataSourceProp,
    formRef,
    style = {},
    polling: pollingProp,
    parentProps,
    gridLayoutApi,
    datas: dataListProp,
  } = props;

  // Read shared page state from the nearest page store; explicit props still win
  // so RowComponents remains usable outside a ReportPage.
  const shared = useOptionalPageStoreSelector((state) => ({
    dataSource: state.dataSource,
    datas: state.datas,
    gridApi: state.gridApi,
    polling: state.polling,
    formData: {
      ...(state.paginationParams || { page: 0, pageSize: 20 }),
      ...state.searchFormData,
    },
  }));
  const formData = formDataProp ?? shared?.formData ?? {};
  const gridApi = gridApiProp ?? shared?.gridApi;
  const dataSource = dataSourceProp ?? shared?.dataSource;
  const polling = pollingProp ?? shared?.polling;
  const dataList = dataListProp ?? shared?.datas;

  const [checkboxValue, setCheckboxValue] = useState<any[]>([]);
  const [rowFormData, setRowFormData] = useState({});

  const checkValue = checkboxValue?.reduce(
    (preVal, curVal) => ({ ...preVal, [curVal]: true }),
    {},
  );

  const render = (data: RowType[]) => {
    return data?.map((item) => {
      if (item?.type === 'downloadExcel') {
        const { key, type, buttonType, ...prams } = item;
        return (
          <DownloadExcel
            key={key || generateUUIDv4()}
            type={buttonType || 'primary'}
            formData={formData}
            dataSource={dataSource}
            formRef={formRef}
            parentProps={parentProps}
            {...prams}
          />
        );
      }
      if (item?.type === 'EffectButton') {
        const {
          key,
          type,
          buttonType = 'primary',
          request,
          disabled,
          loading,
          ...prams
        } = item;
        return (
          <EffectButton
            key={key || generateUUIDv4()}
            type={buttonType}
            onFinish={onFinish}
            request={
              isFunction(request)
                ? (datas) =>
                    request(
                      datas,
                      gridApi,
                      {
                        checkboxValueObj: checkValue,
                        ...rowFormData,
                        ...formData,
                      },
                      formRef,
                      polling,
                    )
                : request
            }
            disabled={isFunction(disabled) ? disabled?.(polling) : disabled}
            loading={isFunction(loading) ? loading?.(polling) : loading}
            formData={{
              checkboxValueObj: checkValue,
              ...rowFormData,
              ...formData,
            }}
            dataSource={{ dataSource, gridApi, formRef, polling }}
            gridApi={gridApi}
            parentProps={parentProps}
            polling={polling}
            {...prams}
          />
        );
      }
      if (item?.type === 'UploadButton') {
        const { key, type, ...prams } = item;
        return (
          <UploadButton
            key={key}
            onFinish={onFinish}
            {...prams}
            formData={formData}
            dataSource={dataSource}
            formRef={formRef}
            parentProps={parentProps}
            gridLayoutApi={gridLayoutApi}
          />
        );
      }
      if (item?.type === 'ReactNode') {
        if (isFunction(item.node)) {
          return item.node(dataSource, formData, onFinish);
        }
        return item.node;
      }
      if (item?.type === 'ModalForm') {
        const { key, type, buttonType = 'primary', request, ...prams } = item;
        return (
          <ModalForm
            key={key || generateUUIDv4()}
            buttonType={buttonType}
            onFinish={onFinish}
            request={
              isFunction(request)
                ? (datas) => request(datas, gridApi, formData)
                : request
            }
            gridApi={gridApi}
            formData={formData}
            parentProps={parentProps}
            datas={dataList}
            {...prams}
          />
        );
      }
      if (item?.type === 'BatchHandling') {
        const { key, type, ...prams } = item;
        return (
          <BatchHandling
            {...prams}
            key={key || generateUUIDv4()}
            gridApi={gridApi}
            onFinish={onFinish}
            formData={formData}
          />
        );
      }
      if (item?.type === 'ModalButton') {
        const { key, ...prams } = item;
        return (
          <ModalButton
            {...prams}
            key={key || generateUUIDv4()}
            gridApi={gridApi}
            onFinish={onFinish}
            formData={formData}
            formRef={formRef}
            parentProps={parentProps}
          />
        );
      }
      if (item?.type === 'Checkbox') {
        const { type, ...prams } = item;
        return (
          <Checkbox.Group
            key={generateUUIDv4()}
            {...prams}
            value={checkboxValue}
            onChange={setCheckboxValue}
          />
        );
      }
      if (item?.type === 'dropdownButton') {
        const { type, key, ...prams } = item;
        return (
          <DropdownButton
            key={key || generateUUIDv4()}
            dataSource={{ dataSource, gridApi, formRef, polling }}
            onFinish={onFinish}
            formData={{
              checkboxValueObj: checkValue,
              ...rowFormData,
              ...formData,
            }}
            formRef={formRef}
            gridApi={gridApi}
            parentProps={parentProps}
            {...prams}
          />
        );
      }
      if (item?.type === 'alert') {
        const { type, alertType, key, ...prams } = item;
        return (
          <Alert type={alertType} key={key || generateUUIDv4()} {...prams} />
        );
      }
      if (item?.type === 'Switch') {
        const { type, label, dataIndex, request, ...prams } = item;
        const submit = async (value) => {
          await quickRquest(request, value, {
            data: value,
            gridApi,
            formData,
            parentProps,
          });
          onFinish?.();
          return true;
        };

        return (
          <>
            {label && `${label}: `}
            <Switch
              key={dataIndex || item.key}
              {...prams}
              onChange={(checked) => {
                setRowFormData((val) => ({ ...val, [dataIndex]: checked }));
                if (request) submit({ [dataIndex]: checked });
              }}
            />
          </>
        );
      }
      return <></>;
    });
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', ...style }}>
      <div>
        <Space style={{ marginBottom: 20 }}>{render(left)}</Space>
      </div>

      <div>
        <Space style={{ marginBottom: 20 }}>{render(right)}</Space>
      </div>
    </div>
  );
});

export default RowComponents;
