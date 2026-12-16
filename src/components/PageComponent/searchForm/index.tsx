import type { FC } from 'react';
import { useState } from 'react';
import { quickRquest } from '../QuickRequest';
import styles from './index.module.less';
import { BetaSchemaForm } from '@ant-design/pro-components';
import type {
  FormInstance,
  ProFormColumnsType,
} from '@ant-design/pro-components';
import type { requestType } from '../QuickRequest';
import { DownOutlined, SearchOutlined, UpOutlined } from '@ant-design/icons';
import { isFunction } from 'lodash-es';
import { Space } from 'antd';
import { RequestOptionsType } from '@ant-design/pro-components';
import type { FormSchema } from '../typings';

export interface SearchFormPorps
  extends Omit<
    FormSchema,
    'columns' | 'className' | 'layoutType' | 'onValuesChange'
  > {
  type: 'form';
  /** ProForm 的 columns，详情见 Schema Form 中的描述 */
  columns?: ({
    request?: requestType<RequestOptionsType[]>;
  } & Omit<ProFormColumnsType, 'request'>)[];
  dataIndex?: string | number;
  dataSource?: Record<string, any> | Record<string, any>[];
  loading?: boolean;
  onValuesChange?: (
    changedValues: any,
    values: any,
    formRef: React.MutableRefObject<FormInstance<any> | undefined | null>,
  ) => void | Promise<void>;
  datas?: any[];
  /** 搜索表单是否默认展开，默认为false */
  defaultExtend?: boolean;
}

const SearchForm: FC<SearchFormPorps> = (props) => {
  const {
    columns,
    onFinish,
    onReset,
    loading,
    formRef: searchFormRef,
    onValuesChange,
    datas,
    defaultExtend = false,
    ...form
  } = props;
  const [extend, setExpend] = useState(defaultExtend);

  const searchColumns = columns?.map((column) => ({
    ...column,
    ...(column.request
      ? {
          request: ((params, props) =>
            quickRquest(column.request, params, props)) as any,
        }
      : {}),
    fieldProps: isFunction(column.fieldProps)
      ? column.fieldProps
      : {
          ...column.fieldProps,
          style: { minWidth: 200 },
        },
    valueEnum: isFunction(column.valueEnum)
      ? column.valueEnum(datas)
      : column.valueEnum,
  }));

  return (
    <BetaSchemaForm
      layoutType="Form"
      submitter={{
        searchConfig: { submitText: '查询' },
        submitButtonProps: { loading, icon: <SearchOutlined /> },
        resetButtonProps: { loading },
        render: (_, dom) => {
          return [
            <Space.Compact key="group">{dom.reverse()}</Space.Compact>,
            (columns || []).length > 4 ? (
              <a
                key="more"
                onClick={() => {
                  setExpend((prev) => !prev);
                }}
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
          ];
        },
      }}
      onValuesChange={(changedValues, values) =>
        onValuesChange?.(changedValues, values, searchFormRef)
      }
      {...form}
      layout="inline"
      columns={
        extend
          ? searchColumns
          : searchColumns.map((column, index) =>
              index > 3
                ? {
                    ...column,
                    formItemProps: { hidden: true },
                  }
                : column,
            )
      }
      onFinish={onFinish}
      formRef={searchFormRef}
      onReset={onReset}
      className={styles.formButton}
      omitNil={true}
      style={{ marginBottom: 6 }}
    />
  );
};

export default SearchForm;
