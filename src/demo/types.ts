import type { PageConfig } from '../index';

export type LedgerRowLike = {
  id?: string;
  code?: string;
  name?: string;
  product?: string;
  status?: 'active' | 'closed';
  amount?: number;
  manager?: string;
  risk?: string;
};

export type DemoDefinition = {
  key: string;
  group: string;
  label: string;
  description: string;
  page: PageConfig | PageConfig[];
  /** 传给根 ReportPage 的数据池 root 节点 values 初始值。 */
  initialValues?: Record<string, unknown>;
};
