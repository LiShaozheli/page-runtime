import { Space } from 'antd';
import type { FC } from 'react';
import { ActionRenderer } from '../actions/ActionRenderer';
import type { RowComponentsConfig } from '../../runtime/pageConfig';
import { DataPathProvider, useOptionalDataLocation } from '../../runtime/dataPool';
import { usePageRuntime } from '../../runtime/store';

/** 工具条动作布局：只负责左右两侧渲染共享的 ActionRenderer，不搬运状态或回调。 */
export const RowComponents: FC<RowComponentsConfig> = ({
  left = [],
  right = [],
  style,
}) => {
  const runtime = usePageRuntime();
  const location = useOptionalDataLocation();
  const basePath = location?.path ?? runtime.path;
  return (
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
          <DataPathProvider
            key={`${action.type}-${index}`}
            value={{ path: `${basePath}/left[${index}]` }}
          >
            <ActionRenderer action={action} />
          </DataPathProvider>
        ))}
      </Space>
      <Space wrap>
        {right.map((action, index) => (
          <DataPathProvider
            key={`${action.type}-${index}`}
            value={{ path: `${basePath}/right[${index}]` }}
          >
            <ActionRenderer action={action} />
          </DataPathProvider>
        ))}
      </Space>
    </div>
  );
};
