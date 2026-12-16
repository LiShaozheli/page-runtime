import { BetaSchemaForm } from '@ant-design/pro-components';
import { Button } from 'antd';
import type { FC } from 'react';
import { useState, memo } from 'react';
import type { DownloadExcelProps } from './typing';
import { isFunction } from 'lodash-es';
import type { RequestOptions } from '../QuickRequest';
import { quickRquest } from '../QuickRequest';

const DownloadExcel: FC<DownloadExcelProps> = memo((props) => {
  const {
    request,
    formData,
    text,
    mode,
    formProps,
    type,
    fileName,
    formRef,
    beforeDownload,
    getFilename,
    preview,
    dataSource,
    disabled,
    parentProps,
    modalTitle,
    modalProps,
    ...option
  } = props;
  const [downLoading, setDownLoading] = useState(false);

  const onClick = async (modalFormData = {}) => {
    let param = formRef?.getFieldsValue() || {};
    let options: RequestOptions = {
      responseType: 'blob',
      getResponse: true,
    };

    if (beforeDownload) {
      const data = await beforeDownload(param, options, formRef, modalFormData);

      if (!data) return;
      param = data?.param || param;
      options = data?.option || options;
    }

    setDownLoading(true);

    const { error, data } = await quickRquest(
      request,
      undefined,
      { param, formData, dataSource, formRef, parentProps, modalFormData },
      options,
    );
    setDownLoading(false);
    if (error) return;

    let name = '';
    if (fileName) {
      if (isFunction(fileName)) {
        name = fileName({ formData, dataSource, param, modalFormData });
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
  };

  if (mode === 'ModalForm') {
    return (
      <BetaSchemaForm
        layoutType="ModalForm"
        onFinish={onClick}
        modalProps={{
          ...(modalProps || {}),
          title: modalTitle || '导出Excel',
          destroyOnClose: true,
        }}
        trigger={
          <Button
            type={type}
            loading={downLoading}
            disabled={isFunction(disabled) ? disabled(formData) : disabled}
            {...option}
          >
            {text || '导出Excel'}
          </Button>
        }
        width={500}
        layout="horizontal"
        labelCol={{ span: 6 }}
        wrapperCol={{ span: 18 }}
        {...formProps}
      />
    );
  }

  return (
    <Button
      {...option}
      type={type}
      loading={downLoading}
      onClick={() => onClick()}
      disabled={isFunction(disabled) ? disabled(formData) : disabled}
    >
      {text || '导出Excel'}
    </Button>
  );
});

export default DownloadExcel;
