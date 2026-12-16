import { Button, Modal, Tabs } from 'antd';
import type { FC } from 'react';
import { memo, useState } from 'react';
import type { UploadButtonProps } from './type';
import Uploads from './uploads';

const UploadButton: FC<UploadButtonProps> = memo((props) => {
  const {
    modalTitle = '导入报表',
    text = '导入报表',
    modalWidth,
    trigger = false,
    tabs,
    ModalProps,
    buttonProps,
    buttonType = 'primary',
    ...params
  } = props;

  const [modalVisible, setModalVisible] = useState(false);

  const hideModal = () => {
    setModalVisible(false);
  };

  if (props.mode === 'noModal') return <Uploads {...params} />;

  return (
    <>
      {trigger ? (
        <a onClick={() => setModalVisible(true)}>{text}</a>
      ) : (
        <Button
          onClick={() => setModalVisible(true)}
          type={buttonType}
          {...buttonProps}
        >
          {text}
        </Button>
      )}
      <Modal
        {...ModalProps}
        title={modalTitle}
        open={modalVisible}
        onCancel={hideModal}
        onOk={hideModal}
        width={modalWidth}
        destroyOnHidden
        footer={[
          <Button key="back" type="primary" onClick={hideModal}>
            取消
          </Button>,
        ]}
      >
        {tabs ? (
          <Tabs
            style={{
              marginTop: '-24px',
            }}
            destroyOnHidden
            defaultActiveKey={tabs[0]?.key || '0'}
            items={tabs?.map((item, index) => ({
              label: item.title,
              key: item.key || `${index}`,
              children: <Uploads {...item} modalVisible={true} />,
            }))}
          />
        ) : (
          <Uploads
            {...params}
            modalVisible={modalVisible}
            setModalVisible={setModalVisible}
          />
        )}
      </Modal>
    </>
  );
});

export default UploadButton;
