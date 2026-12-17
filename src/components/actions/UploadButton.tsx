import { UploadOutlined } from '@ant-design/icons';
import { Button, Modal, Upload, message } from 'antd';
import type { UploadFile } from 'antd';
import type { FC } from 'react';
import { useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { actionErrorText, runAction } from './shared';
import type { UploadButtonConfig } from './types';

export const UploadButton: FC<UploadButtonConfig> = ({
  text = '导入文件',
  title = '导入文件',
  buttonType = 'link',
  accept,
  multiple = false,
  uploadRequest,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const submit = async () => {
    const file = fileList[0]?.originFileObj;
    if (!file) {
      message.info('请先选择文件');
      return;
    }
    setLoading(true);
    const result = await runAction(
      uploadRequest,
      ctx,
      multiple ? fileList.map((item) => item.originFileObj).filter(Boolean) : file,
      { refreshOnSuccess, onSuccess },
    );
    setLoading(false);
    if (!result.ok) {
      message.error(actionErrorText(result));
      return;
    }
    setOpen(false);
    setFileList([]);
  };

  return (
    <>
      <Button type={buttonType} onClick={() => setOpen(true)}>
        {text}
      </Button>
      <Modal
        title={title}
        open={open}
        confirmLoading={loading}
        onOk={submit}
        onCancel={() => setOpen(false)}
        okText="上传"
        cancelText="取消"
        destroyOnHidden
      >
        <Upload
          accept={accept?.map((ext) => `.${ext.replace(/^\./, '')}`).join(',')}
          maxCount={multiple ? undefined : 1}
          multiple={multiple}
          fileList={fileList}
          beforeUpload={() => false}
          onChange={({ fileList: next }) => setFileList(next)}
        >
          <Button icon={<UploadOutlined />}>选择文件</Button>
        </Upload>
      </Modal>
    </>
  );
};
