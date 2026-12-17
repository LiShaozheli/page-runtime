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
