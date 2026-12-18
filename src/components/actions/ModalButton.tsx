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
  modalTitle,
  buttonType = 'link',
  request,
  width = 720,
  drawerWidth = 720,
  buttonProps,
  modalProps,
  pageStyle,
  tabProps,
  dataSource: explicitDataSource,
  beforeOpen,
  onFinish,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nestedSource, setNestedSource] = useState<unknown>(
    explicitDataSource ?? ctx.record ?? ctx.dataSource,
  );
  const nestedRuntimeRef = useRef<PageRuntime>(null);

  const close = () => setOpen(false);
  const nestedDataSource = nestedSource;
  const displayTitle = modalTitle ?? title ?? text;

  const show = async () => {
    let nextSource = explicitDataSource ?? ctx.record ?? ctx.dataSource;
    if (beforeOpen) {
      const decision = await beforeOpen(ctx);
      if (decision === false) return;
      if (typeof decision === 'object' && decision !== null) {
        if (!decision.open) return;
        if ('data' in decision) nextSource = decision.data;
      }
    }
    setNestedSource(nextSource);
    setOpen(true);
  };

  const confirm = async () => {
    if (!request) {
      close();
      await onFinish?.();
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
    await onFinish?.();
  };

  return (
    <>
      <Button
        {...buttonProps}
        type={buttonType}
        onClick={() => {
          void show();
        }}
      >
        {text}
      </Button>
      {shellType === 'drawer' ? (
        <Drawer
          {...(modalProps as Record<string, unknown> | undefined)}
          title={displayTitle}
          open={open}
          width={drawerWidth}
          onClose={close}
          destroyOnHidden
        >
          <ReportPage
            ref={nestedRuntimeRef}
            page={page}
            dataSource={nestedDataSource}
            pageStyle={pageStyle}
            tabProps={tabProps}
          />
        </Drawer>
      ) : (
        <Modal
          {...(modalProps as Record<string, unknown> | undefined)}
          title={displayTitle}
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
          <ReportPage
            ref={nestedRuntimeRef}
            page={page}
            dataSource={nestedDataSource}
            pageStyle={pageStyle}
            tabProps={tabProps}
          />
        </Modal>
      )}
    </>
  );
};
