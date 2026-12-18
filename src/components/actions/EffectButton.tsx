import { Button, Popconfirm } from 'antd';
import type { FC } from 'react';
import { useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { actionErrorText, runAction } from './shared';
import { useFeedback } from '../feedback';
import type { EffectButtonConfig } from './types';

export const EffectButton: FC<EffectButtonConfig> = ({
  text = '执行',
  request,
  buttonType = 'link',
  confirm = false,
  confirmText,
  danger = false,
  buttonProps,
  disabled = false,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [loading, setLoading] = useState(false);
  const disabledValue = typeof disabled === 'function' ? disabled(ctx) : disabled;

  const run = async () => {
    setLoading(true);
    const result = await runAction(request, ctx, ctx.record ?? ctx.dataSource, {
      refreshOnSuccess,
      onSuccess,
    });
    setLoading(false);
    if (!result.ok) message.error(actionErrorText(result));
  };

  const button = (
    <Button
      {...buttonProps}
      type={buttonType}
      loading={loading}
      danger={danger}
      disabled={disabledValue}
      onClick={confirm || confirmText ? undefined : run}
    >
      {text}
    </Button>
  );

  if (!confirm && !confirmText) return button;
  return (
    <Popconfirm
      title={confirmText ?? '确认执行该操作？'}
      onConfirm={run}
      okText="确定"
      cancelText="取消"
    >
      {button}
    </Popconfirm>
  );
};
