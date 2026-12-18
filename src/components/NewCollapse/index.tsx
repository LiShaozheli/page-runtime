import { Collapse } from 'antd';
import type { FC } from 'react';
import type { NewCollapseConfig } from '../../runtime/pageConfig';
import { usePageState } from '../../runtime/store';
import ReportPage from '../ReportPage';

/** 折叠面板：每个面板内嵌独立 ReportPage，dataKey 从父级 dataSource 切片后显式传入。 */
export const NewCollapse: FC<NewCollapseConfig> = ({
  dataKey,
  panels,
}) => {
  const dataSource = usePageState((state) => state.dataSource);

  return (
    <Collapse
      ghost
      defaultActiveKey={panels
        .map((panel, index) =>
          panel.defaultOpen ? panel.key ?? String(index) : null,
        )
        .filter((key): key is string => key !== null)}
      items={panels.map((panel, index) => ({
        key: panel.key ?? String(index),
        label: panel.title,
        children: (
          <ReportPage
            page={panel.page}
            dataSource={dataSource}
            dataKey={panel.dataKey ?? dataKey}
          />
        ),
      }))}
    />
  );
};
