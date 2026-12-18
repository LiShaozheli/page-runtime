import { DownOutlined, SearchOutlined, UpOutlined } from '@ant-design/icons';
import { BetaSchemaForm } from '@ant-design/pro-components/form';
import type {
  ProFormColumnsType,
  ProFormInstance,
} from '@ant-design/pro-components/form';
import type { FormInstance } from 'antd';
import { Space } from 'antd';
import type { FC } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { SearchFormConfig } from '../../runtime/pageConfig';
import { useActionContext, usePageRuntime, usePageState } from '../../runtime/store';
import { useProFormColumns } from '../forms/formSchema';

/**
 * ProForm-powered search form restored from the old component library, now
 * backed by the 0.3 PageRuntime (runtime.search / resetSearch / form handle).
 */
export const SearchForm: FC<SearchFormConfig> = ({
  columns,
  submitText = '查询',
  resetText = '重置',
  collapsible,
  defaultCollapsed,
  defaultExtend,
  onValuesChange,
  formProps,
  style,
}) => {
  const runtime = usePageRuntime();
  const ctx = useActionContext();
  const loading = usePageState((state) => state.loading);
  const formRef = useRef<ProFormInstance>(undefined);
  const proColumns = useProFormColumns(columns, { variant: 'search' });

  const showToggle = collapsible === true || (collapsible !== false && columns.length > 4);
  const initialExtend =
    defaultExtend !== undefined
      ? defaultExtend
      : defaultCollapsed !== undefined
        ? !defaultCollapsed
        : columns.length <= 4;
  const [extend, setExtend] = useState(initialExtend);
  const collapsed = showToggle && !extend;

  useEffect(() => {
    runtime.handles.searchFormRef.current = formRef.current as unknown as
      | FormInstance
      | undefined;
  });
  useEffect(
    () => () => {
      runtime.handles.searchFormRef.current = undefined;
    },
    [runtime],
  );

  const displayedColumns: ProFormColumnsType<any, any>[] = collapsed
    ? proColumns.map((column, index) => {
        if (index <= 3) return column;
        const existing = column.formItemProps;
        return {
          ...column,
          formItemProps:
            typeof existing === 'function'
              ? (form: any, config?: any) => ({ ...existing(form, config), hidden: true })
              : { ...(existing as Record<string, unknown> | undefined), hidden: true },
        } as ProFormColumnsType<any, any>;
      })
    : proColumns;

  return (
    <BetaSchemaForm
      layoutType="Form"
      layout="inline"
      formRef={formRef}
      columns={displayedColumns}
      onFinish={(values: Record<string, unknown>) => {
        void runtime.search(values);
      }}
      onReset={() => {
        void runtime.resetSearch();
      }}
      onValuesChange={(
        changedValues: Record<string, unknown>,
        values: Record<string, unknown>,
      ) => {
        void onValuesChange?.(changedValues, values, formRef, ctx);
      }}
      submitter={{
        searchConfig: { submitText, resetText },
        submitButtonProps: { loading, icon: <SearchOutlined /> },
        resetButtonProps: { loading },
        render: (_, dom) => [
          <Space.Compact key="group">{dom.reverse()}</Space.Compact>,
          showToggle ? (
            <a
              key="more"
              onClick={() => setExtend((value) => !value)}
              data-testid="search-form-toggle"
            >
              {extend ? (
                <>
                  收起 <UpOutlined />
                </>
              ) : (
                <>
                  展开 <DownOutlined />
                </>
              )}
            </a>
          ) : null,
        ],
      }}
      omitNil
      style={{ marginBottom: 6, ...style }}
      className="page-runtime-search-form"
      {...(formProps as Record<string, unknown>)}
    />
  );
};

export default SearchForm;
