# 配置参考

`PageConfig` 是 `ReportPage` / `ModalButton` / `GridLayout` / `NewCollapse` 共用的页面配置。JS/TS 中可以写运行时函数，纯 JSON 配置遵循 `schema/page-runtime.schema.json` 的可序列化子集。

## PageConfig

```ts
type PageConfig = {
  name?: string;
  title?: string;            // 在 Tabs 数组里作为页签标签
  request?: ActionRequest;   // 页面主请求
  requestList?: ActionRequest[]; // 辅助请求，结果进入 state.listData
  polling?: PollingConfig;
  content: ContentConfig[];
};
```

`ReportPage`：

| prop | 含义 |
|---|---|
| `page` | 一个 `PageConfig` 或 `PageConfig[]`（数组显示为 Tabs） |
| `title` | 可选面包屑标题数组 |
| `dataSource` | 显式外部数据入口，用于嵌套 / 纯展示页面 |
| `dataKey` | 从外部数据里切片的键 |
| `pageStyle` / `tabProps` | 页面样式与 Tabs 透传 |
| `transport` | 当前页面独立传输层；嵌套页面自动继承，不修改全局 transport |

## 请求

```ts
type RequestDescriptor = {
  url: string | ((ctx: ActionRequestContext) => string);
  method?: string;            // 默认 GET
  headers?: Record<string, string> | ((ctx) => Record<string, string>);
  query?: Record<string, unknown> | ((ctx) => Record<string, unknown>);
  body?: unknown | ((ctx) => unknown); // 非 GET 时序列化为 JSON（FormData/Blob/string 原样发送）
  responseType?: 'json' | 'blob' | 'text';
  transform?: (data: unknown, ctx: ActionRequestContext) => unknown;
};
```

函数型请求：`async (ctx: ActionRequestContext) => Promise<{ ok: true; data } | { ok: false; error; message? }>`。返回原始值时运行时包装为 `{ ok: true, data }`。

页面请求的 `ctx.arg` 是 `{ ...formData, page, pageSize }`（`usePagination: false` 时只有表单值）；动作请求的 `ctx.arg` 由动作决定，见 README 的合同表。

### 层级数据池 PageDataPool

`ReportPageProps` 新增：`initialValues?: Record<string, unknown>`（根节点 values 初始值）、`dataPool?: PageDataPool`（显式共用同一棵树时传入）、`nodeKey?: string`（显式根节点路径，默认 `root`；多根共用数据池时必须唯一）。不传 `dataPool` 时根页面自动创建，嵌套 `ReportPage` 自动继承父级数据池并按 UI 路径注册为子节点。

`PageDataNode`：`{ id, path, parentPath, children[], kind, title?, pageName?, state: PageState, values: Record<string, unknown> }`。`state` 保存该页面完整标准状态，`values` 为任意业务扩展数据；整棵树状态 `{ rootPaths, nodes }`。路径示例：`root`、`root/content[3]/columns[0]`、`root/content[3]/columns[0]/content[1]/panels[0]`、`root/content[2]/left[1]/page`；表行内动作路径包含 `rows[rowKey]/columns[col].actions[i]`。

`PageDataPool.actions`：`getNode / getNodeState / getNodeValues / getNodeValue / setNodeValue / updateNodeValue / patchNodeValues / removeNodeValue / setNodeState / patchNodeState / updateNodeState / setNodeDataSource / patchNodeFormData / refreshNode / getRuntime / updateNodeMeta`（另含内部 register/unregister/attach）。任意层级可读写任意节点的 state/values 或调用任意节点运行时。组件 hooks：`useDataPoolState(selector)`（整棵树）、`useDataPoolActions()`、`useDataNode(path)`、`useDataNodeState(path, selector)`、`useDataNodeValue(path, key)`、`usePageNodePath()`、`usePageDataPool()`；动作上下文提供 `ctx.dataPool` 与 `ctx.path`；`runtime.dataPool` / `runtime.path` 暴露同一数据池与节点路径。数据池属于运行时数据，不进入 PageConfig 序列化校验。

## content 类型

| type | 配置 |
|---|---|
| `form` | `{ columns: FormColumnConfig[], submitText?, resetText?, collapsible?, defaultCollapsed?, defaultExtend?, onValuesChange?, formProps?, style? }` |
| `table` | `{ columns: ColumnConfig[], tableKey?, dataKey?, rowKey?, title?, pagination?, defaultPageSize?, selectable?, height?, className?, onCellChangeRequest? }` |
| `rowComponents` | `{ left?: ActionConfig[], right?: ActionConfig[], style? }` |
| `gridLayout` | `{ gutter?, columns: { span?, dataKey?, page: PageConfig }[] }` |
| `newCollapse` | `{ dataKey?, panels: { key?, title, defaultOpen?, dataKey?, page: PageConfig \| PageConfig[] }[] }` |
| `descriptions` | `ProDescriptionsProps`（`columns?` 原生 ProDescriptions 列；或简写 `fields: { label, value(ctx) => ReactNode }[]`）+ `dataKey?` |
| `divider` | 无 |
| `node` | `{ render(ctx) => ReactNode }`（运行时逃生口） |

`FormColumnConfig = FormFieldConfig | ProFormColumnsType`：

- 0.3 简写 `FormFieldConfig`：`name`、`label`、`valueType?: 'text' | 'select' | 'number'`、`options?: FormFieldOption[] | ((ctx) => FormFieldOption[] | Promise<FormFieldOption[]>)`（函数会在挂载及 `ctx.formData` / `ctx.listData` 变化时重新解析）、`placeholder?`、`required?`、`initialValue?`。
- 完整 ProForm schema 直接写 `ProFormColumnsType`（`dataIndex`、`title`、`valueType`、`valueEnum: (datas) => Map/对象`、`fieldProps: (form) => props`、`formItemProps: (form) => props`、字段 `request`、`dependencies` 等）；`datas` 默认传 `ctx.listData`，字段 `request` 支持原生函数、新 `ActionRequest` descriptor 或旧 `{ url, requestPreProcess, requestPostProcess }` 对象。`SearchForm.onValuesChange(changed, values, formRef, ctx)`、`ModalForm.onValuesChange(changed, values, formRef, datas, ctx)`、`ModalForm.setInitialValues(values, ctx)` 可驱动 `formRef.current.setFieldsValue(...)` 做字段联动。

`ColumnConfig`：`dataIndex`、`title`、`width?`、`align?`、`render?(value, ctx)`、`actions?: ActionConfig[]`；兼容旧表格能力：`valueEnum`（对象 / Map / options 数组）、`format`（`date` / `time` / `dateTime` / `N` / `N2` / `N4` / `N6` / `N2%` / `N%100` / `N2%100` / `N4%100` / `N6%100` / `N2￥` / `N4￥` / `N6￥` / `NK2CNY` / `NK4CNY` / `NK6CNY` / `NK2` / `NK4` / `NK6`）、`request` / `optionRequest` 异步枚举、`editable?: boolean | (({ data, value }) => boolean)` + `valueType?: 'text' | 'select' | 'number' | 'date'` + `required?` / `fieldProps?` 行内编辑；`onCellChangeRequest` 收到 `ctx.arg = { data, field, newValue, oldValue }`，成功后刷新页面。`render` 的第二个参数含 `record, rowIndex, data, formatValue, datas, onFinish`。旧表格列 `cellRenderer: 'BetaSchemaForm'` + `cellRendererParams(ctx) => BetaSchemaForm props` 仍支持，`ctx` 提供 `data / record / onFinish / refresh / datas / ctx / context.onFinish / gridApi`。

## 动作

| type | 关键 props（全部动作共享 `refreshOnSuccess?`、`onSuccess?`） |
|---|---|
| `EffectButton` | `request`、`text?`、`buttonType?`（默认 `link`）、`confirm?`、`confirmText?`、`danger?`、`buttonProps?`、`disabled?: boolean \| ((ctx) => boolean)` |
| `ModalForm` | `columns: FormColumnConfig[]`、`request`、`text?`、`title?` / `modalTitle?`、`initialValues?`、`setInitialValues?`、`onValuesChange?`、`datas?`、`disabled?`、`modalProps?`、`buttonProps?`、`formProps?`、`onFinish?`、`width?`、`buttonType?` |
| `ModalButton` | `text`、`page`（必填）、`shellType?: 'modal' \| 'drawer'`、`title?` / `modalTitle?`、`request?`（确认时读取嵌套运行时最新 `dataSource` 作为 `arg`）、`beforeOpen?: (ctx) => boolean \| { open, data? }`、`dataSource?`、`pageStyle?`、`tabProps?`、`modalProps?` / `buttonProps?`、`onFinish?`、`width?`、`drawerWidth?`、`buttonType?` |
| `DownloadExcel` | `request`（`responseType: 'blob'` 或函数返回 Blob）、`text?`、`fileName?`（函数收到含 `arg` 的 ctx）、`columns?` / `formProps?`（下载前 ProForm 表单）、`mode?: 'button' \| 'ModalForm'`、`beforeDownload?`、`getFilename?`、`preview?`、`disabled?`、`modalTitle?`、`modalProps?`、`buttonProps?`、`buttonType?` |
| `DropdownButton` | `text`、`items: { key, label, request, arg?: unknown \| ((ctx) => unknown), action?: 'command' \| 'download', fileName?, refreshOnSuccess?, onSuccess? }[]`、`buttonType?` |
| `UploadButton` | `uploadRequest`、`text?`、`title?` / `modalTitle?`、`accept?` / `mimeTypes?`、`multiple?` / `maxCount?`、`maxSizeMB?`、`templates?` / `templateList?`、`schemaForm?`（ProForm 附加表单：`columns` 等）、`confirmBeforeUpload?`、`confirmTitle?`、`confirmRequest?` / `confirmRequestTitle?` / `confirmWidth?`（异步二次确认，返回 `{ data: ReactNode, disabled? }`）、`polling?: { request, intervalMs?, onData? }`（上传任务进度轮询）、`showInfoBox?`、`uploadTitle?`、`trigger?`、`modalWidth?`、`buttonProps?` / `modalProps?`、`buttonType?` |
| `BatchHandling` | `request`、`text?`、`title?` / `modalTitle?`、`buttonType?`、`questionsTitle?: ReactNode \| ((rows) => ReactNode)`、`validate?`（校验返回非空数组时显示警告确认）、`polling?: { request, intervalMs?, onData? }`（进度轮询：发送/成功/失败/错误列表/完成态）、`onFinish?`；使用 `ctx.selectedRows` 作为 `arg` |

`buttonType` 取 antd Button 的 `type`；默认统一为 `link`。`onSuccess(result, ctx)` 只在成功后调用，其中 `ctx.arg` 是本次动作实际使用的值；`refreshOnSuccess` 默认 `false`。

## 校验与 Schema

```ts
import { validatePageConfig, isSerializablePageConfig } from 'page-runtime';

const result = validatePageConfig(config, { serializableOnly: true });
// { valid, issues: [{ path, code, message, severity }] }
```

`serializableOnly` 拒绝函数、`undefined`、`symbol`、`bigint`、`NaN`、非普通对象与循环引用；`node.render`、`render`、`descriptions.value`、ProForm 的 `fieldProps(form)` / `valueEnum(datas)` / `onValuesChange` 等回调与函数式 `request` 属于运行时扩展，不能进入纯 JSON 配置。纯静态 ProForm 列（例如 `dateRange` / `textarea` / `digit` 的普通 JSON 配置）可以出现在配置中。

下载类请求：`responseType: 'blob'` 时，若响应带 `Content-Disposition`，`executeRequest` 会把解析出的文件名附加到返回 Blob 的 `filename` 属性上（作为 `DownloadExcel` / `DropdownButton` 未显式给 `fileName` 时的回退）。

## 轮询

`PageConfig.polling`：`{ request: ActionRequest, intervalMs?: number, enabled?: boolean, onData?: (data, ctx) => void }`。轮询结果写入 `state.pollingData`、运行状态写入 `state.pollingRunning`（可订阅）；页面不可见时暂停，恢复可见时立即补一次。动作组件可以通过 `ctx.polling.run()` / `ctx.polling.cancel()` 控制，或读 `usePageState(s => s.pollingData)`。
