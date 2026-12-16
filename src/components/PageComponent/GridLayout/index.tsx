import type { TabsProps } from 'antd';
import { Col, Row } from 'antd';
import type { Gutter } from 'antd/lib/grid/row';
import { forwardRef, memo, useMemo, useImperativeHandle } from 'react';
import ReportPage from '../ReportPage';
import type {
  PageModelType,
  ParentPropsType,
  pageRefType,
} from '../ReportPage/typing';
import type { GridApi } from 'ag-grid-community';
import type { ProFormInstance } from '@ant-design/pro-components';

export type GridLayoutProps = {
  type: 'gridLayout';
  columnCount?: 1 | 2 | 3 | 4 | 6 | 8 | 12;
  formData?: Record<string, any>;
  colGroup: (PageModelType & { col?: number | string })[];
  gutter?: Gutter | [Gutter, Gutter];
  dataIndex?: string | number;
  tabProps?: TabsProps;
  dataSource?: Record<string, any> | Record<string, any>[];
  datas?: any[];
  gridApi?: GridApi;
  formRef?: ProFormInstance;
  onFinish?: (val?: any) => any | Promise<any>;
  parentProps?: ParentPropsType;
};

const GridLayout = forwardRef<pageRefType[], GridLayoutProps>((props, ref) => {
  const {
    columnCount = 1,
    dataSource,
    formData,
    colGroup,
    gutter = 16,
    tabProps,
    formRef,
    gridApi,
    onFinish,
    parentProps,
    datas,
  } = props;

  const pageRefs = useMemo(() => {
    return colGroup.map(() => ({ current: null }));
  }, [colGroup]);

  const span = 24 / columnCount;

  useImperativeHandle(ref, () => pageRefs as unknown as pageRefType[]);

  return (
    <Row gutter={gutter}>
      {colGroup.map((item, index) => {
        const { page, col } = item;
        return (
          <Col span={col || span} key={index}>
            <ReportPage
              ref={pageRefs[index]}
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
                parentProps: [
                  {
                    formRef,
                    gridApi,
                    formData,
                    onFinish,
                    dataSource,
                    datas,
                  },
                  ...(parentProps || []),
                ].filter(Boolean) as ParentPropsType,
                ...item,
              }}
            />
          </Col>
        );
      })}
    </Row>
  );
});

export default memo(GridLayout);
