import type { PageConfig } from './pageConfig';

/**
 * 配置校验器（纯函数，不依赖 React）。
 *
 * serializableOnly=true 时做深度可序列化检查（拒绝函数、循环引用等），用于编辑器导出与纯 JSON 配置；
 * 普通运行时模式允许 ProForm 回调、render 等函数逃生口。
 */
export const PAGE_CONTENT_TYPES = [
  'form',
  'table',
  'rowComponents',
  'gridLayout',
  'newCollapse',
  'descriptions',
  'divider',
  'node',
] as const;

export const ACTION_TYPES = [
  'EffectButton',
  'ModalForm',
  'ModalButton',
  'DownloadExcel',
  'DropdownButton',
  'UploadButton',
  'BatchHandling',
] as const;

export type PageConfigIssue = {
  path: string;
  code: string;
  message: string;
  severity: 'error' | 'warning';
};

export type PageConfigValidationResult = {
  valid: boolean;
  issues: PageConfigIssue[];
};

export type ValidatePageConfigOptions = {
  /** Reject functions and other runtime-only values anywhere in the config. */
  serializableOnly?: boolean;
};

export class PageConfigValidationError extends Error {
  issues: PageConfigIssue[];
  constructor(issues: PageConfigIssue[]) {
    super(
      `PageConfig validation failed (${issues.length}): ${issues
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join('; ')}`,
    );
    this.name = 'PageConfigValidationError';
    this.issues = issues;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function push(
  issues: PageConfigIssue[],
  path: string,
  code: string,
  message: string,
  severity: 'error' | 'warning' = 'error',
): void {
  if (issues.length < 200) issues.push({ path, code, message, severity });
}

/** 深度遍历配置，记录首个非普通对象 / 函数 / Symbol / BigInt / NaN / 循环引用的位置。 */
function checkSerializable(
  value: unknown,
  path: string,
  issues: PageConfigIssue[],
  seen: WeakSet<object>,
): void {
  if (value === null) return;
  const type = typeof value;
  if (type === 'string' || type === 'boolean') return;
  if (type === 'number') {
    if (!Number.isFinite(value)) {
      push(issues, path, 'NON_SERIALIZABLE', '配置里不能包含 NaN / Infinity');
    }
    return;
  }
  if (type === 'undefined') return; // optional fields
  if (type === 'function' || type === 'symbol' || type === 'bigint') {
    push(issues, path, 'NON_SERIALIZABLE', `可序列化配置不能包含 ${type}`);
    return;
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) {
      push(issues, path, 'CYCLE', '配置对象存在循环引用');
      return;
    }
    seen.add(value);
    value.forEach((item, index) =>
      checkSerializable(item, `${path}[${index}]`, issues, seen),
    );
    seen.delete(value);
    return;
  }
  if (!isPlainObject(value)) {
    push(issues, path, 'NON_SERIALIZABLE', '可序列化配置只能包含普通对象 / 数组 / 原始值');
    return;
  }
  if (seen.has(value)) {
    push(issues, path, 'CYCLE', '配置对象存在循环引用');
    return;
  }
  seen.add(value);
  Object.entries(value).forEach(([key, item]) => {
    if (item !== undefined) {
      checkSerializable(item, `${path}.${key}`, issues, seen);
    }
  });
  seen.delete(value);
}

function validateRequest(
  request: unknown,
  path: string,
  issues: PageConfigIssue[],
): void {
  if (request === undefined) return;
  if (typeof request === 'function') return;
  if (!isPlainObject(request)) {
    push(issues, path, 'INVALID_REQUEST', 'request 必须是函数或包含 url 的描述对象');
    return;
  }
  if (typeof request.url !== 'string' && typeof request.url !== 'function') {
    push(issues, `${path}.url`, 'MISSING_REQUEST_URL', 'request.url 必须是非空字符串或 URL 构造函数');
  } else if (typeof request.url === 'string' && !request.url.trim()) {
    push(issues, `${path}.url`, 'MISSING_REQUEST_URL', 'request.url 不能为空字符串');
  }
  if (request.method !== undefined && typeof request.method !== 'string') {
    push(issues, `${path}.method`, 'INVALID_REQUEST_METHOD', 'request.method 必须是字符串');
  }
}

/**
 * 同时接受 0.3 简写 FormFieldConfig 与完整 ProFormColumnsType：
 * 简写字段校验 name / label / options；ProForm 列只要求有 dataIndex 或 name，其余交给 ProForm。
 */
function validateFormFields(
  fields: unknown,
  path: string,
  issues: PageConfigIssue[],
): void {
  if (!Array.isArray(fields)) {
    push(issues, path, 'INVALID_FORM_FIELDS', 'columns 必须是数组');
    return;
  }
  fields.forEach((field, index) => {
    if (!isPlainObject(field)) {
      push(issues, `${path}[${index}]`, 'INVALID_FIELD', '表单字段必须是对象');
      return;
    }
    const isSimpleField =
      typeof field.name === 'string' &&
      field.label !== undefined &&
      !('dataIndex' in field) &&
      !('title' in field) &&
      !('valueEnum' in field) &&
      !('fieldProps' in field) &&
      !('formItemProps' in field) &&
      !('request' in field) &&
      !('dependencies' in field);
    if (!isSimpleField) {
      // Full ProForm schema column (date/dateRange/textarea/digit, fieldProps(form),
      // valueEnum(datas), dynamic request, dependencies, ...). Runtime-only
      // functions are still rejected when serializableOnly is enabled by the
      // deep serializability check below.
      if (field.dataIndex === undefined && field.name === undefined) {
        push(
          issues,
          `${path}[${index}].dataIndex`,
          'MISSING_FIELD_NAME',
          'ProForm 字段必须提供 dataIndex 或 name',
        );
      }
      return;
    }
    if (typeof field.name !== 'string' || !field.name) {
      push(issues, `${path}[${index}].name`, 'MISSING_FIELD_NAME', '表单字段必须提供 name');
    }
    if (field.label === undefined) {
      push(issues, `${path}[${index}].label`, 'MISSING_FIELD_LABEL', '表单字段必须提供 label');
    }
    if (
      field.valueType !== undefined &&
      !['text', 'select', 'number'].includes(field.valueType as string)
    ) {
      push(issues, `${path}[${index}].valueType`, 'INVALID_FIELD_TYPE', 'valueType 只能是 text / select / number');
    }
    if (
      field.options !== undefined &&
      !Array.isArray(field.options) &&
      typeof field.options !== 'function'
    ) {
      push(issues, `${path}[${index}].options`, 'INVALID_FIELD_OPTIONS', 'options 必须是数组或运行时函数');
    }
  });
}

function validateActions(
  actions: unknown,
  path: string,
  issues: PageConfigIssue[],
): void {
  if (actions === undefined) return;
  if (!Array.isArray(actions)) {
    push(issues, path, 'INVALID_ACTIONS', 'actions 必须是数组');
    return;
  }
  actions.forEach((action, index) => validateAction(action, `${path}[${index}]`, issues));
}

function validateAction(
  action: unknown,
  path: string,
  issues: PageConfigIssue[],
): void {
  if (!isPlainObject(action)) {
    push(issues, path, 'INVALID_ACTION', '动作必须是对象');
    return;
  }
  if (typeof action.type !== 'string') {
    push(issues, `${path}.type`, 'MISSING_ACTION_TYPE', '动作必须提供 type');
    return;
  }
  if (!(ACTION_TYPES as readonly string[]).includes(action.type)) {
    push(issues, `${path}.type`, 'UNKNOWN_ACTION_TYPE', `未知的动作类型: ${action.type}`);
    return;
  }
  if (action.refreshOnSuccess !== undefined && typeof action.refreshOnSuccess !== 'boolean') {
    push(issues, `${path}.refreshOnSuccess`, 'INVALID_ACTION_BEHAVIOR', 'refreshOnSuccess 必须是布尔值');
  }
  if (action.onSuccess !== undefined && typeof action.onSuccess !== 'function') {
    push(issues, `${path}.onSuccess`, 'INVALID_ACTION_BEHAVIOR', 'onSuccess 必须是函数');
  }
  switch (action.type) {
    case 'EffectButton':
    case 'DownloadExcel':
    case 'BatchHandling':
      if (action.request === undefined) push(issues, `${path}.request`, 'MISSING_ACTION_REQUEST', `${action.type} 必须提供 request`);
      validateRequest(action.request, `${path}.request`, issues);
      break;
    case 'ModalForm':
      if (action.request === undefined) push(issues, `${path}.request`, 'MISSING_ACTION_REQUEST', 'ModalForm 必须提供 request');
      validateRequest(action.request, `${path}.request`, issues);
      validateFormFields(action.columns, `${path}.columns`, issues);
      break;
    case 'ModalButton':
      if (action.page === undefined) push(issues, `${path}.page`, 'MISSING_ACTION_PAGE', 'ModalButton 必须提供 page');
      else validatePageOrPages(action.page, `${path}.page`, issues);
      validateRequest(action.request, `${path}.request`, issues);
      break;
    case 'DropdownButton':
      if (!Array.isArray(action.items) || action.items.length === 0) {
        push(issues, `${path}.items`, 'MISSING_DROPDOWN_ITEMS', 'DropdownButton 必须提供非空 items');
      } else {
        action.items.forEach((item, index) => {
          if (!isPlainObject(item)) {
            push(issues, `${path}.items[${index}]`, 'INVALID_DROPDOWN_ITEM', '下拉项必须是对象');
            return;
          }
          if (typeof item.key !== 'string') push(issues, `${path}.items[${index}].key`, 'MISSING_ITEM_KEY', '下拉项必须提供字符串 key');
          validateRequest(item.request, `${path}.items[${index}].request`, issues);
        });
      }
      break;
    case 'UploadButton':
      if (action.uploadRequest === undefined) push(issues, `${path}.uploadRequest`, 'MISSING_ACTION_REQUEST', 'UploadButton 必须提供 uploadRequest');
      validateRequest(action.uploadRequest, `${path}.uploadRequest`, issues);
      break;
  }
}

function validatePage(
  page: unknown,
  path: string,
  issues: PageConfigIssue[],
): void {
  if (!isPlainObject(page)) {
    push(issues, path, 'INVALID_PAGE', '页面配置必须是对象');
    return;
  }
  if (page.title !== undefined && typeof page.title !== 'string') {
    push(issues, `${path}.title`, 'INVALID_PAGE_TITLE', 'page.title 必须是字符串');
  }
  validateRequest(page.request, `${path}.request`, issues);
  if (page.requestList !== undefined) {
    if (!Array.isArray(page.requestList)) {
      push(issues, `${path}.requestList`, 'INVALID_REQUEST_LIST', 'requestList 必须是数组');
    } else {
      page.requestList.forEach((request, index) =>
        validateRequest(request, `${path}.requestList[${index}]`, issues),
      );
    }
  }
  if (!Array.isArray(page.content)) {
    push(issues, `${path}.content`, 'INVALID_CONTENT', 'page.content 必须是数组');
    return;
  }
  page.content.forEach((item, index) => {
    const itemPath = `${path}.content[${index}]`;
    if (!isPlainObject(item)) {
      push(issues, itemPath, 'INVALID_CONTENT_ITEM', 'content 项必须是对象');
      return;
    }
    if (typeof item.type !== 'string') {
      push(issues, `${itemPath}.type`, 'MISSING_CONTENT_TYPE', 'content 项必须提供 type');
      return;
    }
    if (!(PAGE_CONTENT_TYPES as readonly string[]).includes(item.type)) {
      push(issues, `${itemPath}.type`, 'UNKNOWN_CONTENT_TYPE', `未知的 content type: ${item.type}`);
      return;
    }
    switch (item.type) {
      case 'form':
        validateFormFields(item.columns, `${itemPath}.columns`, issues);
        break;
      case 'table':
        if (!Array.isArray(item.columns) || item.columns.length === 0) {
          push(issues, `${itemPath}.columns`, 'MISSING_TABLE_COLUMNS', 'table 必须提供非空 columns');
        } else {
          item.columns.forEach((column, columnIndex) => {
            if (!isPlainObject(column)) {
              push(issues, `${itemPath}.columns[${columnIndex}]`, 'INVALID_COLUMN', '列配置必须是对象');
              return;
            }
            if (typeof column.dataIndex !== 'string' || !column.dataIndex) {
              push(issues, `${itemPath}.columns[${columnIndex}].dataIndex`, 'MISSING_COLUMN_DATA_INDEX', '列必须提供 dataIndex');
            }
            validateActions(column.actions, `${itemPath}.columns[${columnIndex}].actions`, issues);
          });
        }
        break;
      case 'rowComponents':
        validateActions(item.left, `${itemPath}.left`, issues);
        validateActions(item.right, `${itemPath}.right`, issues);
        break;
      case 'gridLayout':
        if (!Array.isArray(item.columns)) {
          push(issues, `${itemPath}.columns`, 'INVALID_GRID_COLUMNS', 'gridLayout.columns 必须是数组');
        } else {
          item.columns.forEach((column, columnIndex) => {
            if (!isPlainObject(column) || column.page === undefined) {
              push(issues, `${itemPath}.columns[${columnIndex}]`, 'INVALID_GRID_COLUMN', '栅格列必须是带 page 的对象');
            } else {
              validatePageOrPages(column.page, `${itemPath}.columns[${columnIndex}].page`, issues);
            }
          });
        }
        break;
      case 'newCollapse':
        if (!Array.isArray(item.panels)) {
          push(issues, `${itemPath}.panels`, 'INVALID_COLLAPSE_PANELS', 'newCollapse.panels 必须是数组');
        } else {
          item.panels.forEach((panel, panelIndex) => {
            if (!isPlainObject(panel) || panel.page === undefined) {
              push(issues, `${itemPath}.panels[${panelIndex}]`, 'INVALID_COLLAPSE_PANEL', '折叠面板必须是带 page 的对象');
            } else {
              if (typeof panel.title !== 'string') push(issues, `${itemPath}.panels[${panelIndex}].title`, 'MISSING_COLLAPSE_TITLE', '折叠面板必须提供字符串 title');
              validatePageOrPages(panel.page, `${itemPath}.panels[${panelIndex}].page`, issues);
            }
          });
        }
        break;
      case 'node':
        if (typeof item.render !== 'function') {
          push(issues, `${itemPath}.render`, 'MISSING_NODE_RENDER', 'node 内容必须提供 render 函数');
        }
        break;
      case 'descriptions':
        if (item.fields !== undefined && !Array.isArray(item.fields)) {
          push(issues, `${itemPath}.fields`, 'INVALID_DESCRIPTION_FIELDS', 'descriptions.fields 必须是数组');
        }
        if (item.columns !== undefined && !Array.isArray(item.columns)) {
          push(issues, `${itemPath}.columns`, 'INVALID_DESCRIPTION_COLUMNS', 'descriptions.columns 必须是数组');
        }
        break;
    }
  });
}

function validatePageOrPages(
  value: unknown,
  path: string,
  issues: PageConfigIssue[],
): void {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      push(issues, path, 'EMPTY_PAGE_ARRAY', '页面数组不能为空');
      return;
    }
    value.forEach((page, index) => validatePage(page, `${path}[${index}]`, issues));
  } else {
    validatePage(value, path, issues);
  }
}

export function validatePageConfig(
  config: PageConfig | PageConfig[] | unknown,
  options: ValidatePageConfigOptions = {},
): PageConfigValidationResult {
  const issues: PageConfigIssue[] = [];
  if (config === undefined || config === null) {
    push(issues, '$', 'INVALID_PAGE_MODEL', '页面配置不能为空');
  } else {
    validatePageOrPages(config, '$', issues);
    if (options.serializableOnly) {
      checkSerializable(config, '$', issues, new WeakSet());
    }
  }
  const errors = issues.filter((issue) => issue.severity === 'error');
  return { valid: errors.length === 0, issues };
}

export function assertValidPageConfig(
  config: PageConfig | PageConfig[] | unknown,
  options: ValidatePageConfigOptions = {},
): void {
  const result = validatePageConfig(config, options);
  if (!result.valid) {
    throw new PageConfigValidationError(result.issues.filter((issue) => issue.severity === 'error'));
  }
}

export function isSerializablePageConfig(config: unknown): boolean {
  return validatePageConfig(config, { serializableOnly: true }).valid;
}
