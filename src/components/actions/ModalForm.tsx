import { BetaSchemaForm } from '@ant-design/pro-components/form';
import type { ProFormInstance } from '@ant-design/pro-components/form';
import { Button } from 'antd';
import type { FC } from 'react';
import { useId, useMemo, useRef, useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { useFeedback } from '../feedback';
import { useProFormColumns } from '../forms/formSchema';
import { actionErrorText, runAction } from './shared';
import type { ModalFormConfig } from './types';

/**
 * Full ProForm ModalForm restored on top of the 0.3 runtime action contract:
 * - full ProForm schema columns (dates, textarea, dynamic fieldProps(form), ...)
 * - onValuesChange(changed, values, formRef, datas, ctx) for cross-field linkage
 * - setInitialValues on open, disabled(ctx), modalProps / buttonProps
 * - success/failure behavior still uses runAction (onSuccess + refreshOnSuccess)
 */
export const ModalForm: FC<ModalFormConfig> = ({
  text = '新建',
  title,
  modalTitle,
  buttonType = 'link',
  columns,
  request,
  initialValues,
  setInitialValues,
  onValuesChange,
  datas,
  modalProps,
  buttonProps,
  disabled,
  formProps,
  onFinish,
  width = 600,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const formRef = useRef<ProFormInstance>(undefined);
  const formName = `modal-form-${useId().replace(/:/g, '')}`;
  const [loading, setLoading] = useState(false);
  const rawProColumns = useProFormColumns(columns, { variant: 'modal', datas });
  const proColumns = useMemo(
    () =>
      rawProColumns.map((column) => {
        if (column && typeof column === 'object' && 'initialValue' in column) {
          const { initialValue: _initialValue, ...rest } = column as Record<
            string,
            unknown
          >;
          return rest;
        }
        return column;
      }),
    [rawProColumns],
  );
  const mergedInitialValues = useMemo(() => {
    const fromColumns: Record<string, unknown> = {};
    for (const column of columns) {
      const record = column as Record<string, unknown>;
      const key =
        typeof record.dataIndex === 'string'
          ? record.dataIndex
          : typeof record.name === 'string'
            ? record.name
            : undefined;
      if (key && record.initialValue !== undefined) {
        fromColumns[key] = record.initialValue;
      }
    }
    return { ...fromColumns, ...(initialValues ?? {}) };
  }, [columns, initialValues]);

  const submit = async (values: Record<string, unknown>): Promise<boolean> => {
    setLoading(true);
    try {
      const result = await runAction(request, ctx, values, {
        refreshOnSuccess,
        onSuccess,
      });
      if (!result.ok) {
        message.error(actionErrorText(result));
        return false;
      }
      await onFinish?.();
      return true;
    } finally {
      setLoading(false);
    }
  };

  const disabledValue =
    typeof disabled === 'function' ? disabled(ctx) : disabled;

  return (
    <BetaSchemaForm
      layoutType="ModalForm"
      layout="horizontal"
      name={formName}
      formRef={formRef}
      trigger={
        <Button
          type={buttonType}
          loading={loading}
          disabled={disabledValue}
          {...buttonProps}
        >
          {text}
        </Button>
      }
      onFinish={submit}
      labelCol={{ span: 6 }}
      wrapperCol={{ span: 18 }}
      modalProps={{
        destroyOnHidden: true,
        ...(modalProps || {}),
        title: title ?? modalTitle ?? text,
      }}
      onOpenChange={async (visible: boolean) => {
        if (visible) {
          const initial =
            (await setInitialValues?.(mergedInitialValues, ctx)) ?? mergedInitialValues;
          if (initial && typeof initial === 'object') {
            formRef.current?.setFieldsValue(initial as Record<string, unknown>);
          }
        } else {
          formRef.current?.resetFields();
        }
      }}
      initialValues={mergedInitialValues}
      columns={proColumns}
      onValuesChange={(
        changedValues: Record<string, unknown>,
        values: Record<string, unknown>,
      ) => {
        void onValuesChange?.(
          changedValues,
          values,
          formRef,
          datas ?? ctx.listData,
          ctx,
        );
      }}
      width={width}
      {...(formProps as Record<string, unknown>)}
    />
  );
};

export default ModalForm;
