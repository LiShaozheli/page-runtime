import { Form, Input, InputNumber, Select } from 'antd';
import type { ReactNode } from 'react';
import type { FormFieldConfig } from '../../runtime/pageConfig';

export function renderFormFields(fields: FormFieldConfig[]): ReactNode {
  return fields.map((field) => {
    const control =
      field.valueType === 'select' ? (
        <Select
          allowClear
          placeholder={field.placeholder}
          options={field.options}
        />
      ) : field.valueType === 'number' ? (
        <InputNumber style={{ width: '100%' }} placeholder={field.placeholder} />
      ) : (
        <Input allowClear placeholder={field.placeholder} />
      );
    return (
      <Form.Item
        key={field.name}
        name={field.name}
        label={field.label}
        initialValue={field.initialValue}
        rules={field.required ? [{ required: true, message: `请填写${String(field.label)}` }] : undefined}
      >
        {control}
      </Form.Item>
    );
  });
}
