import { Button, Form, Modal } from 'antd';
import type { FC } from 'react';
import { useId, useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { FormFields } from '../forms/FormFields';
import { useFeedback } from '../feedback';
import { actionErrorText, runAction } from './shared';
import type { ModalFormConfig } from './types';

export const ModalForm: FC<ModalFormConfig> = ({
  text = '新建',
  title,
  buttonType = 'link',
  columns,
  request,
  initialValues,
  width = 600,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [form] = Form.useForm();
  const formName = `modal-form-${useId().replace(/:/g, '')}`;
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const show = () => {
    form.resetFields();
    if (initialValues) form.setFieldsValue(initialValues);
    setOpen(true);
  };

  const submit = async (values: Record<string, unknown>) => {
    setLoading(true);
    const result = await runAction(request, ctx, values, {
      refreshOnSuccess,
      onSuccess,
    });
    setLoading(false);
    if (!result.ok) {
      message.error(actionErrorText(result));
      return;
    }
    setOpen(false);
  };

  return (
    <>
      <Button type={buttonType} onClick={show}>
        {text}
      </Button>
      <Modal
        title={title ?? text}
        open={open}
        width={width}
        confirmLoading={loading}
        onOk={() => form.submit()}
        onCancel={() => setOpen(false)}
        okText="确定"
        cancelText="取消"
        forceRender
        destroyOnHidden
      >
        <Form
          form={form}
          name={formName}
          layout="horizontal"
          labelCol={{ span: 6 }}
          wrapperCol={{ span: 18 }}
          initialValues={initialValues}
          onFinish={submit}
        >
          <FormFields fields={columns} />
        </Form>
      </Modal>
    </>
  );
};
