import { useRequest } from 'ahooks';
import { Alert, Button, Divider, Modal, Progress, message } from 'antd';
import type { FC, ReactNode } from 'react';
import { useState, useEffect, memo } from 'react';
import type { GridApi } from 'ag-grid-community';
import { isEqual, isFunction, toSafeInteger } from 'lodash-es';

export type BatchHandlingType = {
  text?: string;
  modalTitle?: string;
  value?: any[];
  batch?: boolean;
  pollingFunc?: (val?: any) => Promise<{
    error: boolean;
    data: {
      errors?: string[];
      fail?: number;
      status?: 'SUCCESS' | 'SENDING';
      success?: number;
      total?: number;
    };
  }>;
  startFunc?: (val?: any) => any | Promise<any>;
  validate?: (val?: any) => any | Promise<any>;
  gridApi?: GridApi;
  questionsTitle?:
    | ((postValue: Record<string, any>[]) => ReactNode)
    | ReactNode;
  buttonDisabled?: boolean;
  onFinish?: (val?: any) => any | Promise<any>;
  formData?: Record<string, any>;
};

const BatchHandling: FC<BatchHandlingType> = memo((props) => {
  const {
    text,
    modalTitle,
    value = [],
    batch,
    pollingFunc,
    startFunc,
    validate,
    gridApi,
    questionsTitle,
    buttonDisabled,
    onFinish,
    formData,
  } = props;

  const [visible, setVisible] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  const [disabled, setDisabled] = useState(true);
  const [valueChange, setValueChange] = useState(false);
  const [postValue, setPostValue] = useState<Record<string, any>[]>(value);

  const { data, run, cancel } = useRequest(pollingFunc, {
    pollingInterval: 3000,
    pollingWhenHidden: false,
    pollingErrorRetryCount: 3,
    manual: true,
  });

  const onOk = async () => {
    setHintVisible(false);
    if (validate) {
      const { data: list } = await validate(postValue);
      if (list?.length) {
        await new Promise<void>((resolve, reject) => {
          Modal.confirm({
            // title: confirmRequestTitle || `请确认上传文件`,
            content: list,
            okText: '确认',
            cancelText: '取消',
            onOk: () => {
              resolve();
            },
            onCancel: () => {
              reject();
            },
          });
        });
      }
    }
    const { error } = await startFunc(postValue);
    if (error) return;
    run();
    setDisabled(true);
  };

  useEffect(() => {
    if (!visible || !data || data?.data?.status === 'SUCCESS') {
      cancel();
    }
    if (!data || (data?.data?.status === 'SUCCESS' && valueChange)) {
      setDisabled(false);
    }
    if (visible && data?.data?.status === 'SUCCESS' && onFinish) {
      onFinish(formData);
    }
  }, [data, visible]);

  return (
    <>
      {batch ? (
        <Button
          type="primary"
          disabled={buttonDisabled}
          onClick={() => {
            const selectedNodes = gridApi?.getSelectedNodes?.() || [];
            const selectValue = selectedNodes.map((item) => item.data);
            setValueChange(!isEqual(selectValue, postValue));
            setPostValue(selectValue);
            setVisible(true);
            run();
          }}
        >
          {text || '批量处理'}
        </Button>
      ) : (
        <Button
          type="link"
          disabled={buttonDisabled}
          onClick={() => {
            setVisible(true);
            run();
          }}
          style={{
            padding: '0px',
          }}
        >
          {text || '批量处理'}
        </Button>
      )}
      <Modal
        title={modalTitle || '批量处理'}
        open={visible}
        okButtonProps={{
          disabled,
        }}
        onOk={() => {
          if (!postValue.length) {
            message.info('请先勾选数据');
            return;
          }
          setHintVisible(true);
        }}
        onCancel={() => setVisible(false)}
      >
        {isFunction(questionsTitle)
          ? questionsTitle(postValue)
          : questionsTitle || '是否确认？'}
        <Divider />
        <Progress
          strokeColor={{
            '0%': '#108ee9',
            '100%': '#87d068',
          }}
          percent={toSafeInteger(
            ((data?.data?.success + data?.data?.fail) / data?.data?.total) *
              100,
          )}
          width={40}
        />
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
          <p>
            <span>发送条数: {data?.data?.total}</span>
            <span style={{ paddingLeft: '50px' }}>
              成功条数: {data?.data?.success}
            </span>
            <span style={{ paddingLeft: '50px' }}>
              失败条数: {data?.data?.fail}
            </span>
          </p>
          {data?.data?.errors?.map((item, index) => (
            <p>
              {index}: {item}
            </p>
          ))}
        </div>
      </Modal>
      <Modal
        title="提示"
        open={hintVisible}
        onOk={() => {
          onOk();
        }}
        onCancel={() => setHintVisible(false)}
      >
        <Alert
          showIcon
          message={
            <div style={{ marginLeft: 20 }}>{`您确定要发送${
              postValue?.length || 0
            }条吗?`}</div>
          }
          type="info"
        />
      </Modal>
    </>
  );
});

export default BatchHandling;
