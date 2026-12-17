import './styles.css';

export { default as ReportPage } from './components/ReportPage';
export { Report } from './components/Report';
export { AgTable } from './components/AgTable';
export { SearchForm } from './components/SearchForm';
export { RowComponents } from './components/RowComponents';
export { GridLayout } from './components/GridLayout';
export { NewCollapse } from './components/NewCollapse';

export {
  ActionRenderer,
  actionRegistry,
  BatchHandling,
  DownloadExcel,
  DropdownButton,
  EffectButton,
  ModalButton,
  ModalForm,
  UploadButton,
  defineAction,
  defineRequest,
} from './components/actions';
export type * from './components/actions/types';

export {
  ActionScopeProvider,
  PageRuntimeProvider,
  createActionContext,
  createPageRuntime,
  extractRows,
  extractTotalCount,
  sliceDataSource,
  useActionContext,
  useOptionalPageRuntime,
  usePageActions,
  usePageRuntime,
  usePageState,
} from './runtime/store';
export {
  executeRequest,
  getRequestTransport,
  isRequestResult,
  setRequestTransport,
} from './runtime/request';
export {
  ACTION_TYPES,
  PAGE_CONTENT_TYPES,
  PageConfigValidationError,
  assertValidPageConfig,
  isSerializablePageConfig,
  validatePageConfig,
} from './runtime/validation';
export type * from './runtime/types';
export type * from './runtime/pageConfig';
export type {
  PageConfigIssue,
  PageConfigValidationResult,
  ValidatePageConfigOptions,
} from './runtime/validation';
