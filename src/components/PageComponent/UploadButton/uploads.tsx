import { Button, message, Modal, notification, Spin, Upload } from 'antd';
import type { FC, ReactNode } from 'react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  RcFile,
  UploadChangeParam,
  UploadFile,
} from 'antd/lib/upload/interface';
import { UploadOutlined } from '@ant-design/icons';
import type { ProFormInstance } from '@ant-design/pro-components';
import { BetaSchemaForm } from '@ant-design/pro-components';
import type { UploadsProps } from './type';
import { map, isArray, isObject } from 'lodash-es';
import { quickRquest } from '../QuickRequest';
import { useRequest } from 'ahooks';
import { getToken } from '../../../utils/token';

const Uploads: FC<UploadsProps> = (props) => {
  const {
    apiConfig,
    maxCount = 1,
    uploadTitle = '上传文件',
    mimeTypes = ['xls', 'xlsx'],
    showUploadList = false,
    isShowLoading = true,
    onUploadSuccess,
    schemaForm,
    templateList,
    onFinish,
    uploadRequest,
    formData,
    dataSource,
    formRef: pageFormRef,
    modalVisible,
    setModalVisible,
    pollingrequest,
    confirmBeforeUpload,
    confirmRequest,
    showOperationInstructions = true,
    showInfoBox = false,
    confirmWidth = 500,
    confirmTitle,
    confirmRequestTitle,
    mode,
    parentProps,
    gridLayoutApi,
    resFileRequest,
  } = props;

  const [fileLists, setFileList] = useState<UploadFile<any>[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [downloadLoading, setDownloadLoading] = useState<boolean>(false);
  const [downloadResFileLoading, setDownloadResFileLoading] =
    useState<boolean>(false);
  const [fieldsValue, setFieldsValue] = useState<Record<any, any>>(
    apiConfig?.params || {},
  );
  const [errorResult, setErrorResult] = useState<any[] | Record<any, any>>();
  const [resFileName, setResFileName] = useState<string>();
  const formRef = useRef<ProFormInstance>();

  useEffect(() => {
    if (modalVisible && schemaForm?.value) {
      formRef.current?.setFieldsValue(schemaForm.value);
    }
  }, [schemaForm?.value, modalVisible]);

  const polling = useRequest(
    () => quickRquest(pollingrequest?.request, {}),
    pollingrequest,
  );

  useEffect(() => {
    pollingrequest?.onChange?.({
      data: polling.data,
      run: polling.run,
      cancel: polling.cancel,
      setDataSource: setErrorResult,
      setLoading,
      parentProps,
      gridLayoutApi,
      onFinish,
      setResFileName,
    });
  }, [polling.data]);

  useEffect(() => {
    if (!pollingrequest) polling.cancel();
  }, [pollingrequest]);

  const handleUploadChange = useCallback(
    (info: UploadChangeParam<UploadFile<any>>) => {
      const data = {
        ...info,
        fileList: maxCount ? info.fileList.slice(-maxCount) : info.fileList,
      };

      const { response, status } = data.file;

      if (response?.error || status === 'error') {
        notification.error({
          message: '接口返回错误',
          description: response?.error,
        });
        setFileList([
          {
            ...data.fileList[0],
            status: 'error',
          },
        ]);
        setLoading(false);
        return;
      }

      setFileList(data.fileList);

      if (status === 'done') {
        if (response?.error) {
          message.error(`${response.error || '批量导入失败'}`);
          return;
        }

        setLoading(false);
        setModalVisible?.(false);
        if (onUploadSuccess) {
          onUploadSuccess(data.fileList, data.file, onFinish);
        }
        if (pollingrequest) {
          polling.run();
        }
      }
    },
    [maxCount, onUploadSuccess],
  );

  /**
   * description 文件上传前判断文件类型
   */
  const checkFileType = (file: RcFile, types: string[] = []) => {
    if (types.length === 0) {
      return true;
    }
    /** 判断文件类型是否允许上传，比较类型不区分大小写 */
    const type = types.map((item) => item.toLowerCase());
    const nameType = file.name.split('.').pop()?.toLowerCase() || '';
    if (type.includes(nameType)) {
      return true;
    }
    notification.error({
      message: `文件上传只支持${types.join(',')}类型`,
    });
    return false;
  };

  /**
   * description 获取表单输入参数
   */
  const getFieldsValue = async (): Promise<boolean> => {
    if (!schemaForm) {
      return true;
    }
    await formRef.current?.validateFields();

    const fieldsValues = formRef.current?.getFieldsValue();
    let params = { ...(apiConfig?.params || {}), ...fieldsValues };
    if (schemaForm?.processingParams) {
      params = schemaForm?.processingParams(params) || params;
    }
    setFieldsValue(params);
    return params;
  };

  const confirm = async (file, fields) => {
    await new Promise((resolve, reject) => {
      Modal.confirm({
        title: confirmTitle || `请确认上传文件`,
        content: [<p style={{ marginTop: 18 }}>《{file.name}》</p>],
        okText: '确认',
        cancelText: '取消',
        width: confirmWidth,
        onOk: () => {
          resolve(file);
        },
        onCancel: () => {
          reject();
        },
      });
    });

    if (confirmRequest) {
      const { error, data, disabled } = await quickRquest<{
        error: boolean;
        data: ReactNode;
        disabled?: boolean;
      }>(confirmRequest, undefined, {
        file,
        formData,
        dataSource,
        fieldsValue: fields,
        parentProps,
        gridLayoutApi,
        pageFormRef,
      });

      if (error) {
        await new Promise((resolve, reject) => reject());
      }
      if (data === false) return;

      await new Promise((resolve, reject) => {
        Modal.confirm({
          title: confirmRequestTitle || `请确认上传文件`,
          content: data,
          okText: '确认',
          cancelText: '取消',
          okButtonProps: { disabled },
          width: confirmWidth,
          onOk: () => {
            resolve(file);
          },
          onCancel: () => {
            reject();
          },
        });
      });
    }
  };

  /**
   * description 上传前检查
   */
  const beforeUpload = async (
    file: RcFile,
    FileList: RcFile[],
    types: string[] = [],
  ) => {
    const type = checkFileType(file, types);
    const fields = await getFieldsValue();

    if (!type || !fields) {
      return false;
    }

    if (confirmBeforeUpload) {
      await confirm(file, fields);
    }

    setLoading(true);
    if (!uploadRequest) return true;

    const {
      error,
      data,
      resFileName: resFileNames,
    } = await quickRquest(uploadRequest, undefined, {
      file,
      FileList,
      onFinish,
      formData,
      dataSource,
      pageFormRef,
      fieldsValue: fields,
      parentProps,
      message,
      gridLayoutApi,
    });

    setLoading(false);

    if (pollingrequest) {
      polling.run();
    }
    if (!error) {
      setModalVisible(false);
      return false;
    }

    if (isArray(data) || isObject(data)) setErrorResult(data);
    if (resFileNames) setResFileName(resFileNames);

    return false;
  };

  if (mode === 'noModal')
    return (
      <Upload
        action={`${apiConfig?.prefix ?? '/'}${apiConfig?.url}`}
        data={
          apiConfig?.useParam
            ? fieldsValue
            : {
                method: apiConfig?.method,
                params: JSON.stringify(fieldsValue ?? {}),
              }
        }
        fileList={fileLists}
        headers={{ Authorization: `Bearer ${getToken()}` }}
        onChange={handleUploadChange}
        beforeUpload={(file, FileList) =>
          beforeUpload(file, FileList, mimeTypes)
        }
        showUploadList={showUploadList}
        multiple={maxCount > 1}
        maxCount={maxCount}
      >
        <Button icon={<UploadOutlined />} loading={loading}>
          {uploadTitle}
        </Button>
      </Upload>
    );

  return (
    <>
      <Spin spinning={isShowLoading ? loading : false}>
        <div
          style={{
            borderWidth: 0,
            borderColor: '#e8e8e8',
            borderStyle: 'solid',
          }}
        >
          {schemaForm && (
            <BetaSchemaForm
              formRef={formRef}
              columns={schemaForm.columns}
              layout="horizontal"
              submitter={false}
              labelCol={schemaForm.labelCol || { span: 6 }}
              wrapperCol={schemaForm.wrapperCol || { span: 18 }}
            />
          )}
          <div style={{ textAlign: 'center', margin: '30px' }}>
            <Upload
              action={`${apiConfig?.prefix ?? '/'}${apiConfig?.url}`}
              data={
                apiConfig?.useParam
                  ? fieldsValue
                  : {
                      method: apiConfig?.method,
                      params: JSON.stringify(fieldsValue ?? {}),
                    }
              }
              fileList={fileLists}
              headers={{ Authorization: `Bearer ${getToken()}` }}
              onChange={handleUploadChange}
              beforeUpload={(file, FileList) =>
                beforeUpload(file, FileList, mimeTypes)
              }
              showUploadList={showUploadList}
              multiple={maxCount > 1}
              maxCount={maxCount}
            >
              <Button icon={<UploadOutlined />} loading={loading}>
                {uploadTitle}
              </Button>
            </Upload>
          </div>
        </div>
        {showOperationInstructions && (
          <>
            <p style={{ marginTop: '20px' }}>操作说明:</p>
            <p style={{ marginLeft: '20px' }}>
              1.仅支持导入 {mimeTypes.join(', ')} 格式的文件
            </p>
            <p style={{ marginLeft: '20px' }}>
              {templateList?.length && (
                <>
                  2.导入模板下载：
                  {map(templateList, (item, index) => (
                    <Button
                      type="link"
                      loading={downloadLoading}
                      key={index}
                      style={{ padding: 0 }}
                      onClick={async () => {
                        setDownloadLoading(true);
                        const { error, data } = await quickRquest(
                          item.request,
                          undefined,
                          undefined,
                          {
                            responseType: 'blob',
                            getResponse: true,
                          },
                        );
                        setDownloadLoading(false);
                        if (error) return;

                        const filename = decodeURIComponent(item.fileName);
                        const a = document.createElement('a');
                        const url = window.URL.createObjectURL(data.data);
                        a.href = url;
                        a.download = filename;
                        a.click();
                        window.URL.revokeObjectURL(url);
                      }}
                    >
                      {item.fileName}
                    </Button>
                  ))}
                </>
              )}
            </p>
          </>
        )}
      </Spin>
      {(errorResult || showInfoBox) && (
        <div
          style={{
            marginTop: 14,
            width: '100%',
            height: 150,
            backgroundColor: '#F0F2F5',
            overflowY: 'auto',
            padding: '4px 11px',
          }}
        >
          {isArray(errorResult)
            ? errorResult?.map((item) => <p style={{ margin: 0 }}>{item}</p>)
            : isObject(errorResult) &&
              Object.keys(errorResult).map((key) => (
                <p style={{ margin: 0 }}>
                  {key}: {errorResult[key]}
                </p>
              ))}
        </div>
      )}
      {resFileName && (
        <Button
          type="link"
          loading={downloadResFileLoading}
          style={{ padding: 0 }}
          onClick={async () => {
            setDownloadResFileLoading(true);
            const { error, data } = await quickRquest(
              resFileRequest,
              { resFileName },
              undefined,
              {
                responseType: 'blob',
                getResponse: true,
              },
            );
            setDownloadResFileLoading(false);
            if (error) return;

            const filename = decodeURIComponent(resFileName);
            const a = document.createElement('a');
            const url = window.URL.createObjectURL(data.data);
            a.href = url;
            a.download = filename;
            a.click();
            window.URL.revokeObjectURL(url);
          }}
        >
          {resFileName}
        </Button>
      )}
    </>
  );
};

export default Uploads;
