import { Space } from 'antd';
import type { FC } from 'react';
import { ActionRenderer } from '../actions/ActionRenderer';
import type { RowComponentsConfig } from '../../runtime/pageConfig';

/** 工具条动作布局：只负责左右两侧渲染共享的 ActionRenderer，不搬运状态或回调。 */
export const RowComponents: FC<RowComponentsConfig> = ({
  left = [],
  right = [],
  style,
}) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
      marginBottom: 12,
      ...style,
    }}
  >
    <Space wrap>
      {left.map((action, index) => (
        <ActionRenderer
          key={`${action.type}-${index}`}
          action={action}
        />
      ))}
    </Space>
    <Space wrap>
      {right.map((action, index) => (
        <ActionRenderer
          key={`${action.type}-${index}`}
          action={action}
        />
      ))}
    </Space>
  </div>
);
