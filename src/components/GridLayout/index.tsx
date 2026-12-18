import { Col, Row } from 'antd';
import type { FC } from 'react';
import type { GridLayoutConfig } from '../../runtime/pageConfig';
import { DataPathProvider, useOptionalDataLocation } from '../../runtime/dataPool';
import { usePageRuntime, usePageState } from '../../runtime/store';
import ReportPage from '../ReportPage';

/** 栅格布局：每一列渲染独立 ReportPage，通过显式 dataSource / dataKey 给子页面传数。 */
export const GridLayout: FC<GridLayoutConfig> = ({
  gutter = 16,
  columns,
}) => {
  const dataSource = usePageState((state) => state.dataSource);
  const runtime = usePageRuntime();
  const location = useOptionalDataLocation();
  const basePath = location?.path ?? runtime.path;
  const span = Math.max(1, Math.floor(24 / Math.max(1, columns.length)));

  return (
    <Row gutter={gutter}>
      {columns.map((column, index) => (
        <Col key={index} span={column.span ?? span}>
          <DataPathProvider
            value={{
              path: `${basePath}/columns[${index}]`,
              kind: 'grid-column',
              title: column.page.title,
            }}
          >
            <ReportPage
              page={column.page}
              dataSource={dataSource}
              dataKey={column.dataKey}
            />
          </DataPathProvider>
        </Col>
      ))}
    </Row>
  );
};
