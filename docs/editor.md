# 配置式编辑器 MVP

入口：

- `?mode=editor` 或 `#editor`：打开默认的可序列化示例配置（`createSampleConfig()`），由 `editorPreviewTransport` 提供 5 行示例数据。
- `?mode=editor&demo=<key>`：打开对应 Demo 的配置。Demo Gallery 右上角“打开配置编辑器”会自动携带当前 `demo` 参数；`<key>` 必须是 `src/demo/demos/` 注册的模块，否则回落到示例配置。

编辑器支持两种配置模式：

1. **可序列化示例模式**（无 `demo` 参数）：配置来自 `createSampleConfig()`，通过 `validatePageConfig(config, { serializableOnly: true })` 校验；结构树、属性表单、节点 JSON、整页 JSON、导入导出、撤销重做均可用。
2. **当前 Demo 模式**（带 `demo` 参数）：配置来自当前 Demo 的 `page`（单个 `PageConfig` 或 Tabs 使用的 `PageConfig[]`）与 `initialValues`，预览使用 Demo 的 `mockTransport` 并直接复用真实 `PageView`。Demo 配置包含函数式请求、JSX 渲染、`node` 自定义组件、数据池写入等代码扩展，因此该模式下使用完整配置校验，结构树与常见属性结构化表单直接修改运行配置并保留未展示的函数与 JSX；整页 JSON、节点 JSON、JSON 下载 / 导入在代码扩展型 Demo 中隐藏，避免 JSON 序列化丢失代码。页面顶部提供“← 返回当前 Demo”与“重置当前 Demo”（恢复进入编辑器时的 Demo 原始配置）。

编辑器围绕“同一份可序列化配置”工作：

- **左侧结构树**：递归展示页面、content、表格列、工具条动作、行内动作、`ModalButton` 的嵌套页面；点击任意节点在右侧编辑该节点的 JSON。
- **中间预览**：直接渲染真实 `PageView`，通过 `transport` 注入本地传输层（示例模式用 `editorPreviewTransport`，Demo 模式用 `mockTransport`，不访问外部接口、不修改全局 transport）；Demo 模式同时传入 `initialValues`。每次成功修改会通过 `revision` 重新挂载预览，让新的页面配置立即生效。多个编辑器实例 / 标签页之间互不干扰。
- **右侧属性 / 节点 JSON**：常见属性提供结构化表单（页面名称 / 标题、表单文案 / 可折叠、表格标题 / tableKey / dataKey / 默认分页 / 可选行 / 分页、列字段 / 标题 / 宽度 / 对齐、动作文本 / 标题 / buttonType / confirmText / shellType / refreshOnSuccess 等）；其余字段用节点 JSON 编辑。两者应用前都会用 `validatePageConfig(nextConfig, { serializableOnly: true })` 校验整份候选配置；非法输入保留原有效配置并显示路径、错误码与说明。
- **结构编辑与历史**：选中数组节点后可上移 / 下移 / 删除，页节点可添加分隔线、表格可添加列、`rowComponents` 可添加左 / 右侧动作、动作后可插入新动作；工具栏支持撤销 / 重做（基于配置快照）。
- **整页 JSON**：可序列化示例支持整页文本编辑、应用、还原文本、下载 JSON、导入文件、重置示例；Demo 模式仅保留可视化预览与结构化编辑，重置按钮变为“重置当前 Demo”。

边界：这是配置式编辑器 MVP，不做画布拖拽、拖拽排序、多选复制、后端保存 / 版本 / 权限 / 协同。表单字段 / 列 / 动作的专用 UI 覆盖常用属性；可序列化示例中复杂节点字段可通过 JSON 编辑，当前 Demo 模式中函数式请求、自定义 render / node 与数据池节点作为代码扩展保留在源码配置里并在预览中生效，撤销 / 重做是简单的整份配置快照栈。

文件：`src/editor/EditorApp.tsx`、`paths.ts`、`tree.ts`、`sampleConfig.ts`、`editor.css`；e2e 位于 `tests/editor.e2e.mjs` 与 `tests/full.e2e.mjs`。
