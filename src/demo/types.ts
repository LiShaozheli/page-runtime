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
  /** 传给根 ReportPage 的跨层级共享 store 初始值。 */
  sharedState?: Record<string, unknown>;
};
