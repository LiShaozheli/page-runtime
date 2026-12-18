import { Button, Modal } from 'antd';
import type { FC } from 'react';
import { useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { actionErrorText, runAction } from './shared';
import { useFeedback } from '../feedback';
import type { BatchHandlingConfig } from './types';

export const BatchHandling: FC<BatchHandlingConfig> = ({
  text = '批量处理',
  title = '批量处理',
  buttonType = 'link',
  request,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const count = ctx.selectedRows.length;

  const run = async () => {
    if (count === 0) {
      message.info('请先勾选数据');
      return;
    }
    setLoading(true);
    const result = await runAction(request, ctx, ctx.selectedRows, {
      refreshOnSuccess,
      onSuccess,
    });
    setLoading(false);
    if (!result.ok) {
      message.error(actionErrorText(result));
      return;
    }
    setOpen(false);
  };

  return (
    <>
      <Button
        type={buttonType}
        disabled={count === 0}
        onClick={() => setOpen(true)}
      >
        {text}
      </Button>
      <Modal
        title={title}
        open={open}
        confirmLoading={loading}
        onOk={run}
        onCancel={() => setOpen(false)}
        okText="确定"
        cancelText="取消"
        destroyOnHidden
      >
        确认处理选中的 {count} 条数据？
      </Modal>
    </>
  );
};
