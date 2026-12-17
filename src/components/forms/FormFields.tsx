import { Form, Input, InputNumber, Select } from 'antd';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { FormFieldConfig, FormFieldOption } from '../../runtime/pageConfig';
import { useActionContext } from '../../runtime/store';
import type { ActionRequestContext } from '../../runtime/types';

export function FormFields({ fields }: { fields: FormFieldConfig[] }): ReactNode {
  const ctx = useActionContext();
  const [resolved, setResolved] = useState<Record<string, FormFieldOption[]>>({});
  const resolverFields = fields.filter(
    (field): field is FormFieldConfig & {
      options: (requestCtx: ActionRequestContext) => FormFieldOption[] | Promise<FormFieldOption[]>;
    } => typeof field.options === 'function',
  );
  const signature = resolverFields.map((field) => field.name).join('|');

  useEffect(() => {
    if (!resolverFields.length) return;
    let cancelled = false;
    void (async () => {
      for (const field of resolverFields) {
        try {
          const options = await field.options(ctx);
          if (!cancelled) {
            setResolved((previous) => ({
              ...previous,
              [field.name]: Array.isArray(options) ? options : [],
            }));
          }
        } catch {
          if (!cancelled) {
            setResolved((previous) => ({ ...previous, [field.name]: [] }));
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signature]);

  return renderFormFields(
    fields.map((field) =>
      typeof field.options === 'function'
        ? { ...field, options: resolved[field.name] ?? [] }
        : field,
    ),
  );
}

export function renderFormFields(fields: FormFieldConfig[]): ReactNode {
  return fields.map((field) => {
    const control =
      field.valueType === 'select' ? (
        <Select
          allowClear
          placeholder={field.placeholder}
          options={Array.isArray(field.options) ? field.options : undefined}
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
