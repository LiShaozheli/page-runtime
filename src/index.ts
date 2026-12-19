import './styles.css';

/**
 * PageRuntime 公共出口：页面容器与内容组件、动作组件、运行时 hooks / 请求层 / 配置校验。
 * 版本号 APP_VERSION 来自构建占位符 __APP_VERSION__（由 package.json.version 注入）。
 */

/** 当前构建注入的版本号；用于 UI 展示与外部宿主读取。 */
export { APP_VERSION } from './version';
/**
 * 层级数据池精简公共 API：读用 useDataPoolState / pool.getState，
 * 写用 pool.update(draft => ...)，跨页运行时命令用 pool.getRuntime(path)。
 */
export {
  createPageDataPool,
  useDataPoolState,
  usePageDataPool,
} from './runtime/dataPool';
export type {
  PageDataNode,
  PageDataNodeKind,
  PageDataPool,
  PageDataPoolRecipe,
  PageDataPoolState,
} from './runtime/dataPool';
export { default as PageView } from './components/PageView';
export { PageContent } from './components/PageContent';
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
  usePageNodePath,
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
