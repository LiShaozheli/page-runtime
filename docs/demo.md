# Demo Gallery

运行 `npm run dev` 后默认打开全功能总览；左侧导航切换模块，也可用 `?demo=<key>` 直达。右上角“打开配置编辑器”会携带当前模块参数进入 `?mode=editor&demo=<key>`，编辑的就是当前 Demo 的配置。所有数据由 `src/demo/mock.ts` 的本地 mock transport 提供，不访问外部接口。

| key | 模块 | 演示重点 |
| --- | --- | --- |
| `full` | 全功能总览 | 一个页面串联：SearchForm 可折叠字段、ProForm `valueEnum(datas)` / 双向联动 / 动态 options；分页表格、勾选、值枚举、格式化、自定义 render、行内编辑、BetaSchemaForm 单元格；EffectButton / ModalButton / ModalForm / DownloadExcel / DropdownButton / UploadButton（模板、附加表单、二次确认、进度轮询）/ BatchHandling 七类动作；Descriptions、Divider、轮询与错误条。点击“多层数据联动（弹窗）”打开弹窗内的 Tabs 工作台：数据池工作台父节点持有 values，内部 GridLayout 两列子页 + 左列 NewCollapse 折叠孙页；覆盖父写孙、父替换子页 dataSource、子写父、孙回写父审批、兄弟页写父、父级动作读取父与孙页长链并写回，以及弹窗打开 / 关闭时节点注册 / 注销与切回 Tabs 后 values 保持 |
| `ledger` | 综合台账 | 查询表单、分页表格、工具栏 / 行内动作、ModalForm 新建、ModalButton 嵌套页、组合概览、下载、BatchHandling 批量归档 |
| `forms` | 查询表单 | `SearchForm` 可折叠字段、静态 / 运行时动态 `options`、查询与重置、`requestList` / `listData`、结果回显 |
| `linkage` | 复杂联动 | ProForm 复杂联动：ModalForm `onValuesChange` + `setFieldsValue` 客户号/名称双向填充、`valueEnum(datas)`；`fieldProps(form)` / `formItemProps(form)` 条件禁用/必填/清空；`setInitialValues` 行内编辑回填；DownloadExcel 下载前 ProForm 表单；AgTable `cellRenderer: 'BetaSchemaForm'` 单元格 |
| `cross-level` | 层级数据池联动 | 唯一 PageDataPool 的整棵树可视化（root / GridLayout 列 / NewCollapse 面板 / ModalButton 弹窗节点）；父级按路径直写孙页 values.note、直换子页 B 的 dataSource、子页 A 跨层写孙页与根、孙页回写根、弹窗写根、父级动作 `ctx.dataPool` 读取 root+孙页长链并写回状态 |
| `table` | 分页表格 | `AgTable` 分页（每页 5 条）、搜索后回第 1 页、工具栏读取主表 `gridApi`、行内按钮读取 `record` |
| `multi-table` | 多表隔离 | 两张可选表 `leftTable` / `rightTable`，`selectedRowsByTable` 分桶互不覆盖；工具栏取主表，行内动作取各自 `gridApi` |
| `layout` | 布局与嵌套 | `Descriptions` 切片、`GridLayout` 两栏、`NewCollapse` 面板、`Divider`、`node` 与独立嵌套 store |
| `tabs` | Tabs 页签 | `PageView` 接收 `PageConfig[]`；切页签重置状态并加载新页面请求，再切回重新加载 |
| `effect-button` | EffectButton | 成功并刷新、默认不刷新、Popconfirm 确认、500 失败不触发成功回调、延迟 loading、禁用态 |
| `modal-button` | ModalButton | 带 request 的弹窗提交嵌套运行时**最新** `dataSource`、抽屉嵌套页、无 request 的单关闭按钮弹窗 |
| `modal-form` | ModalForm | 必填校验、运行时动态 options、成功回显并刷新、失败保留弹窗且不触发 onSuccess |
| `download` | 导出与下拉菜单 | `DownloadExcel` 显式 `fileName` / `Content-Disposition` 回退；`DropdownButton` 命令、`item.arg` 覆盖、下载项 |
| `upload` | UploadButton | accept、`maxSizeMB` 拦截、模板下载、`FormData` 上传到 mock 并回显 |
| `batch` | BatchHandling | 未勾选禁用、确认条数、`selectedRows` 作为 arg、成功后刷新并更新归档状态 |
| `polling` | 轮询与错误态 | `pollingData` / `pollingRunning` 可订阅更新；`setError` 触发页面错误条 |

## 自动化

- `npm run test:e2e:demo`：综合台账完整流程（18 项）
- `npm run test:e2e:editor`：配置编辑器流程（20 项）
- `npm run test:e2e:gallery`：Gallery 各模块交互（含复杂联动、ProForm 单元格、上传附加表单与动态 options 刷新，见 `tests/gallery.e2e.mjs`）
- `npm run test:e2e:full`：全功能总览与“当前 Demo 编辑器”联动（表单联动、动态 options、弹窗 Tabs 工作台中的多层数据池联动、从 Demo 进入编辑器并保留代码扩展）
- `npm run test:e2e`：以上四套依次执行

Gallery 的模块级 e2e 覆盖了各动作组件的真实用户路径（选择器、弹窗、下载、上传、轮询、错误提示等）；后续新增组件时建议同步增加一个 `src/demo/demos/` 模块页和对应 `gallery.e2e.mjs` 段落。
