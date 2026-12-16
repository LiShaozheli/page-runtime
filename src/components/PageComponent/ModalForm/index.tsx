import type { ButtonProps, ModalProps } from 'antd';
import { Button } from 'antd';
import type { FC } from 'react';
import React, { memo, useMemo, useRef, useState } from 'react';
import type {
  FormInstance,
  ProFormColumnsType,
} from '@ant-design/pro-components';
import { BetaSchemaForm } from '@ant-design/pro-components';
import type { FormSchema } from '../typings';
import type { requestObjType } from '../QuickRequest';
import { quickRquest } from '../QuickRequest';
import type { GridApi } from 'ag-grid-community';
import { isFunction } from 'lodash-es';
import type { ParentPropsType } from '../ReportPage/typing';
import { RequestOptionsType } from '@ant-design/pro-components';

export type ModalFormColumns = ({
  request?: requestObjType<RequestOptionsType[]>;
} & Omit<ProFormColumnsType<any, 'text'>, 'request'>)[];

export interface ModalFormPropos
  extends Omit<
    FormSchema,
    | 'layoutType'
    | 'layout'
    | 'trigger'
    | 'modalProps'
    | 'onFinish'
    | 'type'
    | 'columns'
    | 'request'
    | 'disabled'
    | 'onValuesChange'
  > {
  text?: React.ReactNode;
  dataIndex?: string | number;
  key?: string | number;
  columns: ModalFormColumns;
  buttonType?: ButtonProps['type'];
  request?: ((formData: any) => Promise<any>) | requestObjType;
  onFinish?: () => any;
  modalTitle?: React.ReactNode;
  modalProps?: Omit<ModalProps, 'title' | 'open'>;
  buttonProps?: Omit<ButtonProps, 'loading' | 'disabled'>;
  disabled?: boolean | ((formData: any) => boolean);
  gridApi?: GridApi;
  formData?: Record<string, any>;
  parentProps?: ParentPropsType;
  datas?: any[];
  onValuesChange?: (
    changedValues: any,
    values: any,
    formRef: React.MutableRefObject<FormInstance<any> | undefined | null>,
    datas: any[],
  ) => void | Promise<void>;
  setInitialValues?: (values: any) => Promise<any> | any;
}

const ModalForm: FC<ModalFormPropos> = memo((props) => {
  const {
    text = '新表单',
    request,
    onFinish,
    buttonType = 'primary',
    dataIndex,
    key,
    modalTitle,
    buttonProps,
    gridApi,
    formData,
    modalProps,
    initialValues,
    columns,
    disabled,
    parentProps,
    onValuesChange,
    datas,
    setInitialValues,
    ...SchemaForm
  } = props;

  const [loading, setLoading] = useState(false);
  const modalFormRef = useRef<FormInstance>(null);

  const submit = async (data) => {
    setLoading(true);
    await quickRquest(request, data, { data, gridApi, formData, parentProps });
    setLoading(false);
    onFinish?.();
    return true;
  };

  const getColumns = useMemo(
    () =>
      columns?.map((column) => ({
        ...column,
        ...(column.request
          ? { request: (params) => quickRquest(column.request, params) }
          : null),
        valueEnum: isFunction(column.valueEnum)
          ? column.valueEnum(datas)
          : column.valueEnum,
        fieldProps: isFunction(column.fieldProps)
          ? column.fieldProps
          : {
              ...column.fieldProps,
              style: { width: '100%' },
            },
      })),
    [columns, datas],
  );

  return (
    <>
      <BetaSchemaForm
        formRef={modalFormRef}
        key={dataIndex || key}
        layoutType="ModalForm"
        layout="horizontal"
        trigger={
          <Button
            type={buttonType}
            loading={loading}
            disabled={isFunction(disabled) ? disabled(formData) : disabled}
            {...buttonProps}
          >
            {text}
          </Button>
        }
        onFinish={submit}
        labelCol={{ span: 6 }}
        wrapperCol={{ span: 18 }}
        modalProps={{
          destroyOnClose: true,
          ...(modalProps || {}),
          title: modalTitle ?? text,
        }}
        onVisibleChange={async (visible) => {
          if (visible) {
            const initial =
              (await setInitialValues?.(initialValues)) || initialValues;
            modalFormRef?.current?.setFieldsValue(initial);
          } else {
            modalFormRef?.current?.resetFields();
          }
        }}
        initialValues={initialValues}
        columns={getColumns}
        onValuesChange={(changedValues, values) =>
          onValuesChange?.(changedValues, values, modalFormRef, datas)
        }
        {...SchemaForm}
      />
    </>
  );
});

export default ModalForm;
