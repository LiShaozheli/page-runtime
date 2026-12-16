import { Button, Modal, Drawer, message } from 'antd';
import type { FC } from 'react';
import { useState, memo, useRef } from 'react';
import { quickRquest, ReportPage } from '..';
import type { ModalButtonType } from './typing';
import { isArray } from 'lodash-es';
import type { pageRefType } from '../ReportPage/typing';

const ModalButton: FC<ModalButtonType> = memo((props) => {
  const {
    text,
    modalTitle,
    buttonType,
    buttonProps,
    modalProps,
    page,
    tabProps,
    pageStyle,
    shellType,
    dataIndex,
    dataSource,
    key,
    gridApi,
    onFinish,
    formData,
    formRef,
    parentProps,
    beforeOpen,
    request,
  } = props;
  const [messageApi, contextHolder] = message.useMessage();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [newData, setNewData] = useState(dataSource);
  const [loading, setLoading] = useState(false);
  const pageRef = useRef<pageRefType>();

  const showModal = async () => {
    if (beforeOpen) {
      setLoading(true);
      const { open, data } = await beforeOpen?.(props, messageApi);
      setLoading(false);
      if (data) setNewData(data);
      if (!open) return;
    }
    setIsModalVisible(true);
  };

  const submit = async (data) => {
    setLoading(true);
    const { error } = await quickRquest(request, data, {
      data,
      gridApi,
      formData,
      parentProps,
      dataSource,
      newData,
      pageRef,
    });
    setLoading(false);
    if (error) return;
    onFinish?.();
    setIsModalVisible(false);
  };

  const handleOk = () => {
    if (request) return submit(pageRef.current.dataSource);
    return setIsModalVisible(false);
  };

  const handleCancel = () => {
    setIsModalVisible(false);
  };

  const Content =
    shellType === 'drawer' ? (
      <Drawer
        title={modalTitle || text}
        open={isModalVisible}
        onClose={handleCancel}
        destroyOnHidden
        styles={{
          body: isArray(page) ? { paddingTop: 0 } : null,
        }}
        {...(modalProps || {})}
      >
        <ReportPage
          {...{
            ref: pageRef,
            dataSource: newData,
            page,
            tabProps,
            pageStyle,
            parentProps: [
              {
                formRef,
                gridApi,
                formData,
                onFinish,
              },
              ...(parentProps || []),
            ],
          }}
        />
      </Drawer>
    ) : (
      <Modal
        title={modalTitle || text}
        open={isModalVisible}
        onOk={handleOk}
        onCancel={handleCancel}
        destroyOnHidden
        styles={{
          body: isArray(page) ? { paddingTop: 0 } : null,
        }}
        {...(modalProps || {})}
      >
        <ReportPage
          {...{
            ref: pageRef,
            dataSource: newData,
            page,
            tabProps,
            pageStyle,
            parentProps: [
              {
                formRef,
                gridApi,
                formData,
                onFinish,
              },
              ...(parentProps || []),
            ],
          }}
        />
      </Modal>
    );

  return (
    <>
      {contextHolder}
      <Button
        type={buttonType || 'primary'}
        onClick={showModal}
        loading={loading}
        {...buttonProps}
        key={key || dataIndex}
      >
        {text || 'Modal'}
      </Button>
      {Content}
    </>
  );
});

export default ModalButton;
