import { Collapse } from 'antd';
import type { FC } from 'react';
import type { NewCollapseConfig } from '../../runtime/pageConfig';
import { usePageState } from '../../runtime/store';
import ReportPage from '../ReportPage';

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
