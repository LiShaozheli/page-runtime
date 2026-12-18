import { Button, Drawer, Modal } from 'antd';
import type { FC } from 'react';
import { useRef, useState } from 'react';
import { useActionContext } from '../../runtime/store';
import type { PageRuntime } from '../../runtime/types';
import ReportPage from '../ReportPage';
import { useFeedback } from '../feedback';
import { actionErrorText, runAction } from './shared';
import type { ModalButtonConfig } from './types';

export const ModalButton: FC<ModalButtonConfig> = ({
  text,
  page,
  shellType = 'modal',
  title,
  buttonType = 'link',
  request,
  width = 720,
  drawerWidth = 720,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const nestedRuntimeRef = useRef<PageRuntime>(null);

  const close = () => setOpen(false);
  const nestedDataSource = ctx.record ?? ctx.dataSource;

  const confirm = async () => {
    if (!request) {
      close();
      return;
    }
    setLoading(true);
    const latestNestedData =
      nestedRuntimeRef.current?.store.getState().dataSource ?? nestedDataSource;
    const result = await runAction(request, ctx, latestNestedData, {
      refreshOnSuccess,
      onSuccess,
    });
    setLoading(false);
    if (!result.ok) {
      message.error(actionErrorText(result));
      return;
    }
    close();
  };

  const content = (
    <ReportPage ref={nestedRuntimeRef} page={page} dataSource={nestedDataSource} />
  );

  return (
    <>
      <Button type={buttonType} onClick={() => setOpen(true)}>
        {text}
      </Button>
      {shellType === 'drawer' ? (
        <Drawer
          title={title ?? text}
          open={open}
          width={drawerWidth}
          onClose={close}
          destroyOnHidden
        >
          {content}
        </Drawer>
      ) : (
        <Modal
          title={title ?? text}
          open={open}
          width={width}
          confirmLoading={loading}
          onOk={confirm}
          onCancel={close}
          okText={request ? '确定' : undefined}
          cancelText={request ? '取消' : '关闭'}
          footer={request ? undefined : <Button onClick={close}>关闭</Button>}
          destroyOnHidden
        >
          {content}
        </Modal>
      )}
    </>
  );
};
