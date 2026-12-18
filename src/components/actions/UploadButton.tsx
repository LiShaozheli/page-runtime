import { UploadOutlined } from '@ant-design/icons';
import { Button, Modal, Upload } from 'antd';
import type { UploadFile } from 'antd';
import type { FC } from 'react';
import { useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { actionErrorText, downloadBlob, runAction } from './shared';
import { useFeedback } from '../feedback';
import type { UploadButtonConfig } from './types';

export const UploadButton: FC<UploadButtonConfig> = ({
  text = '导入文件',
  title = '导入文件',
  buttonType = 'link',
  accept,
  multiple = false,
  maxSizeMB,
  templates = [],
  uploadRequest,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const submit = async () => {
    const file = fileList[0]?.originFileObj;
    if (!file) {
      message.info('请先选择文件');
      return;
    }
    if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
      message.error(`文件大小不能超过 ${maxSizeMB} MB`);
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
        {templates.length ? (
          <div style={{ marginBottom: 12 }}>
            {templates.map((template) => (
              <Button
                key={template.text}
                type="link"
                size="small"
                onClick={async () => {
                  const result = await runAction(
                    template.request,
                    ctx,
                    ctx.dataSource,
                  );
                  if (!result.ok) {
                    message.error(actionErrorText(result));
                    return;
                  }
                  if (!downloadBlob(result.data, template.fileName, ctx)) {
                    message.error('模板结果不是文件数据');
                  }
                }}
              >
                {template.text}
              </Button>
            ))}
          </div>
        ) : null}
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
