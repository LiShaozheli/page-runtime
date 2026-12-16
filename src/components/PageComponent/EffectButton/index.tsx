import { Popconfirm, Button } from 'antd';
import type { FC } from 'react';
import { memo, useState } from 'react';
import type { EffectButtonProps } from './typing';
import { quickRquest } from '../QuickRequest';

const EffectButton: FC<EffectButtonProps> = memo((props) => {
  const {
    text = '异步请求按钮',
    request,
    dataSource,
    onFinish,
    type = 'link',
    dataIndex,
    key,
    confirm,
    confirmText,
    formData,
    parentProps,
    polling,
    gridApi,
    ...buttonProps
  } = props;
  const [loading, setLoading] = useState(false);

  const onClick = async () => {
    setLoading(true);

    const { error } = await quickRquest(request, undefined, {
      dataSource,
      formData,
      polling,
      gridApi,
      parentProps,
    });

    if (error) {
      setLoading(false);
      return;
    }

    if (onFinish) {
      await onFinish(formData);
    }
    setLoading(false);
  };

  if (confirm) {
    return (
      <Popconfirm
        title={confirmText}
        onConfirm={onClick}
        okText="确定"
        cancelText="取消"
      >
        <Button type={type} loading={loading} {...buttonProps}>
          {text}
        </Button>
      </Popconfirm>
    );
  }

  return (
    <Button
      loading={loading}
      onClick={onClick}
      type={type}
      key={dataIndex || key}
      {...buttonProps}
    >
      {text}
    </Button>
  );
});

export default EffectButton;
