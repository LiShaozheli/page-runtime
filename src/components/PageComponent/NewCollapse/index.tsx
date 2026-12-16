import { Collapse, Typography } from 'antd';
import type { FC } from 'react';
import { useState, useEffect, memo } from 'react';
import ReportPage from '../ReportPage';
import styles from './index.module.less';
import type { NewCollapseProps } from './typing';

const { Panel } = Collapse;

const NewCollapse: FC<NewCollapseProps> = memo((props) => {
  const { data, dataIndex, dataSource, key } = props;
  const [newDataSource, setNewDataSource] = useState(dataSource);
  const defaultActiveKey = [];

  data.forEach((item, index) => {
    if (item.defaultActive) {
      defaultActiveKey.push(index);
    }
  });

  useEffect(() => {
    setNewDataSource(dataSource);
  }, [dataSource]);

  const Panels = data.map((item, index) => (
    <Panel
      header={
        <Typography.Title
          level={4}
          style={{ marginBottom: 0, ...item.titleStyle }}
        >
          {item.title}
        </Typography.Title>
      }
      key={item.key || item.dataIndex || index}
    >
      <ReportPage
        {...{
          dataSource: newDataSource?.[item.dataIndex] || newDataSource,
          dataIndex: item.dataIndex || index,
          page: item.page,
          tabProps: {
            type: 'card',
            size: 'small',
            tabBarStyle: {
              height: 24,
              marginBottom: 8,
              fontSize: 14,
              lineHeight: 1,
            },
            style: {
              margin: '-24px 0',
              paddingTop: 0,
            },
            className: styles.tabstab,
            ...item.tabProps,
          },
          pageStyle: item.pageStyle,
        }}
      />
    </Panel>
  ));

  return (
    <Collapse
      key={key || dataIndex}
      bordered={false}
      defaultActiveKey={defaultActiveKey}
      expandIconPosition="right"
      className={styles.header}
      ghost
    >
      {Panels}
    </Collapse>
  );
});

export default NewCollapse;
