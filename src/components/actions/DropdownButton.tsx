import { DownOutlined } from '@ant-design/icons';
import { Button, Dropdown } from 'antd';
import type { FC } from 'react';
import { useActionContext } from '../../runtime/store';
import type { ActionRequestContext } from '../../runtime/types';
import { actionErrorText, downloadBlob, runAction } from './shared';
import { useFeedback } from '../feedback';
import type { DropdownButtonConfig } from './types';

export const DropdownButton: FC<DropdownButtonConfig> = ({
  text,
  buttonType = 'link',
  items,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();

  const onClick = async (key: string) => {
    const item = items.find((candidate) => candidate.key === key);
    if (!item) return;
    const arg =
      typeof item.arg === 'function'
        ? (item.arg as (requestCtx: ActionRequestContext) => unknown)(ctx)
        : item.arg !== undefined
          ? item.arg
          : ctx.record ?? ctx.dataSource;
    const result = await runAction(item.request, ctx, arg, {
      refreshOnSuccess: item.refreshOnSuccess,
      onSuccess: item.onSuccess,
    });
    if (!result.ok) {
      message.error(actionErrorText(result));
      return;
    }
    if (item.action === 'download') {
      const saved = downloadBlob(result.data, item.fileName, ctx);
      if (!saved) message.error('导出结果不是文件数据');
    }
  };

  const menuItems = items.map((item) => ({ key: item.key, label: item.label }));
  return (
    <Dropdown
      menu={{ items: menuItems, onClick: ({ key }) => void onClick(key) }}
      trigger={['click']}
    >
      <Button type={buttonType}>
        {text} <DownOutlined />
      </Button>
    </Dropdown>
  );
};
