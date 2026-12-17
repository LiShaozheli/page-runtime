import type { TabsProps } from 'antd';
import { Col, Row } from 'antd';
import type { Gutter } from 'antd/lib/grid/row';
import { memo } from 'react';
import ReportPage from '../ReportPage';
import type { PageModelType } from '../ReportPage/typing';

export type GridLayoutProps = {
  type: 'gridLayout';
  columnCount?: 1 | 2 | 3 | 4 | 6 | 8 | 12;
  colGroup: (PageModelType & { col?: number | string })[];
  gutter?: Gutter | [Gutter, Gutter];
  dataIndex?: string | number;
  tabProps?: TabsProps;
  dataSource?: Record<string, any> | Record<string, any>[];
};

const GridLayout = memo((props: GridLayoutProps) => {
  const {
    columnCount = 1,
    dataSource,
    colGroup,
    gutter = 16,
    tabProps,
  } = props;

  const span = 24 / columnCount;

  return (
    <Row gutter={gutter}>
      {colGroup.map((item, index) => {
        const { page, col } = item;
        return (
          <Col span={col || span} key={index}>
            <ReportPage
              {...{
                page,
                tabProps: {
                  ...tabProps,
                  style: {
                    margin: '-24px 0 0',
                    ...(tabProps?.style || {}),
                  },
                },
                dataSource,
                ...item,
              }}
            />
          </Col>
        );
      })}
    </Row>
  );
});

export default GridLayout;
