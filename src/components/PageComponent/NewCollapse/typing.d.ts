import type { TabsProps } from 'antd';
import type { CSSProperties } from 'react';
import type { PageType } from '../ReportPage/typing';

export interface NewCollapseType {
  title: string;
  titleStyle?: CSSProperties;
  defaultActive?: boolean;
  page: PageType | PageType[];
  tabProps?: TabsProps;
  pageStyle?: CSSProperties;
  dataIndex?: string | number;
  key?: string | number;
  dataSource?: Record<string, any> | Record<string, any>[];
}

export interface NewCollapseProps {
  type: 'newCollapse';
  data: NewCollapseType[];
  dataIndex?: string | number;
  key?: string | number;
  dataSource?: Record<string, any> | Record<string, any>[];
}
