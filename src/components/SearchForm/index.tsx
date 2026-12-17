import { Button, Col, Form, Row, Space } from 'antd';
import type { FC } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { usePageRuntime, usePageState } from '../../runtime/store';
import type { SearchFormConfig } from '../../runtime/pageConfig';
import { renderFormFields } from '../forms/FormFields';

export const SearchForm: FC<SearchFormConfig> = ({
  columns,
  submitText = '查询',
  resetText = '重置',
  collapsible = false,
  defaultCollapsed = false,
  style,
}) => {
  const runtime = usePageRuntime();
  const [form] = Form.useForm();
  const loading = usePageState((state) => state.loading);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  useEffect(() => {
    runtime.handles.searchFormRef.current = form;
    return () => {
      if (runtime.handles.searchFormRef.current === form) {
        runtime.handles.searchFormRef.current = undefined;
      }
    };
  }, [runtime, form]);

  const visibleFields = useMemo(
    () => (collapsible && collapsed ? columns.slice(0, 3) : columns),
    [columns, collapsible, collapsed],
  );

  return (
    <Form
      form={form}
      layout="inline"
      style={{ marginBottom: 12, rowGap: 12, ...style }}
      onFinish={(values: Record<string, unknown>) => {
        void runtime.search(values);
      }}
    >
      <Row gutter={[12, 12]} style={{ width: '100%' }}>
        {visibleFields.map((field) => (
          <Col key={field.name} flex="1 1 220px">
            {renderFormFields([field])}
          </Col>
        ))}
      </Row>
      <Space style={{ marginBottom: 4 }}>
        <Button type="primary" htmlType="submit" loading={loading}>
          {submitText}
        </Button>
        <Button
          loading={loading}
          onClick={() => {
            void runtime.resetSearch();
          }}
        >
          {resetText}
        </Button>
        {collapsible && columns.length > 3 ? (
          <Button type="link" onClick={() => setCollapsed((value) => !value)}>
            {collapsed ? '展开' : '收起'}
          </Button>
        ) : null}
      </Space>
    </Form>
  );
};
