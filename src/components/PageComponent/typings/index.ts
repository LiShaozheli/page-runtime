import type { ModalFormColumns } from '../ModalForm';
import type {
  PageModelType,
  PageType,
  ParentPropsType,
} from '../ReportPage/typing';
import type { SearchFormPorps } from '../searchForm';
import type { GetProps } from 'antd';
import { BetaSchemaForm } from '@ant-design/pro-components';

type FormSchema = GetProps<typeof BetaSchemaForm>;

export type {
  PageModelType,
  PageType,
  ParentPropsType,
  SearchFormPorps,
  ModalFormColumns,
  FormSchema,
};
