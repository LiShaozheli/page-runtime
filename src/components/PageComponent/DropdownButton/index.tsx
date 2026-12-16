import { DownOutlined } from '@ant-design/icons';
import type { ProFormInstance } from '@ant-design/pro-components';
import type { GridApi } from 'ag-grid-community';
import type { DropdownProps } from 'antd';
import { Button, Dropdown, Space } from 'antd';
import type { ButtonType } from 'antd/lib/button';
import type { ItemType } from 'antd/lib/menu/interface';
import { isFunction } from 'lodash-es';
import type { FC } from 'react';
import { memo } from 'react';
import type { RequestOptions } from '../QuickRequest';
import type {
  beforeDownloadParam,
  DowlondRequestType,
} from '../DownloadExcel/typing';
import type { requestObjType } from '../QuickRequest';
import { quickRquest } from '../QuickRequest';
import type { ParentPropsType } from '../ReportPage/typing';

export type ItemProps = ({
  onClickType: 'download' | 'menu';
  request?: DowlondRequestType | requestObjType;
  fileName?: string | ((formData: Record<string, any>) => string);
  getFilename?: (response: string) => string;
  preview?: boolean;
  beforeDownload?: (
    formData: {
      page?: number;
      pageSize?: number;
    } & Record<string, any>,
    option: RequestOptions,
    pageFormRef: ProFormInstance,
  ) => Promise<beforeDownloadParam> | beforeDownloadParam;
} & ItemType)[];

export type DropdownButtonProps = {
  buttonType: ButtonType;
  text: string;
  items?: ItemProps;
  formRef?: ProFormInstance;
  gridApi?: GridApi;
  dataSource?: Record<string, any>;
  formData?: Record<string, any>;
  parentProps?: ParentPropsType;
  onFinish?: (val?: any) => any | Promise<any>;
} & DropdownProps;

const DropdownButton: FC<DropdownButtonProps> = memo((props) => {
  const {
    buttonType,
    text,
    items,
    formRef,
    gridApi,
    dataSource,
    formData,
    onFinish,
    parentProps,
    ...dropdownProps
  } = props;

  const onClick = async (key) => {
    const options: RequestOptions = {
      responseType: 'blob',
      getResponse: true,
    };
    const {
      request,
      onClickType = 'menu',
      preview,
      fileName,
      getFilename,
    } = items.find((item) => item.key === key);
    const { error, data } = await quickRquest(
      request,
      undefined,
      {
        dataSource,
        formData,
        formRef,
        gridApi,
        parentProps,
      },
      onClickType === 'download' ? options : {},
    );

    if (error) return;

    if (onClickType === 'download') {
      let name = '';
      if (fileName) {
        if (isFunction(fileName)) {
          name = fileName(formRef?.getFieldsValue());
        } else {
          name = fileName;
        }
      } else {
        const contentDisposition = data.response.headers.get(
          'content-disposition',
        );
        name = getFilename
          ? getFilename(contentDisposition)
          : contentDisposition?.split('*=')[1]?.substring(7);
      }

      const filename = decodeURIComponent(name);
      const a = document.createElement('a');
      const url = window.URL.createObjectURL(data.data);
      a.href = url;
      if (preview) {
        a.target = '_blank';
      } else {
        a.download = filename;
      }

      a.click();
      window.URL.revokeObjectURL(url);
    } else {
      await onFinish?.(formData);
    }
  };

  return (
    <Dropdown
      menu={{ items, onClick: ({ key }) => onClick(key) }}
      trigger={['click']}
      {...dropdownProps}
    >
      {buttonType === 'link' ? (
        <a>
          <Space>
            {text}
            <DownOutlined />
          </Space>
        </a>
      ) : (
        <Button type={buttonType}>
          <Space>
            {text}
            <DownOutlined />
          </Space>
        </Button>
      )}
    </Dropdown>
  );
});

export default DropdownButton;
